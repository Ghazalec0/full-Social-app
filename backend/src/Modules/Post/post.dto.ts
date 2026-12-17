import z from "zod";
import { Types } from "mongoose";
import { POST_PRIVACY, SYS_REACTION } from "../../common/enums";

// data transfer object
export interface CreatePostDTO {
  // userId will be extracted from the token >> req.user.sub
  content?: string | undefined;
  attachments?: string[] | undefined; // [key, key, ...]
  privacy?: POST_PRIVACY | undefined;
}

const content = z.string().trim().max(3000);

export const createPostSchema = z.object({
  content: content.optional(),
  attachments: z.array(z.string()).max(6).optional(),
  privacy: z.enum(POST_PRIVACY).optional(),
});

export const updatePostSchema = z.object({
  content: content.optional(),
  privacy: z.enum(POST_PRIVACY).optional(),
});

export const sharePostSchema = z.object({ content: content.optional() });

export interface AddReactionDTO {
  postId: Types.ObjectId;
  reaction: SYS_REACTION;
}
