import { Types } from "mongoose";
import { NOTIFICATION_TYPE } from "../enums";

export interface INotification {
  recipient: Types.ObjectId;
  sender: Types.ObjectId;
  type: NOTIFICATION_TYPE;
  post?: Types.ObjectId;
  comment?: Types.ObjectId;
  read: boolean;
}
