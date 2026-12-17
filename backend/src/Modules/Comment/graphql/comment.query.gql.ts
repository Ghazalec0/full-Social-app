import { GraphQLNonNull, GraphQLString } from "graphql";
import commentService from "../comment.service";
import { CommentGqlType } from "./comment.type.gql";
import { isAuthGQL } from "../../../Middlewares";

export const commentGQLQuery = {
  comment: {
    type: CommentGqlType,
    args: { commentId: { type: new GraphQLNonNull(GraphQLString) } },
    resolve: async (_: unknown, args: { commentId: string }, context: any) => {
      const me = isAuthGQL(context);
      return commentService.getComment(args.commentId, me);
    },
  },
};
