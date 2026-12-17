import { Router, Request, Response } from "express";
import { Types } from "mongoose";

import commentService from "./comment.service";
import { commentSchema } from "./comment.dto";
import { multerUploadFile, reactionSchema } from "../../common";
import { isAuthenticated, isValid } from "../../Middlewares";

const createMiddlewares = [isAuthenticated, multerUploadFile().single("attachment"), isValid(commentSchema)];

async function createComment(req: Request, res: Response) {
  const data = await commentService.create(req.body, req.params as any, new Types.ObjectId(req.user.sub), req.file);
  res.status(201).json({ success: true, message: "Comment created successfully", data });
}

async function getComments(req: Request, res: Response) {
  res.json({ success: true, data: await commentService.getAll(req.params as any, req.user.sub) });
}

// nested >> /post/:postId/comment{/:parentId}
export const postCommentRouter = Router({ mergeParams: true });
postCommentRouter.post("{/:parentId}", ...createMiddlewares, createComment);
postCommentRouter.get("{/:parentId}", isAuthenticated, getComments);

// /comment
const router = Router();

// Add reaction to comment
router.post("/:id/reaction", isAuthenticated, isValid(reactionSchema), async (req, res) => {
  await commentService.react(req.params.id as string, new Types.ObjectId(req.user.sub), req.body.reaction);
  res.sendStatus(204);
});

router.post("/:postId{/:parentId}", ...createMiddlewares, createComment);
router.get("/:postId{/:parentId}", isAuthenticated, getComments);

router.patch("/:id", isAuthenticated, isValid(commentSchema), async (req, res) => {
  res.json({ success: true, data: await commentService.update(req.params.id as string, req.user.sub, req.body.content) });
});

router.delete("/:id", isAuthenticated, async (req, res) => {
  await commentService.delete(req.params.id as string, req.user.sub);
  res.sendStatus(204);
});

export default router;
