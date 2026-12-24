import { model, Schema } from "mongoose";
import { IReel } from "../../../common";

const schema = new Schema<IReel>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    video: { type: String, required: true },
    thumbnail: String,
    caption: { type: String, maxLength: 500, default: "" },
    duration: { type: Number, default: 0, min: 0, max: 90 },
    viewers: [{ type: Schema.Types.ObjectId, ref: "User", select: false }],
    viewsCount: { type: Number, default: 0 },
    reactionsCount: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
    sharesCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);
schema.index({ createdAt: -1 });
schema.index({ userId: 1, createdAt: -1 });

export const Reel = model<IReel>("Reel", schema);
