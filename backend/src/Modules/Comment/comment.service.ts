import { Types } from "mongoose";
import { CreateCommentDTO } from "./comment.dto";
import { postRepository, PostRepository } from "../../DB/Models/post/post.repository";
import { commentRepo, CommentRepository } from "../../DB/Models/comment/comment.repository";
import { UserReaction } from "../../DB/Models/user-reaction/user-reaction.model";
import { Notification } from "../../DB/Models/notification/notification.model";
import { addReaction, BadRequestException, ForbiddenException, NOTIFICATION_TYPE, NotFoundException, ON_MODEL } from "../../common";
import { PUBLIC_USER, getBlockedIds } from "../../common/utils/user.utils";
import { cloudProvider } from "../../common/cloud";
import postService from "../Post/post.service";
import notificationService from "../Notification/notification.service";

class CommentService {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly commentRepository: CommentRepository,
  ) {}

  private async findComment(id: string, me: string) {
    const comment = await this.commentRepository.getOne({ _id: id });
    if (!comment) throw new NotFoundException("comment not found");
    await postService.findVisible(String(comment.postId), me); // privacy
    return comment;
  }

  // data >> body >> dto
  async create(dto: CreateCommentDTO, params: { postId?: string; parentId?: string }, userId: Types.ObjectId, file?: Express.Multer.File) {
    const me = userId.toString();
    const parent = params.parentId ? await this.findComment(params.parentId, me) : null;
    const postId = params.postId ?? String(parent?.postId);
    const post = await postService.findVisible(postId, me);
    if (parent && String(parent.postId) !== postId) throw new BadRequestException("reply belongs to another post");

    const attachment = file ? (await cloudProvider.uploadFile(file, `comments/${me}`)).key : undefined;
    if (!dto.content && !attachment) throw new BadRequestException("comment is empty");

    const comment = await this.commentRepository.create({
      ...dto,
      ...(attachment && { attachment }),
      parentId: parent?._id,
      postId: post._id,
      userId,
    } as any);
    await this.postRepository.updateOne({ _id: post._id }, { $inc: { commentsCount: 1 } });

    const extra = { post: post._id, comment: comment._id };
    if (parent) await notificationService.notify(NOTIFICATION_TYPE.reply, userId, parent.userId, extra);
    if (!parent || String(parent.userId) !== String(post.userId))
      await notificationService.notify(NOTIFICATION_TYPE.comment, userId, post.userId, extra);
    for (const id of dto.mentions ?? []) await notificationService.notify(NOTIFICATION_TYPE.mention, userId, id, extra);

    return { ...(await comment.populate("userId", PUBLIC_USER)).toObject(), myReaction: null, repliesCount: 0 };
  }

  async getAll(params: { postId?: string; parentId?: string }, me: string) {
    const postId = params.postId as string;
    await postService.findVisible(postId, me);
    const blocked = await getBlockedIds(me);
    // params >> { postId , parentId }
    const comments = await this.commentRepository.getAll(
      { postId, parentId: params.parentId ?? null, userId: { $nin: blocked } } as any,
      {},
      { sort: { createdAt: 1 }, populate: { path: "userId", select: PUBLIC_USER } },
    );
    return Promise.all(
      comments.filter((c: any) => c.userId).map(async (c) => {
        const [mine, repliesCount] = await Promise.all([
          UserReaction.findOne({ onModel: ON_MODEL.Comment, refId: c._id, userId: me }),
          this.commentRepository.count({ parentId: c._id }),
        ]);
        return { ...c.toObject(), myReaction: mine?.reaction ?? null, repliesCount };
      }),
    );
  }

  async getComment(commentId: string, me: string) {
    await this.findComment(commentId, me);
    return this.commentRepository.getOne({ _id: commentId }, {}, {
      populate: [{ path: "userId" }, { path: "postId", populate: [{ path: "userId" }] }],
    });
  }

  async update(id: string, userId: string, content?: string) {
    if (!content) throw new BadRequestException("comment is empty");
    const doc = await this.commentRepository.updateOne({ _id: id, userId } as any, { content });
    if (!doc) throw new NotFoundException("comment not found");
    return doc;
  }

  async react(id: string, userId: Types.ObjectId, reaction: number) {
    await this.findComment(id, userId.toString());
    const { doc, added } = await addReaction({ id: id as any, reaction }, userId, this.commentRepository, ON_MODEL.Comment);
    if (added)
      await notificationService.notify(NOTIFICATION_TYPE.reaction, userId, doc.userId, { post: doc.postId, comment: doc._id });
  }

  // delete comment >> صاحب الكومنت أو صاحب البوست
  async delete(id: string, userId: string) {
    const comment = await this.commentRepository.getOne({ _id: id });
    if (!comment) throw new NotFoundException("comment not found");
    const post = await this.postRepository.getOne({ _id: comment.postId } as any);
    if (String(comment.userId) !== userId && String(post?.userId) !== userId) {
      throw new ForbiddenException("you are not allowed to delete this comment");
    }
    // كل الردود على أي عمق
    const ids: any[] = [comment._id];
    for (let level = ids.slice(); level.length; ) {
      const replies = await this.commentRepository.getAll({ parentId: { $in: level } } as any);
      level = replies.map((r) => r._id);
      ids.push(...level);
    }
    await Promise.all([
      this.commentRepository.deleteMany({ _id: { $in: ids } } as any),
      UserReaction.deleteMany({ refId: { $in: ids } }),
      Notification.deleteMany({ comment: { $in: ids } }),
      this.postRepository.updateOne({ _id: comment.postId } as any, { $inc: { commentsCount: -ids.length } }),
    ]);
  }
}

export default new CommentService(postRepository, commentRepo);
