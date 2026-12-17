import { GraphQLNonNull, GraphQLString } from "graphql";
import { PostTypeGql } from "./post.type.gql";
import postService from "../post.service";
import { isAuthGQL } from "../../../Middlewares";

export const postGQLQuery = {
  post: {
    type: PostTypeGql,
    args: { postId: { type: new GraphQLNonNull(GraphQLString) } },
    resolve: async (_: unknown, args: { postId: string }, context: any) => {
      const me = isAuthGQL(context);
      return postService.getOne(args.postId, me);
    },
  },
};
