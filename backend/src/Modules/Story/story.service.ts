import { Types } from "mongoose";
import { BadRequestException, NOTIFICATION_TYPE, NotFoundException, ON_MODEL, addReaction } from "../../common";
import { PUBLIC_USER, getCloseOwnerIds, getFriendIds, getMyCloseFriendIds } from "../../common/utils/user.utils";
import { cloudProvider } from "../../common/cloud";
import { storyRepo, StoryRepository } from "../../DB/Models/story/story.repository";
import { userRepo } from "../../DB/Models/user/user.repository";
import { UserReaction } from "../../DB/Models/user-reaction/user-reaction.model";
import { Notification } from "../../DB/Models/notification/notification.model";
import notificationService from "../Notification/notification.service";

const DAY = 24 * 60 * 60 * 1000;

class StoryService {
  private lastPurge = 0;
  constructor(private readonly repository: StoryRepository) {}

  // الستوري بتظهر لصاحبها، أو حسب الجمهور اللي اختاره: الأصدقاء / المقرّبين / أصدقاء محددين. وبتختفي بعد 24 ساعة
  private async visible(me: string) {
    const [friends, closeOwners] = await Promise.all([getFriendIds(me), getCloseOwnerIds(me)]);
    return {
      expiresAt: { $gt: new Date() },
      $or: [
        { userId: me },
        { audience: { $in: ["friends", null] }, userId: { $in: friends } }, // القديمة (من غير audience) = أصدقاء
        { audience: "close", userId: { $in: closeOwners } },
        { audience: "custom", allowed: me, userId: { $in: friends } },
      ],
    };
  }

  async create(userId: string, data: { text?: string; background?: number; audience?: string; allowed?: string[] }, file?: Express.Multer.File) {
    const audience = (data.audience ?? "friends") as "friends" | "close" | "custom";
    let allowed: string[] = [];
    if (audience === "custom") {
      const friends = new Set((await getFriendIds(userId)).map(String));
      allowed = [...new Set(data.allowed ?? [])].filter((id) => friends.has(id));
      if (!allowed.length) throw new BadRequestException("choose at least one friend who can see this story");
    }
    if (audience === "close" && !(await getMyCloseFriendIds(userId)).length) throw new BadRequestException("you have no close friends yet");
    const image = file ? (await cloudProvider.uploadFile(file, `stories/${userId}`)).key : undefined;
    if (!image && !data.text) throw new BadRequestException("add a photo or some text");
    return this.repository.create({
      text: data.text,
      background: data.background,
      audience,
      allowed,
      ...(image && { image }),
      userId,
      expiresAt: new Date(Date.now() + DAY),
    } as any);
  }

  async feed(me: string) {
    this.maybePurge();
    const stories: any[] = await this.repository.getAll((await this.visible(me)) as any, {}, {
      sort: { createdAt: 1 },
      populate: { path: "userId", select: PUBLIC_USER },
    });
    const mine = await UserReaction.find({ userId: me, onModel: ON_MODEL.Story, refId: { $in: stories.map((s) => s._id) } }).lean();
    const groups = new Map<string, any>();
    for (const s of stories) {
      if (!s.userId) continue;
      const owner = String(s.userId._id);
      const seen = s.viewers.some((v: any) => String(v) === me);
      const group = groups.get(owner) ?? { user: s.userId, stories: [], allSeen: true };
      const { viewers, userId, allowed, ...rest } = s.toObject();
      group.stories.push({
        ...rest,
        seen,
        myReaction: mine.find((r) => String(r.refId) === String(s._id))?.reaction ?? null,
        ...(owner === me ? { views: viewers.length } : { audience: undefined, reactionsCount: undefined }),
      });
      group.allSeen &&= seen || owner === me;
      groups.set(owner, group);
    }
    return [...groups.values()].sort((a, b) => Number(String(b.user._id) === me) - Number(String(a.user._id) === me) || Number(a.allSeen) - Number(b.allSeen));
  }

  async view(id: string, me: string) {
    await this.repository.updateOne({ _id: id, userId: { $ne: me }, ...(await this.visible(me)) } as any, { $addToSet: { viewers: me } });
  }

  async react(id: string, me: string, reaction: number) {
    const story: any = await this.repository.getOne({ _id: id, ...(await this.visible(me)) } as any);
    if (!story) throw new NotFoundException("story not found");
    if (String(story.userId) === me) throw new BadRequestException("you can't react to your own story");
    const { added } = await addReaction({ id: id as any, reaction }, new Types.ObjectId(me), this.repository, ON_MODEL.Story);
    // التفاعل بينتهي مع انتهاء الستوري (TTL على expiresAt)
    await UserReaction.updateOne({ userId: me, refId: id, onModel: ON_MODEL.Story }, { expiresAt: story.expiresAt });
    if (added) await notificationService.notify(NOTIFICATION_TYPE.storyReaction, me, story.userId, { story: story._id });
    const current = await UserReaction.findOne({ userId: me, refId: id, onModel: ON_MODEL.Story }).lean();
    return { myReaction: current?.reaction ?? null };
  }

  // صاحب الستوري بس: مين شافها ومين تفاعل
  async viewers(id: string, owner: string) {
    const story: any = await this.repository.getOne({ _id: id, userId: owner } as any);
    if (!story) throw new NotFoundException("story not found");
    const [users, reactions] = await Promise.all([
      userRepo.getAll({ _id: { $in: story.viewers } } as any, PUBLIC_USER),
      UserReaction.find({ onModel: ON_MODEL.Story, refId: id }).lean(),
    ]);
    return users
      .map((u: any) => ({ user: u, reaction: reactions.find((r) => String(r.userId) === String(u._id))?.reaction ?? null }))
      .sort((a, b) => Number(b.reaction !== null) - Number(a.reaction !== null));
  }

  async delete(id: string, userId: string) {
    const story = await this.repository.getOne({ _id: id, userId } as any);
    if (!story) throw new NotFoundException("story not found");
    await this.remove([story]);
  }

  private async remove(stories: any[]) {
    const ids = stories.map((s) => s._id);
    await Promise.all(stories.filter((s) => s.image).map((s) => cloudProvider.deleteFile(s.image).catch(() => false)));
    await Promise.all([
      this.repository.deleteMany({ _id: { $in: ids } } as any),
      UserReaction.deleteMany({ onModel: ON_MODEL.Story, refId: { $in: ids } }),
      Notification.deleteMany({ story: { $in: ids } }),
    ]);
  }

  // بتمسح الستوريز المنتهية (24 ساعة) مع صورها من التخزين
  async purgeExpired() {
    const expired = await this.repository.model.find({ expiresAt: { $lte: new Date() } }).limit(200).lean();
    if (expired.length) await this.remove(expired);
    return expired.length;
  }

  private maybePurge() {
    if (Date.now() - this.lastPurge < 10 * 60 * 1000) return;
    this.lastPurge = Date.now();
    this.purgeExpired().catch(() => 0);
  }
}

export default new StoryService(storyRepo);
