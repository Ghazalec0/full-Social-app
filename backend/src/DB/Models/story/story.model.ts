import { model, Schema } from "mongoose";
import { IStory } from "../../../common";

const schema = new Schema<IStory>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    image: String,
    text: { type: String, maxLength: 200 },
    background: { type: Number, default: 0 },
    audience: { type: String, enum: ["friends", "close", "custom"], default: "friends" },
    allowed: [{ type: Schema.Types.ObjectId, ref: "User" }],
    viewers: [{ type: Schema.Types.ObjectId, ref: "User" }],
    reactionsCount: { type: Number, default: 0 },
    // بعد 24 ساعة بتتخفي من أي query، وـ purgeExpired بتمسحها (وملفاتها) من الداتابيس والتخزين
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
schema.index({ userId: 1, expiresAt: 1 });

export const Story = model<IStory>("Story", schema);
