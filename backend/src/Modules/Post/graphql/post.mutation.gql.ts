import { GraphQLList, GraphQLString, GraphQLBoolean, GraphQLNonNull } from "graphql";
import { Types } from "mongoose";
import postService from "../post.service";
import { PostTypeGql } from "./post.type.gql";
import { isAuthGQL, isValidGQL } from "../../../Middlewares";
import { createPostSchema, updatePostSchema } from "../post.dto";

export const postMutationGql = {
  addPost: {
    type: PostTypeGql,
    args: {
      content: { type: GraphQLString },
      attachments: { type: new GraphQLList(GraphQLString) },
    },
    resolve: async (_: any, args: { content?: string; attachments?: string[] }, context: any) => {
      const me = isAuthGQL(context);
      await isValidGQL(createPostSchema, args);
      return postService.create(args, new Types.ObjectId(me));
    },
  },

  updatePost: {
    type: PostTypeGql,
    args: {
      content: { type: GraphQLString },
      postId: { type: new GraphQLNonNull(GraphQLString) },
    },
    resolve: async (_: any, args: { content?: string; postId: string }, context: any) => {
      const me = isAuthGQL(context);
      const { postId, ...data } = args;
      await isValidGQL(updatePostSchema, data);
      return postService.update(postId, me, data);
    },
  },

  deletePost: {
    type: GraphQLBoolean,
    args: { postId: { type: new GraphQLNonNull(GraphQLString) } },
    resolve: async (_: any, args: { postId: string }, context: any): Promise<boolean> => {
      const me = isAuthGQL(context);
      return postService.delete(args.postId, me);
    },
  },
};
