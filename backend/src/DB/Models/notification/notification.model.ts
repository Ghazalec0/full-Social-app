import { model, Schema } from "mongoose";
import { INotification, NOTIFICATION_TYPE } from "../../../common";

const schema = new Schema<INotification>(
  {
    recipient: { type: Schema.Types.ObjectId, ref: "User", required: true },
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: Object.values(NOTIFICATION_TYPE), required: true },
    post: { type: Schema.Types.ObjectId, ref: "Post" },
    comment: { type: Schema.Types.ObjectId, ref: "Comment" },
    story: { type: Schema.Types.ObjectId, ref: "Story" },
    reel: { type: Schema.Types.ObjectId, ref: "Reel" },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);
schema.index({ recipient: 1, createdAt: -1 });

export const Notification = model<INotification>("Notification", schema);
