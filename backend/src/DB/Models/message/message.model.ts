import { model, Schema } from "mongoose";
import { IMessage } from "../../../common/interfaces/message.interface";

const schema = new Schema<IMessage>({
    content: String,
    sender: {type: Schema.Types.ObjectId, ref: "User", required: true},
    chat: {type: Schema.Types.ObjectId, ref: "Chat", required: true},
    attachment: String,
    edited: { type: Boolean, default: false },
    deleted: { type: Boolean, default: false },
    readBy: [{ _id: false, user: { type: Schema.Types.ObjectId, ref: "User" }, readAt: Date }],
    deleteFor: [{ _id: false, user: { type: Schema.Types.ObjectId, ref: "User" }, deletedAt: Date }],
}, {timestamps: true});

schema.index({ chat: 1, createdAt: -1 });

export const Message = model<IMessage>("Message", schema);