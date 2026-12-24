import { Router } from "express";
import z from "zod";
import notificationService from "./notification.service";
import { isAuthenticated, isValid } from "../../Middlewares";

const ids = z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(200);
const stateSchema = z.object({ ids: ids.optional(), read: z.boolean() });
const deleteSchema = z.object({ ids });

const router = Router();
router.use(isAuthenticated);

router.get("/", async (req, res) => {
  res.json({ success: true, data: await notificationService.list(req.user.sub, req.query) });
});

// تعليم الكل كمقروء
router.patch("/read", async (req, res) => {
  await notificationService.setRead(req.user.sub, true);
  res.sendStatus(204);
});

// تعليم إشعارات محددة كمقروء / غير مقروء
router.patch("/state", isValid(stateSchema), async (req, res) => {
  await notificationService.setRead(req.user.sub, req.body.read, req.body.ids);
  res.sendStatus(204);
});

router.patch("/:id/read", async (req, res) => {
  await notificationService.setRead(req.user.sub, true, [req.params.id as string]);
  res.sendStatus(204);
});

// حذف إشعارات محددة (مجموعة)
router.post("/delete", isValid(deleteSchema), async (req, res) => {
  await notificationService.remove(req.user.sub, { ids: req.body.ids });
  res.sendStatus(204);
});

// ?scope=all | read
router.delete("/", async (req, res) => {
  await notificationService.remove(req.user.sub, { scope: String(req.query.scope ?? "") });
  res.sendStatus(204);
});

router.delete("/:id", async (req, res) => {
  await notificationService.remove(req.user.sub, { ids: [req.params.id as string] });
  res.sendStatus(204);
});

export default router;
