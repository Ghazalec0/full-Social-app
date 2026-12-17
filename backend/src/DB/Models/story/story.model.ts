import { model, Schema } from "mongoose";
import { IStory } from "../../../common";

const schema = new Schema<IStory>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    image: String,
    text: { type: String, maxLength: 200 },
    background: { type: Number, default: 0 },
    viewers: [{ type: Schema.Types.ObjectId, ref: "User" }],
    // TTL index: مونجو بيمسح الستوري لوحده بعد ما وقتها يخلص
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);

export const Story = model<IStory>("Story", schema);
