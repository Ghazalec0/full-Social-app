import { Types } from "mongoose";

export interface IReel {
  userId: Types.ObjectId;
  video: string;
  thumbnail?: string;
  caption?: string;
  duration: number; // ثواني
  viewers: Types.ObjectId[];
  viewsCount: number;
  reactionsCount: number;
  commentsCount: number;
  sharesCount: number;
}
