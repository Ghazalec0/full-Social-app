import { UserGqlType } from "./user.gql.type";
import userService from "../user.service";
import { Types } from "mongoose";
import { isAuthGQL } from "../../../Middlewares";

export const userGQLQuery = {
  user: {
    type: UserGqlType,
    // بيرجع بروفايلك انت
    resolve: async (_: unknown, __: unknown, context: any) => {
      const me = isAuthGQL(context);
      return (await userService.profile(new Types.ObjectId(me))).user;
    },
  },
};
