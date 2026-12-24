import { Types } from "mongoose";
import { Block } from "../../DB/Models/block/block.model";
import { UserFriend } from "../../DB/Models/user-friend/user-friend.model";

export const PUBLIC_USER = "userName profilePicture";

export async function getFriendIds(userId: string | Types.ObjectId): Promise<Types.ObjectId[]> {
  const rows = await UserFriend.find({ $or: [{ user: userId }, { friend: userId }] }).lean();
  return rows.map((r: any) => (String(r.user) === String(userId) ? r.friend : r.user));
}

// الأصدقاء اللي أنا حاططهم في المقرّبين عندي
export async function getMyCloseFriendIds(me: string | Types.ObjectId): Promise<Types.ObjectId[]> {
  const rows = await UserFriend.find({ $or: [{ user: me }, { friend: me }] }).lean();
  return rows
    .filter((r: any) => r.closeBy?.some((x: any) => String(x) === String(me)))
    .map((r: any) => (String(r.user) === String(me) ? r.friend : r.user));
}

// الناس اللي حاطيني في قايمة المقرّبين عندهم (علشان أشوف ستوري "المقرّبين" بتاعتهم)
export async function getCloseOwnerIds(me: string | Types.ObjectId): Promise<Types.ObjectId[]> {
  const rows = await UserFriend.find({ $or: [{ user: me }, { friend: me }] }).lean();
  return rows
    .map((r: any) => (String(r.user) === String(me) ? r.friend : r.user))
    .filter((other: any, i: number) => (rows[i] as any).closeBy?.some((x: any) => String(x) === String(other)));
}

// أي حد بينا وبينه بلوك (سواء أنا اللي عاملة أو هو)
export async function getBlockedIds(userId: string | Types.ObjectId): Promise<Types.ObjectId[]> {
  const rows = await Block.find({ $or: [{ blocker: userId }, { blocked: userId }] }).lean();
  return rows.map((r: any) => (String(r.blocker) === String(userId) ? r.blocked : r.blocker));
}

export async function isBlockedBetween(a: string | Types.ObjectId, b: string | Types.ObjectId) {
  return !!(await Block.exists({ $or: [{ blocker: a, blocked: b }, { blocker: b, blocked: a }] }));
}

export function pageOf(query: any, limit = 10) {
  const page = Math.max(1, Number(query?.page) || 1);
  return { limit, skip: (page - 1) * limit };
}
