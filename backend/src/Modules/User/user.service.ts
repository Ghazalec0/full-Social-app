import { Types } from "mongoose";
import { ICloudProvider } from "../../common/cloud/cloud.interface";
import { cloudProvider } from "../../common/cloud";
import { userRepo, UserRepository } from "../../DB/Models/user/user.repository";
import { userFriendRepo, UserFriendRepository } from "../../DB/Models/user-friend/user-friend.repository";
import { blockRepo } from "../../DB/Models/block/block.repository";
import { UserFriend } from "../../DB/Models/user-friend/user-friend.model";
import { RequestModel as FriendRequest } from "../../DB/Models/request/request.model";
import { requestRepo } from "../../DB/Models/request/request.repository";
import { postRepository } from "../../DB/Models/post/post.repository";
import { BadRequestException, compare, decrypt, encrypt, hash, NotFoundException } from "../../common";
import { PUBLIC_USER, getBlockedIds, getFriendIds, isBlockedBetween } from "../../common/utils/user.utils";

const CARD = `${PUBLIC_USER} bio`;

class UserService {
  constructor(
    private readonly cloudProvider: ICloudProvider,
    private readonly userRepository: UserRepository,
    private readonly userFriendRepository: UserFriendRepository,
  ) {}

  private async find(userId: Types.ObjectId | string) {
    const user = await this.userRepository.getOne({ _id: userId });
    if (!user) throw new NotFoundException("user not found");
    return user;
  }

  async profile(userId: Types.ObjectId) {
    const { password, fcmToken, savedPosts, ...user } = (await this.find(userId)).toObject();
    if (user.phoneNumber) {
      try {
        user.phoneNumber = decrypt(user.phoneNumber);
      } catch {
        user.phoneNumber = "";
      }
    }
    const friends = await this.userFriendRepository.getAll({ $or: [{ user: userId }, { friend: userId }] } as any, {}, {
      populate: [
        { path: "user", select: `${CARD} email` },
        { path: "friend", select: `${CARD} email` },
      ],
    });
    return { user, friends };
  }

  async uploadPicture(file: Express.Multer.File | undefined, userId: string, field: "profilePicture" | "coverPicture") {
    if (!file) throw new BadRequestException("picture is required");
    const { key } = await this.cloudProvider.uploadFile(file, `users/${userId}`);
    await this.userRepository.updateOne({ _id: userId }, { [field]: key });
    return { [field]: key };
  }

  async update(userId: string, data: any) {
    if (data.phoneNumber) data.phoneNumber = encrypt(data.phoneNumber);
    await this.userRepository.updateOne({ _id: userId }, data);
  }

  async changePassword(userId: string, oldPassword: string, newPassword: string) {
    const user = await this.find(userId);
    if (!(await compare(oldPassword, user.password))) throw new BadRequestException("current password is wrong");
    await this.userRepository.updateOne({ _id: userId }, { password: await hash(newPassword) });
  }

  async saveFcmToken(userId: string, token: string) {
    await this.userRepository.updateOne({ _id: userId }, { fcmToken: token });
  }

  // علاقتي باليوزر >> self | friends | sent | received | none
  private async relations(me: string, ids: any[]) {
    const [friendships, requests] = await Promise.all([
      this.userFriendRepository.getAll({ $or: [{ user: me, friend: { $in: ids } }, { friend: me, user: { $in: ids } }] } as any),
      requestRepo.getAll({ $or: [{ sender: me, receiver: { $in: ids } }, { receiver: me, sender: { $in: ids } }] } as any),
    ]);
    return (id: string) => {
      if (id === me) return { relation: "self" };
      const f = friendships.find((x) => String(x.user) === id || String(x.friend) === id);
      if (f) return { relation: "friends", closeFriend: !!(f as any).closeBy?.some((x: any) => String(x) === me), relationship: f.relationship ?? null };
      const r = requests.find((x) => String(x.sender) === id || String(x.receiver) === id);
      if (r) return { relation: String(r.sender) === me ? "sent" : "received", requestId: r._id };
      return { relation: "none" };
    };
  }

  private async cards(me: string, users: any[]) {
    const relation = await this.relations(me, users.map((u) => u._id));
    return users.map((u) => ({ ...u.toObject(), ...relation(String(u._id)) }));
  }

  async search(me: string, q: string) {
    const safe = q.trim().slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (!safe) return [];
    const blocked = await getBlockedIds(me);
    const users = await this.userRepository.getAll(
      { _id: { $nin: [me, ...blocked] }, $or: [{ userName: { $regex: safe, $options: "i" } }, { email: q.trim() }] } as any,
      CARD,
      { limit: 20 },
    );
    return this.cards(me, users);
  }

  async suggestions(me: string) {
    const friends = await getFriendIds(me);
    const pending = await requestRepo.getAll({ $or: [{ sender: me }, { receiver: me }] } as any);
    const blocked = await getBlockedIds(me);
    const excluded = new Set([me, ...blocked.map(String), ...friends.map(String), ...pending.flatMap((r) => [String(r.sender), String(r.receiver)])]);
    const users = await this.userRepository.getAll({ _id: { $nin: [...excluded] } } as any, CARD, { limit: 30, sort: { createdAt: -1 } });
    // الأصدقاء المشتركين الأول
    const mine = new Set(friends.map(String));
    const scored = await Promise.all(
      users.map(async (u) => ({ u, mutual: (await getFriendIds(u._id as any)).filter((id) => mine.has(String(id))).length })),
    );
    scored.sort((a, b) => b.mutual - a.mutual);
    return scored.slice(0, 12).map(({ u, mutual }) => ({ ...u.toObject(), mutual, relation: "none" }));
  }

  async block(me: string, userId: string) {
    if (me === userId) throw new BadRequestException("you can't block yourself");
    await this.find(userId);
    await blockRepo.model.updateOne({ blocker: me, blocked: userId }, { $setOnInsert: { blocker: me, blocked: userId } }, { upsert: true });
    // البلوك بيقطع الصداقة وأي طلبات
    await Promise.all([
      UserFriend.deleteMany({ $or: [{ user: me, friend: userId }, { user: userId, friend: me }] }),
      FriendRequest.deleteMany({ $or: [{ sender: me, receiver: userId }, { sender: userId, receiver: me }] }),
    ]);
  }

  async unblock(me: string, userId: string) {
    await blockRepo.deleteOne({ blocker: me, blocked: userId } as any);
  }

  async blockedList(me: string) {
    const rows = await blockRepo.getAll({ blocker: me } as any, {}, { sort: { createdAt: -1 }, populate: { path: "blocked", select: PUBLIC_USER } });
    return rows.map((r: any) => r.blocked).filter(Boolean);
  }

  async publicProfile(me: string, userId: string) {
    const user = await this.userRepository.getOne({ _id: userId }, `${CARD} coverPicture gender createdAt`);
    if (!user || (me !== userId && (await isBlockedBetween(me, userId)))) throw new NotFoundException("user not found");
    const [theirs, mine, postsCount] = await Promise.all([getFriendIds(userId), getFriendIds(me), postRepository.count({ userId } as any)]);
    const set = new Set(mine.map(String));
    const friends = await this.userRepository.getAll({ _id: { $in: theirs } } as any, CARD);
    return {
      user: (await this.cards(me, [user]))[0],
      friends,
      friendsCount: theirs.length,
      mutualCount: me === userId ? 0 : theirs.filter((id) => set.has(String(id))).length,
      postsCount,
    };
  }
}

export default new UserService(cloudProvider, userRepo, userFriendRepo);
