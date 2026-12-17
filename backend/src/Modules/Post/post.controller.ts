import { Router } from "express";
import { Types } from "mongoose";

import postService from "./post.service";
import { createPostSchema, sharePostSchema, updatePostSchema } from "./post.dto";
import { isAuthenticated, isValid } from "../../Middlewares";
import { multerUploadFile, reactionSchema } from "../../common";
import { postCommentRouter } from "../Comment/comment.controller";

const router = Router();

router.use("/:postId/comment", postCommentRouter);
router.use(isAuthenticated);

const me = (req: { user: { sub: string } }) => new Types.ObjectId(req.user.sub);

// Feed >> ?scope=feed|explore|saved &userId= &page=
router.get("/", async (req, res) => {
  res.json({ success: true, data: await postService.list(req.user.sub, req.query) });
});

// Create post (json أو multipart بـ images)
router.post("/create", multerUploadFile().array("images", 6), isValid(createPostSchema), async (req, res) => {
  const createdPost = await postService.create(req.body, me(req), req.files as Express.Multer.File[] | undefined);
  res.status(201).json({ success: true, message: "Post created successfully", data: { createdPost } });
});

router.get("/:postId", async (req, res) => {
  res.json({ success: true, data: await postService.getOne(req.params.postId as string, req.user.sub) });
});

router.patch("/:postId", isValid(updatePostSchema), async (req, res) => {
  res.json({ success: true, data: await postService.update(req.params.postId as string, req.user.sub, req.body) });
});

router.delete("/:postId", async (req, res) => {
  await postService.delete(req.params.postId as string, req.user.sub);
  res.sendStatus(204);
});

// Add / remove reaction
router.post("/:postId/reaction", isValid(reactionSchema), async (req, res) => {
  await postService.react(req.params.postId as string, me(req), req.body.reaction);
  res.sendStatus(204);
});

router.get("/:postId/reactions", async (req, res) => {
  res.json({ success: true, data: await postService.reactions(req.params.postId as string, req.user.sub) });
});

router.post("/:postId/share", isValid(sharePostSchema), async (req, res) => {
  const data = await postService.share(req.params.postId as string, me(req), req.body.content);
  res.status(201).json({ success: true, data });
});

router.post("/:postId/save", async (req, res) => {
  res.json({ success: true, data: await postService.toggleSave(req.params.postId as string, req.user.sub) });
});

export default router;
