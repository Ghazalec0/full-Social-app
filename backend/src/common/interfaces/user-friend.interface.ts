
import {Types} from "mongoose";
import {SUS_USER_RELATION} from "../enums";

export interface IUserFriend {
  user: Types.ObjectId;
  friend: Types.ObjectId;
  closeFriend: boolean;
  closeBy?: Types.ObjectId[]; // مين اللي حاطط الصاحب ده في المقرّبين (اتجاهي)
  relationship?: SUS_USER_RELATION; // todo >> enum ['son','sister']
}