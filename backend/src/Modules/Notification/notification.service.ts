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
};

class NotificationService {
  constructor(private readonly repository: NotificationRepository) {}

  async notify(
    type: NOTIFICATION_TYPE,
    sender: Types.ObjectId | string,
    recipient: Types.ObjectId | string,
    extra: { post?: any; comment?: any } = {},
  ) {
    if (String(sender) === String(recipient) || (await isBlockedBetween(sender, recipient))) return;
    // منكررش نفس الإشعار لو اليوزر شال وحط الرياكت تاني
    if (type === NOTIFICATION_TYPE.reaction || type === NOTIFICATION_TYPE.friendRequest) {
      await this.repository.deleteMany({ type, sender, recipient, ...extra } as any);
    }
    const doc = await this.repository.create({ type, sender, recipient, ...extra } as any);
    const full = await doc.populate("sender", PUBLIC_USER);
    emitTo(String(recipient), "notification", full);

    const user = await userRepo.getOne({ _id: recipient });
    if (user?.fcmToken && firebasePushNotificationProvider) {
      firebasePushNotificationProvider
        .send(user.fcmToken, { title: "Lamma", body: `${(full.sender as any).userName} ${TEXT[type]}` })
        .catch((e) => console.log("push failed:", e.message));
    }
  }

  async list(userId: string, query: any) {
    const items = await this.repository.getAll(
      { recipient: userId } as any,
      {},
      { sort: { createdAt: -1 }, ...pageOf(query, 20), populate: { path: "sender", select: PUBLIC_USER } },
    );
    const unread = await this.repository.count({ recipient: userId, read: false } as any);
    return { items, unread };
  }

  async markRead(userId: string, id?: string) {
    if (!id) return this.repository.updateMany({ recipient: userId } as any, { read: true });
    const doc = await this.repository.updateOne({ _id: id, recipient: userId } as any, { read: true });
    if (!doc) throw new NotFoundException("notification not found");
  }
}

export default new NotificationService(notificationRepo);
