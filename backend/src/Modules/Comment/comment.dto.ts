import z from "zod";
import { Types } from "mongoose";

export interface CreateCommentDTO {
  content?: string | undefined;
  attachment?: string;
  mentions?: Types.ObjectId[];

  // userId >> token mandatory
  // postId >> params mandatory
  // parentId >> params optional
}

export const commentSchema = z.object({
  content: z.string().trim().max(1000).optional(),
  // multipart بيبعت قيمة واحدة كـ string فبنحولها array
  mentions: z.preprocess((v) => (v === undefined ? v : [v].flat()), z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(10)).optional(),
});
