import { Types } from "mongoose";

export type StoryAudience = "friends" | "close" | "custom";

export interface IStory {
  userId: Types.ObjectId;
  image?: string;
  text?: string;
  background?: number;
  audience?: StoryAudience; // مين يقدر يشوفها
  allowed?: Types.ObjectId[]; // لو audience = custom
  viewers: Types.ObjectId[];
  reactionsCount?: number;
  expiresAt: Date;
}
