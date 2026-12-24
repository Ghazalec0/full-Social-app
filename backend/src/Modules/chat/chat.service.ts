import { Types } from "mongoose";
import { chatRepo, ChatRepository } from "../../DB/Models/chat/chat.repository";
import { messageRepo, MessageRepository } from "../../DB/Models/message/message.repository";
import { userRepo } from "../../DB/Models/user/user.repository";
import { ChatType } from "../../common/types/chat.type";
import { BadRequestException, ForbiddenException, NotFoundException } from "../../common/utils/error.utils";
import { NOTIFICATION_TYPE } from "../../common/enums";
import { PUBLIC_USER, getBlockedIds, getFriendIds, isBlockedBetween } from "../../common/utils/user.utils";
import { emitTo, isOnline } from "../../common/realtime-gateway/emitter";
import { cloudProvider } from "../../common/cloud";
import notificationService from "../Notification/notification.service";

const CHAT_POPULATE = [
  { path: "participants", select: PUBLIC_USER },
  { path: "admin", select: PUBLIC_USER },
];
const SENDER = { path: "sender", select: PUBLIC_USER };

export class ChatService {
  constructor(
    private readonly chatRepository: ChatRepository,
    private readonly messageRepository: MessageRepository,
  ) {}

  private async memberChat(chatId: Types.ObjectId | string, userId: Types.ObjectId) {
    const chat: any = await this.chatRepository.getOne({ _id: chatId, participants: userId } as any);
    if (!chat) throw new NotFoundException("chat not found or you are not a member");
    return chat;
  }

  private async privateChat(userId: Types.ObjectId, otherId: Types.ObjectId) {
    if (userId.equals(otherId)) throw new BadRequestException("you can't chat with yourself");
    if (!(await userRepo.getOne({ _id: otherId }))) throw new NotFoundException("user not found");
    if (await isBlockedBetween(userId, otherId)) throw new ForbiddenException("you can't message this user");
    const pairKey = [userId.toString(), otherId.toString()].sort().join(":");
    const model = this.chatRepository.model as any;
    const legacy = { participants: { $all: [userId, otherId] }, chatType: ChatType.PRIVATE };
    let chat = (await model.findOne({ pairKey })) ?? (await model.findOne(legacy));
    if (chat && !chat.pairKey) {
      chat.pairKey = pairKey;
      await chat.save().catch(() => undefined); // chat قديم مكرر: نسيبه زي ما هو
    }
    if (chat) return chat;
    try {
      return await this.chatRepository.create({ participants: [userId, otherId], chatType: ChatType.PRIVATE, pairKey } as any);
    } catch (error: any) {
      if (error?.code === 11000) return model.findOne({ pairKey }); // حد تاني عمله في نفس اللحظة
      throw error;
    }
  }

  async list(userId: Types.ObjectId) {
    const blocked = (await getBlockedIds(userId)).map(String);
    const all: any[] = await this.chatRepository.getAll({ participants: userId } as any, {}, { populate: CHAT_POPULATE });
    // يوزر اتمسح >> participants فيها null: الشات الخاص بيتخفي، والجروب بيشيل العضو المحذوف
    const chats = all
      .filter((c) => c.chatType === ChatType.GROUP || (c.participants.every(Boolean) && !c.participants.some((p: any) => blocked.includes(String(p._id)))));
    const rows = await Promise.all(
      chats.map(async (chat) => {
        const visible = { chat: chat._id, "deleteFor.user": { $ne: userId } };
        const [lastMessage, unread] = await Promise.all([
          this.messageRepository.getOne(visible as any, {}, { sort: { createdAt: -1 }, populate: SENDER }),
          this.messageRepository.count({ ...visible, sender: { $ne: userId }, "readBy.user": { $ne: userId } } as any),
        ]);
        const online = chat.participants.filter((p: any) => p && !userId.equals(p._id) && isOnline(String(p._id))).map((p: any) => p._id);
        const obj = chat.toObject();
        obj.participants = obj.participants.filter(Boolean);
        return { ...obj, lastMessage, unread, online };
      }),
    );
    const time = (c: any) => new Date(c.lastMessage?.createdAt ?? c.updatedAt).getTime();
    return rows.filter((c) => c.chatType === ChatType.GROUP || c.lastMessage).sort((a, b) => time(b) - time(a));
  }

  async getChat(userId: Types.ObjectId, loginUser: Types.ObjectId) {
    const found = await this.privateChat(loginUser, userId);
    const chat = await this.chatRepository.getOne({ _id: found._id }, {}, { populate: CHAT_POPULATE });
    return { chat, messages: await this.getMessages(found._id, loginUser), online: isOnline(userId.toString()) };
  }

  async getGroupChat(groupId: Types.ObjectId, loginUser: Types.ObjectId) {
    await this.memberChat(groupId, loginUser);
    const chat = await this.chatRepository.getOne({ _id: groupId }, {}, { populate: CHAT_POPULATE });
    return { chat, messages: await this.getMessages(groupId, loginUser) };
  }

  async createMessage(senderId: Types.ObjectId, recipientId: Types.ObjectId, content: string, attachment?: string) {
    const chat = await this.privateChat(senderId, recipientId);
    return this.addMessage(chat, senderId, content, attachment);
  }

  async createGroupMessage(senderId: Types.ObjectId, groupId: Types.ObjectId, content: string) {
    const chat = await this.memberChat(groupId, senderId);
    return this.addMessage(chat, senderId, content);
  }

  async sendImage(senderId: Types.ObjectId, chatId: Types.ObjectId, file?: Express.Multer.File, content = "") {
    if (!file) throw new BadRequestException("image is required");
    const chat = await this.memberChat(chatId, senderId);
    const { key } = await cloudProvider.uploadFile(file, `chats/${chatId}`);
    return this.addMessage(chat, senderId, content.slice(0, 2000), key);
  }

  // بيحفظ الرسالة ويبعتها لكل أعضاء الشات (على كل أجهزتهم)
  private async addMessage(chat: any, sender: Types.ObjectId, content: string, attachment?: string) {
    const message = await this.messageRepository.create({
      content,
      sender,
      chat: chat._id,
      ...(attachment && { attachment }),
    } as any);
    const doc: any = (await message.populate("sender", PUBLIC_USER)).toObject();
    const payload = { ...doc, text: doc.content, from: doc.sender, groupId: chat.chatType === ChatType.GROUP ? String(chat._id) : null };
    emitTo(chat.participants.map(String), "newMessage", payload);
    return payload;
  }

  async participantIds(userId: Types.ObjectId, chatId: string): Promise<string[]> {
    const chat = await this.memberChat(chatId, userId);
    return chat.participants.map(String).filter((id: string) => id !== userId.toString());
  }

  private async getMessages(chatId: Types.ObjectId, userId: Types.ObjectId) {
    // آخر 100 رسالة (مش أول 100) وبعدين نرتبهم من القديم للجديد
    const latest = await this.messageRepository.getAll(
      { chat: chatId, "deleteFor.user": { $ne: userId } } as any,
      {},
      { populate: SENDER, limit: 100, sort: { createdAt: -1 } },
    );
    return latest.reverse();
  }

  // تعديل رسالة: صاحبها بس، ومن غير الرسائل المحذوفة
  async editMessage(userId: Types.ObjectId, messageId: string, content: string) {
    const message: any = await this.messageRepository.getOne({ _id: messageId, sender: userId, deleted: { $ne: true } } as any);
    if (!message) throw new NotFoundException("message not found");
    if (!message.content && message.attachment) throw new BadRequestException("photo messages can't be edited");
    const chat = await this.memberChat(message.chat, userId);
    await this.messageRepository.updateOne({ _id: messageId } as any, { content, edited: true });
    const updated: any = (await this.messageRepository.getOne({ _id: messageId } as any, {}, { populate: SENDER }))!.toObject();
    emitTo(chat.participants.map(String), "messageUpdated", updated);
    return updated;
  }

  // scope=everyone: صاحب الرسالة بس، بتفضل placeholder "تم حذف الرسالة" عند الكل
  // scope=me: أي عضو في الشات يخفيها عنده هو بس
  async deleteMessage(userId: Types.ObjectId, messageId: string, scope: "me" | "everyone") {
    const message: any = await this.messageRepository.getOne({ _id: messageId } as any);
    if (!message) throw new NotFoundException("message not found");
    const chat = await this.memberChat(message.chat, userId);

    if (scope === "me") {
      await this.messageRepository.updateOne(
        { _id: messageId, "deleteFor.user": { $ne: userId } } as any,
        { $push: { deleteFor: { user: userId, deletedAt: new Date() } } },
      );
      return { scope };
    }

    if (!message.sender.equals(userId)) throw new ForbiddenException("you can only delete your own messages for everyone");
    if (message.attachment) await cloudProvider.deleteFile(message.attachment).catch(() => false);
    await this.messageRepository.updateOne({ _id: messageId } as any, { deleted: true, content: "", $unset: { attachment: 1 } } as any);
    emitTo(chat.participants.map(String), "messageDeleted", { _id: messageId, chat: String(message.chat) });
    return { scope };
  }

  async markRead(userId: Types.ObjectId, chatId: Types.ObjectId) {
    const chat = await this.memberChat(chatId, userId);
    const { modifiedCount } = await this.messageRepository.updateMany(
      { chat: chatId, sender: { $ne: userId }, "readBy.user": { $ne: userId } } as any,
      { $push: { readBy: { user: userId, readAt: new Date() } } },
    );
    if (modifiedCount) emitTo(chat.participants.map(String), "messagesRead", { chatId, userId });
  }

  async createGroup(userId: Types.ObjectId, data: { group: string; participants: string[] }) {
    const members = await this.onlyFriends(userId, data.participants);
    const chat: any = await this.chatRepository.create({
      participants: [userId, ...members],
      chatType: ChatType.GROUP,
      group: data.group,
      admin: [userId],
    } as any);
    await this.announce(chat, userId, members);
    return chat;
  }

  private async onlyFriends(userId: Types.ObjectId, ids: string[]) {
    const friends = new Set((await getFriendIds(userId)).map(String));
    if (ids.some((id) => !friends.has(id))) throw new BadRequestException("you can only add your friends");
    return [...new Set(ids)];
  }

  private async announce(chat: any, by: Types.ObjectId, added: string[]) {
    emitTo(chat.participants.map(String), "chatUpdated", { chatId: chat._id });
    for (const id of added) await notificationService.notify(NOTIFICATION_TYPE.group, by, id);
  }

  private async adminGroup(userId: Types.ObjectId, groupId: string) {
    const chat = await this.memberChat(groupId, userId);
    if (chat.chatType !== ChatType.GROUP) throw new BadRequestException("not a group");
    if (!chat.admin?.some((a: Types.ObjectId) => userId.equals(a))) throw new ForbiddenException("admins only");
    return chat;
  }

  async updateGroup(userId: Types.ObjectId, groupId: string, data: { group?: string }, file?: Express.Multer.File) {
    const chat = await this.adminGroup(userId, groupId);
    const update: any = { ...data };
    if (file) update.group_image = (await cloudProvider.uploadFile(file, `groups/${groupId}`)).key;
    await this.chatRepository.updateOne({ _id: groupId } as any, update);
    emitTo(chat.participants.map(String), "chatUpdated", { chatId: groupId });
  }

  async addMembers(userId: Types.ObjectId, groupId: string, ids: string[]) {
    const chat = await this.adminGroup(userId, groupId);
    const current = new Set(chat.participants.map(String));
    const added = (await this.onlyFriends(userId, ids)).filter((id) => !current.has(id));
    const updated: any = await this.chatRepository.updateOne({ _id: groupId } as any, { $addToSet: { participants: { $each: added } } });
    await this.announce(updated, userId, added);
  }

  // الأدمن يشيل أي حد، وأي حد يقدر يخرج بنفسه
  async removeMember(userId: Types.ObjectId, groupId: string, memberId: string) {
    const self = userId.toString() === memberId;
    const chat = self ? await this.memberChat(groupId, userId) : await this.adminGroup(userId, groupId);
    if (chat.chatType !== ChatType.GROUP) throw new BadRequestException("not a group");
    const everyone = chat.participants.map(String);
    const updated: any = await this.chatRepository.updateOne({ _id: groupId } as any, { $pull: { participants: memberId, admin: memberId } });
    if (!updated.participants.length) {
      await this.messageRepository.deleteMany({ chat: groupId } as any);
      await this.chatRepository.deleteOne({ _id: groupId } as any);
    } else if (!updated.admin.length) {
      await this.chatRepository.updateOne({ _id: groupId } as any, { admin: [updated.participants[0]] });
    }
    emitTo(everyone, "chatUpdated", { chatId: groupId });
  }

  async deleteChat(userId: Types.ObjectId, otherUserId: Types.ObjectId) {
    const chat: any = await this.chatRepository.getOne({
      participants: { $all: [userId, otherUserId] },
      chatType: ChatType.PRIVATE,
    } as any);
    if (!chat) return { deleted: false, message: "Chat not found" };

    await this.messageRepository.deleteMany({ chat: chat._id } as any);
    await this.chatRepository.deleteOne({ _id: chat._id });
    emitTo([String(userId), String(otherUserId)], "chatDeleted", { chatId: chat._id, from: userId });
    return { deleted: true };
  }

  async clearChatForMe(userId: Types.ObjectId, chatId: Types.ObjectId) {
    await this.memberChat(chatId, userId);
    await this.messageRepository.updateMany(
      { chat: chatId, "deleteFor.user": { $ne: userId } } as any,
      { $push: { deleteFor: { user: userId, deletedAt: new Date() } } },
    );
    return { cleared: true };
  }
}

export default new ChatService(chatRepo, messageRepo);
