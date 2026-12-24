import { Types } from "mongoose";
import { BadRequestException, ForbiddenException, NOTIFICATION_TYPE, NotFoundException, ON_MODEL, addReaction } from "../../common";
import { PUBLIC_USER, getBlockedIds, pageOf } from "../../common/utils/user.utils";
import { cloudProvider } from "../../common/cloud";
import { reelRepo, ReelRepository } from "../../DB/Models/reel/reel.repository";
import { Comment } from "../../DB/Models/comment/comment.model";
import { UserReaction } from "../../DB/Models/user-reaction/user-reaction.model";
import { Notification } from "../../DB/Models/notification/notification.model";
import notificationService from "../Notification/notification.service";

const AUTHOR = { path: "userId", select: PUBLIC_USER };

class ReelService {
  constructor(private readonly repository: ReelRepository) {}

  async create(userId: string, dto: { caption?: string; duration?: number }, files: { video?: Express.Multer.File[]; thumbnail?: Express.Multer.File[] } = {}) {
    const video = files.video?.[0];
    if (!video) throw new BadRequestException("video is required");
    const [v, t] = await Promise.all([
      cloudProvider.uploadFile(video, `reels/${userId}`),
      files.thumbnail?.[0] ? cloudProvider.uploadFile(files.thumbnail[0], `reels/${userId}`) : undefined,
    ]);
    const reel = await this.repository.create({
      userId, video: v.key, ...(t && { thumbnail: t.key }), caption: dto.caption ?? "", duration: dto.duration ?? 0,
    } as any);
    return this.getOne(reel._id.toString(), userId);
  }

  // myReaction لكل ريل
  private async decorate(reels: any[], me: string) {
    const mine = await UserReaction.find({ userId: me, onModel: ON_MODEL.Reel, refId: { $in: reels.map((r) => r._id) } }).lean();
    return reels.filter((r) => r.userId).map((r) => ({ ...r.toObject(), myReaction: mine.find((x) => String(x.refId) === String(r._id))?.reaction ?? null }));
  }

  async list(me: string, query: any) {
    const blocked = await getBlockedIds(me);
    const limit = Math.min(Number(query.limit) || 10, 20);
    const filter: any = { userId: query.userId ? { $eq: query.userId, $nin: blocked } : { $nin: blocked } };
    const page = pageOf(query, limit);
    const reels = await this.repository.getAll(filter, {}, { sort: { createdAt: -1 }, ...page, populate: AUTHOR });
    return { items: await this.decorate(reels, me), hasMore: reels.length === page.limit };
  }

  async getOne(id: string, me: string) {
    const blocked = (await getBlockedIds(me)).map(String);
    const reel = await this.repository.getOne({ _id: id } as any, {}, { populate: AUTHOR });
    if (!reel || !(reel as any).userId || blocked.includes(String((reel as any).userId._id))) throw new NotFoundException("reel not found");
    return (await this.decorate([reel], me))[0];
  }

  // مشاهدة واحدة لكل يوزر (غير صاحب الريل)
  async view(id: string, me: string) {
    await this.repository.updateOne({ _id: id, userId: { $ne: me }, viewers: { $ne: me } } as any, { $addToSet: { viewers: me }, $inc: { viewsCount: 1 } });
  }

  async react(id: string, me: string, reaction: number) {
    await this.getOne(id, me);
    const { doc, added } = await addReaction({ id: id as any, reaction }, new Types.ObjectId(me), this.repository, ON_MODEL.Reel);
    if (added) await notificationService.notify(NOTIFICATION_TYPE.reelReaction, me, doc.userId, { reel: doc._id });
  }

  async share(id: string, me: string) {
    await this.getOne(id, me);
    const reel: any = await this.repository.updateOne({ _id: id } as any, { $inc: { sharesCount: 1 } });
    return { sharesCount: reel.sharesCount };
  }

  async delete(id: string, me: string) {
    const reel: any = await this.repository.getOne({ _id: id, userId: me } as any);
    if (!reel) throw new NotFoundException("reel not found");
    const comments = await Comment.find({ postId: id }).select("_id");
    await Promise.all([
      cloudProvider.deleteFile(reel.video).catch(() => false),
      reel.thumbnail ? cloudProvider.deleteFile(reel.thumbnail).catch(() => false) : true,
      Comment.deleteMany({ postId: id }),
      UserReaction.deleteMany({ $or: [{ onModel: ON_MODEL.Reel, refId: id }, { onModel: ON_MODEL.Comment, refId: { $in: comments.map((c) => c._id) } }] }),
      Notification.deleteMany({ reel: id }),
    ]);
    await this.repository.deleteOne({ _id: id } as any);
  }

  // ---- تعليقات الريلز (نفس collection التعليقات، postId = id الريل، بدون ردود)
  async comments(id: string, me: string, query: any) {
    await this.getOne(id, me);
    const blocked = await getBlockedIds(me);
    const page = pageOf(query, 20);
    const rows = await Comment.find({ postId: id, parentId: null, userId: { $nin: blocked } }).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit).populate("userId", PUBLIC_USER);
    return { items: rows.filter((c: any) => c.userId), hasMore: rows.length === page.limit };
  }

  async addComment(id: string, me: string, content: string) {
    const reel: any = await this.getOne(id, me);
    const comment = await Comment.create({ postId: id, userId: me, content });
    await this.repository.updateOne({ _id: id } as any, { $inc: { commentsCount: 1 } });
    await notificationService.notify(NOTIFICATION_TYPE.reelComment, me, reel.userId._id, { reel: id, comment: comment._id });
    return comment.populate("userId", PUBLIC_USER);
  }

  // صاحب التعليق أو صاحب الريل
  async deleteComment(id: string, commentId: string, me: string) {
    const [reel, comment]: any[] = await Promise.all([this.repository.getOne({ _id: id } as any), Comment.findOne({ _id: commentId, postId: id })]);
    if (!reel || !comment) throw new NotFoundException("comment not found");
    if (String(comment.userId) !== me && String(reel.userId) !== me) throw new ForbiddenException("you are not allowed to delete this comment");
    await Promise.all([Comment.deleteOne({ _id: commentId }), UserReaction.deleteMany({ onModel: ON_MODEL.Comment, refId: commentId }), Notification.deleteMany({ comment: commentId })]);
    await this.repository.updateOne({ _id: id, commentsCount: { $gt: 0 } } as any, { $inc: { commentsCount: -1 } });
  }
}

export default new ReelService(reelRepo);
