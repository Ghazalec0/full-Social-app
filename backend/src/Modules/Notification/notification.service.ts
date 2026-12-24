import { Types } from "mongoose";
import { NOTIFICATION_TYPE, NotFoundException } from "../../common";
import { PUBLIC_USER, isBlockedBetween, pageOf } from "../../common/utils/user.utils";
import { emitTo } from "../../common/realtime-gateway/emitter";
import { firebasePushNotificationProvider } from "../../common/notification/firebase/init";
import { notificationRepo, NotificationRepository } from "../../DB/Models/notification/notification.repository";
import { userRepo } from "../../DB/Models/user/user.repository";

const TEXT: Record<NOTIFICATION_TYPE, string> = {
  friend_request: "sent you a friend request",
  friend_accept: "accepted your friend request",
  reaction: "reacted to your content",
  comment: "commented on your post",
  reply: "replied to your comment",
  mention: "mentioned you",
  share: "shared your post",
  group: "added you to a group",
  story_reaction: "reacted to your story",
  reel_reaction: "reacted to your reel",
  reel_comment: "commented on your reel",
  story_reply: "replied to your story",
};

// اللي بيتعرض جوه الإشعار كمعاينة (مقتطف من البوست/التعليق/الستوري/الريل)
const PREVIEW = [
  { path: "sender", select: PUBLIC_USER },
  { path: "post", select: "content attachments" },
  { path: "comment", select: "content" },
  { path: "story", select: "text image" },
  { path: "reel", select: "caption thumbnail" },
];

type Extra = { post?: any; comment?: any; story?: any; reel?: any };
const SINGLETON = [NOTIFICATION_TYPE.reaction, NOTIFICATION_TYPE.friendRequest, NOTIFICATION_TYPE.storyReaction, NOTIFICATION_TYPE.reelReaction];

class NotificationService {
  constructor(private readonly repository: NotificationRepository) {}

  async notify(type: NOTIFICATION_TYPE, sender: Types.ObjectId | string, recipient: Types.ObjectId | string, extra: Extra = {}) {
    if (String(sender) === String(recipient) || (await isBlockedBetween(sender, recipient))) return;
    // منكررش نفس الإشعار لو اليوزر شال وحط الرياكت تاني
    if (SINGLETON.includes(type)) await this.repository.deleteMany({ type, sender, recipient, ...extra } as any);
    const doc = await this.repository.create({ type, sender, recipient, ...extra } as any);
    const full = await doc.populate(PREVIEW);
    emitTo(String(recipient), "notification", full);

    const user = await userRepo.getOne({ _id: recipient });
    if (user?.fcmToken && firebasePushNotificationProvider) {
      firebasePushNotificationProvider
        .send(user.fcmToken, { title: "Lamma", body: `${(full.sender as any).userName} ${TEXT[type]}` })
        .catch((e) => console.log("push failed:", e.message));
    }
  }

  // ?page=1 &unread=true >> "عرض الإشعارات السابقة" بتجيب الصفحة اللي بعدها
  async list(userId: string, query: any) {
    const page = pageOf(query, 15);
    const filter: any = { recipient: userId };
    if (query.unread === "true") filter.read = false;
    const rows = await this.repository.getAll(filter, {}, { sort: { createdAt: -1 }, ...page, populate: PREVIEW });
    const unread = await this.repository.count({ recipient: userId, read: false } as any);
    return { items: rows.filter((n: any) => n.sender), unread, hasMore: rows.length === page.limit };
  }

  async setRead(userId: string, read: boolean, ids?: string[]) {
    const filter: any = { recipient: userId };
    if (ids) filter._id = { $in: ids };
    await this.repository.updateMany(filter, { read });
  }

  // scope=all | read (بيمسح المقروء بس) أو ids محددة
  async remove(userId: string, opts: { ids?: string[]; scope?: string }) {
    const filter: any = { recipient: userId };
    if (opts.ids) filter._id = { $in: opts.ids };
    else if (opts.scope === "read") filter.read = true;
    else if (opts.scope !== "all") throw new NotFoundException("nothing to delete");
    await this.repository.deleteMany(filter);
  }
}

export default new NotificationService(notificationRepo);
