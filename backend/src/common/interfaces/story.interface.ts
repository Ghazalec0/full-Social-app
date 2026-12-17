import { Types } from "mongoose";

export interface IStory {
  userId: Types.ObjectId;
  image?: string;
  text?: string;
  background?: number;
  viewers: Types.ObjectId[];
  expiresAt: Date;
}
