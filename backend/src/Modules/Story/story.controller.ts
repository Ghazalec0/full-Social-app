import { Router } from "express";
import z from "zod";
import { Types } from "mongoose";
import storyService from "./story.service";
import { isAuthenticated, isValid } from "../../Middlewares";
import { multerUploadFile, reactionSchema } from "../../common";

const storySchema = z.object({
  text: z.string().trim().max(200).optional(),
  background: z.coerce.number().int().min(0).max(5).optional(),
  audience: z.enum(["friends", "close", "custom"]).optional(),
  // multipart بيبعت قيمة واحدة كـ string فبنحولها array
  allowed: z.preprocess((v) => (v === undefined ? v : [v].flat()), z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(100)).optional(),
});

const router = Router();
router.use(isAuthenticated);

router.get("/", async (req, res) => {
  res.json({ success: true, data: await storyService.feed(req.user.sub) });
});

router.post("/", multerUploadFile().single("image"), isValid(storySchema), async (req, res) => {
  res.status(201).json({ success: true, data: await storyService.create(req.user.sub, req.body, req.file) });
});

router.post("/:id/view", async (req, res) => {
  await storyService.view(req.params.id as string, req.user.sub);
  res.sendStatus(204);
});

router.post("/:id/reaction", isValid(reactionSchema), async (req, res) => {
  res.json({ success: true, data: await storyService.react(req.params.id as string, req.user.sub, req.body.reaction) });
});

router.get("/:id/viewers", async (req, res) => {
  res.json({ success: true, data: await storyService.viewers(req.params.id as string, req.user.sub) });
});

router.delete("/:id", async (req, res) => {
  await storyService.delete(req.params.id as string, req.user.sub);
  res.sendStatus(204);
});

export default router;
