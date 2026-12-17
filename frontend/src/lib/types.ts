export interface User {
  _id: string;
  userName: string;
  profilePicture?: string;
  coverPicture?: string;
  email?: string;
  bio?: string;
  gender?: number;
  phoneNumber?: string;
  createdAt?: string;
  relation?: "self" | "friends" | "sent" | "received" | "none";
  requestId?: string;
  closeFriend?: boolean;
  relationship?: string | null;
  mutual?: number;
}
export interface Post {
  _id: string;
  userId: User;
  content?: string;
  attachments?: string[];
  privacy?: "public" | "friends";
  sharedPost?: Post | null;
  isShare?: boolean;
  reactionsCount: number;
  commentsCount: number;
  sharesCount: number;
  myReaction: number | null;
  topReactions: number[];
  saved: boolean;
  createdAt: string;
}
export interface Comment {
  _id: string;
  userId: User;
  postId: string;
  content?: string;
  attachment?: string;
  reactionsCount: number;
  myReaction: number | null;
  repliesCount: number;
  createdAt: string;
}
export interface Message {
  _id: string;
  chat: string;
  sender: User;
  content?: string;
  attachment?: string;
  edited?: boolean;
  deleted?: boolean;
  readBy?: { user: string }[];
  createdAt: string;
}
export interface Chat {
  _id: string;
  chatType: "private" | "group";
  participants: User[];
  admin?: User[];
  group?: string;
  group_image?: string;
  lastMessage?: Message;
  unread?: number;
  online?: string[];
}
export interface Notice {
  _id: string;
  type: string;
  sender: User;
  post?: string;
  read: boolean;
  createdAt: string;
}
