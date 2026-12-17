import { Router } from "express";
import z from "zod";
import storyService from "./story.service";
import { isAuthenticated, isValid } from "../../Middlewares";
import { multerUploadFile } from "../../common";

const storySchema = z.object({
  text: z.string().trim().max(200).optional(),
  background: z.coerce.number().int().min(0).max(5).optional(),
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

router.delete("/:id", async (req, res) => {
  await storyService.delete(req.params.id as string, req.user.sub);
  res.sendStatus(204);
});

export default router;
