import { Router } from "express";
import z from "zod";
import reelService from "./reel.service";
import { isAuthenticated, isValid } from "../../Middlewares";
import { reactionSchema } from "../../common";
import { multerUploadMedia } from "../../common/utils/multer.utils";

const createSchema = z.object({
  caption: z.string().trim().max(500).optional(),
  duration: z.coerce.number().min(0).max(90).optional(), // بيتحسب في المتصفح (حد أقصى 90 ثانية)
});
const commentSchema = z.object({ content: z.string().trim().min(1).max(500) });

const router = Router();
router.use(isAuthenticated);

router.get("/", async (req, res) => {
  res.json({ success: true, data: await reelService.list(req.user.sub, req.query) });
});

// multipart: video (مطلوب) + thumbnail (اختياري، بيتاخد من الفيديو في المتصفح)
router.post("/", multerUploadMedia().fields([{ name: "video", maxCount: 1 }, { name: "thumbnail", maxCount: 1 }]), isValid(createSchema), async (req, res) => {
  const data = await reelService.create(req.user.sub, req.body, req.files as any);
  res.status(201).json({ success: true, data });
});

router.get("/:id", async (req, res) => {
  res.json({ success: true, data: await reelService.getOne(req.params.id as string, req.user.sub) });
});

router.delete("/:id", async (req, res) => {
  await reelService.delete(req.params.id as string, req.user.sub);
  res.sendStatus(204);
});

router.post("/:id/view", async (req, res) => {
  await reelService.view(req.params.id as string, req.user.sub);
  res.sendStatus(204);
});

router.post("/:id/reaction", isValid(reactionSchema), async (req, res) => {
  await reelService.react(req.params.id as string, req.user.sub, req.body.reaction);
  res.sendStatus(204);
});

router.post("/:id/share", async (req, res) => {
  res.json({ success: true, data: await reelService.share(req.params.id as string, req.user.sub) });
});

router.get("/:id/comments", async (req, res) => {
  res.json({ success: true, data: await reelService.comments(req.params.id as string, req.user.sub, req.query) });
});

router.post("/:id/comments", isValid(commentSchema), async (req, res) => {
  res.status(201).json({ success: true, data: await reelService.addComment(req.params.id as string, req.user.sub, req.body.content) });
});

router.delete("/:id/comments/:commentId", async (req, res) => {
  await reelService.deleteComment(req.params.id as string, req.params.commentId as string, req.user.sub);
  res.sendStatus(204);
});

export default router;
