import { Router } from "express";
import notificationService from "./notification.service";
import { isAuthenticated } from "../../Middlewares";

const router = Router();
router.use(isAuthenticated);

router.get("/", async (req, res) => {
  res.json({ success: true, data: await notificationService.list(req.user.sub, req.query) });
});

router.patch("/read", async (req, res) => {
  await notificationService.markRead(req.user.sub);
  res.sendStatus(204);
});

router.patch("/:id/read", async (req, res) => {
  await notificationService.markRead(req.user.sub, req.params.id as string);
  res.sendStatus(204);
});

export default router;
