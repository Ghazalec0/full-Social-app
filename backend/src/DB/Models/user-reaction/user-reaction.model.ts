import { model, Schema } from "mongoose";
import { IUserReaction, ON_MODEL, SYS_REACTION } from "../../../common";

const schema = new Schema<IUserReaction>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    refId: { type: Schema.Types.ObjectId, refPath: "onModel", required: true },
    onModel: {
      type: String,
      required: true,
      enum: ON_MODEL,
    },
    reaction: { type: Number, enum: SYS_REACTION, default: SYS_REACTION.like },
    // تفاعلات الستوري بتتمسح لوحدها مع انتهاء الستوري (TTL)
    expiresAt: { type: Date, expires: 0 },
  },
  { timestamps: true },
);

schema.index({ userId: 1, refId: 1, onModel: 1 }, { unique: true });

export const UserReaction = model<IUserReaction>("UserReaction", schema);