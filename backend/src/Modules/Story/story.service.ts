import { BadRequestException, NotFoundException } from "../../common";
import { PUBLIC_USER, getFriendIds } from "../../common/utils/user.utils";
import { cloudProvider } from "../../common/cloud";
import { storyRepo, StoryRepository } from "../../DB/Models/story/story.repository";

class StoryService {
  constructor(private readonly repository: StoryRepository) {}

  private async visible(me: string) {
    return { userId: { $in: [me, ...(await getFriendIds(me))] }, expiresAt: { $gt: new Date() } };
  }

  async create(userId: string, data: { text?: string; background?: number }, file?: Express.Multer.File) {
    const image = file ? (await cloudProvider.uploadFile(file, `stories/${userId}`)).key : undefined;
    if (!image && !data.text) throw new BadRequestException("add a photo or some text");
    return this.repository.create({
      ...data,
      ...(image && { image }),
      userId,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    } as any);
  }

  async feed(me: string) {
    const stories: any[] = await this.repository.getAll((await this.visible(me)) as any, {}, {
      sort: { createdAt: 1 },
      populate: { path: "userId", select: PUBLIC_USER },
    });
    const groups = new Map<string, any>();
    for (const s of stories) {
      const owner = String(s.userId._id);
      const seen = s.viewers.some((v: any) => String(v) === me);
      const group = groups.get(owner) ?? { user: s.userId, stories: [], allSeen: true };
      const { viewers, userId, ...rest } = s.toObject();
      group.stories.push({ ...rest, seen, ...(owner === me && { views: viewers.length }) });
      group.allSeen &&= seen || owner === me;
      groups.set(owner, group);
    }
    return [...groups.values()].sort((a, b) => Number(String(b.user._id) === me) - Number(String(a.user._id) === me) || Number(a.allSeen) - Number(b.allSeen));
  }

  async view(id: string, me: string) {
    await this.repository.updateOne({ _id: id, ...(await this.visible(me)), userId: { $ne: me, $in: await getFriendIds(me) } } as any, { $addToSet: { viewers: me } });
  }

  async delete(id: string, userId: string) {
    const story = await this.repository.getOne({ _id: id, userId } as any);
    if (!story) throw new NotFoundException("story not found");
    if (story.image) await cloudProvider.deleteFile(story.image).catch(() => false);
    await this.repository.deleteOne({ _id: id } as any);
  }
}

export default new StoryService(storyRepo);
