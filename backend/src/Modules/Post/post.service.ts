import { Types } from "mongoose";
import { CreatePostDTO } from "./post.dto";
import { postRepository, PostRepository } from "../../DB/Models/post/post.repository";
import { userRepo } from "../../DB/Models/user/user.repository";
import { UserReaction } from "../../DB/Models/user-reaction/user-reaction.model";
import { Comment } from "../../DB/Models/comment/comment.model";
import { Notification } from "../../DB/Models/notification/notification.model";
import { BadRequestException, NOTIFICATION_TYPE, NotFoundException, ON_MODEL, addReaction } from "../../common";
import { PUBLIC_USER, getBlockedIds, getFriendIds, pageOf } from "../../common/utils/user.utils";
import { cloudProvider } from "../../common/cloud";
import notificationService from "../Notification/notification.service";

const POPULATE = [
  { path: "userId", select: PUBLIC_USER },
  { path: "sharedPost", populate: { path: "userId", select: PUBLIC_USER } },
];

export class PostService {
  constructor(private readonly postRepository: PostRepository) {}

  // data >> body >> DTO
  async create(dto: CreatePostDTO, userId: Types.ObjectId, files: Express.Multer.File[] = []) {
    const uploaded = await Promise.all(files.map((f) => cloudProvider.uploadFile(f, `posts/${userId}`)));
    // الصور لازم تيجي من الرفع، أو من attachments (روابط/keys)
    const attachments = [...(dto.attachments ?? []), ...uploaded.map((u) => u.key)];
    if (!dto.content && !attachments.length) throw new BadRequestException("content or attachments must be provided");
    const post = await this.postRepository.create({ ...dto, attachments, userId } as any);
    return this.getOne(post._id.toString(), userId.toString());
  }

  // البوست ظاهر لو public أو بتاعك أو بتاع صاحبك
  private async visibility(me: string) {
    const [friends, blocked] = await Promise.all([getFriendIds(me), getBlockedIds(me)]);
    return {
      friends,
      filter: { $and: [{ $or: [{ privacy: { $ne: "friends" } }, { userId: { $in: [me, ...friends] } }] }, { userId: { $nin: blocked } }] },
    };
  }

  async findVisible(postId: string, me: string) {
    const { filter } = await this.visibility(me);
    const post = await this.postRepository.getOne({ $and: [{ _id: postId }, filter] } as any);
    if (!post) throw new NotFoundException("Post not found");
    return post;
  }

  async list(me: string, query: any) {
    const { friends, filter } = await this.visibility(me);
    const and: any[] = [filter];
    if (query.userId) and.push({ userId: query.userId });
    else if (query.scope === "saved") {
      const user = await userRepo.getOne({ _id: me });
      and.push({ _id: { $in: user?.savedPosts ?? [] } });
    } else if (query.scope !== "explore") and.push({ userId: { $in: [me, ...friends] } });

    const page = pageOf(query);
    const posts = await this.postRepository.getAll({ $and: and } as any, {}, { sort: { createdAt: -1 }, ...page, populate: POPULATE });
    return { items: await this.view(posts, me), hasMore: posts.length === page.limit };
  }

  async getOne(postId: string, me: string) {
    await this.findVisible(postId, me);
    const post = await this.postRepository.getOne({ _id: postId }, {}, { populate: POPULATE });
    const [viewed] = await this.view([post], me);
    if (!viewed) throw new NotFoundException("Post not found"); // صاحب البوست اتمسح
    return viewed;
  }

  // يضيف myReaction و saved و أكتر reactions لكل بوست
  private async view(posts: any[], me: string) {
    const ids = posts.map((p) => p._id);
    const [reactions, user, friends] = await Promise.all([
      UserReaction.find({ onModel: ON_MODEL.Post, refId: { $in: ids } }).lean(),
      userRepo.getOne({ _id: me }),
      getFriendIds(me),
    ]);
    const saved = new Set((user?.savedPosts ?? []).map(String));
    const allowed = new Set([me, ...friends.map(String)]);
    return posts.filter((p) => p.userId).map((p) => {
      const own = reactions.filter((r) => String(r.refId) === String(p._id));
      const tally = new Map<number, number>();
      own.forEach((r) => tally.set(r.reaction, (tally.get(r.reaction) ?? 0) + 1));
      const json = p.toObject();
      // منسربش بوست friends-only عن طريق الشير
      if (json.sharedPost && !json.sharedPost.userId) json.sharedPost = null; // البوست الأصلي صاحبه اتمسح
      const shared = json.sharedPost;
      if (shared?.privacy === "friends" && !allowed.has(String(shared.userId?._id))) json.sharedPost = null;
      return {
        ...json,
        isShare: !!p.populated("sharedPost"),
        myReaction: own.find((r) => String(r.userId) === me)?.reaction ?? null,
        topReactions: [...tally].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k),
        saved: saved.has(String(p._id)),
      };
    });
  }

  // مين عمل ريأكشن على البوست
  async reactions(postId: string, me: string) {
    await this.findVisible(postId, me);
    const blocked = new Set((await getBlockedIds(me)).map(String));
    const rows = await UserReaction.find({ onModel: ON_MODEL.Post, refId: postId }).sort({ createdAt: -1 }).limit(100).populate("userId", PUBLIC_USER).lean();
    return rows.filter((r: any) => r.userId && !blocked.has(String(r.userId._id))).map((r: any) => ({ user: r.userId, reaction: r.reaction }));
  }

  async update(postId: string, userId: string, data: { content?: string; privacy?: string }) {
    const post = await this.postRepository.updateOne({ _id: postId, userId } as any, data as any);
    if (!post) throw new NotFoundException("Post not found");
    return this.getOne(postId, userId);
  }

  async delete(postId: string, userId: string) {
    const post = await this.postRepository.getOne({ _id: postId, userId } as any);
    if (!post) throw new NotFoundException("Post not found");
    const comments = await Comment.find({ postId }).select("_id");
    await Promise.all([
      UserReaction.deleteMany({ refId: { $in: [post._id, ...comments.map((c) => c._id)] } }),
      Comment.deleteMany({ postId }),
      Notification.deleteMany({ post: postId }),
      ...(post.attachments ?? []).map((key) => cloudProvider.deleteFile(key).catch(() => false)),
    ]);
    await this.postRepository.deleteOne({ _id: postId });
    return true;
  }

  async react(postId: string, userId: Types.ObjectId, reaction: number) {
    await this.findVisible(postId, userId.toString());
    const { doc, added } = await addReaction({ id: postId as any, reaction }, userId, this.postRepository, ON_MODEL.Post);
    if (added) await notificationService.notify(NOTIFICATION_TYPE.reaction, userId, doc.userId, { post: doc._id });
  }

  async share(postId: string, userId: Types.ObjectId, content?: string) {
    const target = await this.findVisible(postId, userId.toString());
    const originalId = target.sharedPost ?? target._id;
    const original = await this.findVisible(originalId.toString(), userId.toString());
    if (original.privacy === "friends") throw new BadRequestException("friends-only posts can't be shared");
    const shared = await this.postRepository.create({ userId, content: content ?? "", sharedPost: original._id } as any);
    await this.postRepository.updateOne({ _id: original._id }, { $inc: { sharesCount: 1 } });
    await notificationService.notify(NOTIFICATION_TYPE.share, userId, original.userId, { post: shared._id });
    return this.getOne(shared._id.toString(), userId.toString());
  }

  async toggleSave(postId: string, userId: string) {
    await this.findVisible(postId, userId);
    const user = await userRepo.getOne({ _id: userId });
    const saved = !user?.savedPosts?.some((id) => String(id) === postId);
    await userRepo.updateOne({ _id: userId }, saved ? { $addToSet: { savedPosts: postId } } : { $pull: { savedPosts: postId } });
    return { saved };
  }
}

export default new PostService(postRepository);
