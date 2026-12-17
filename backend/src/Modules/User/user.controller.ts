import { Router } from "express";
import { Types } from "mongoose";

import userService from "./user.service";
import { multerUploadFile } from "../../common";
import { isAuthenticated, isValid } from "../../Middlewares";
import { changePasswordSchema, fcmTokenSchema, updateProfileSchema } from "./user.validation";

const router = Router();
router.use(isAuthenticated);

// نفس الـ service للاتنين: upload-avatar (field: avatar) و profile-pic (field: profile-pic)
for (const [path, field, target] of [
  ["/upload-avatar", "avatar", "profilePicture"],
  ["/profile-pic", "profile-pic", "profilePicture"],
  ["/cover", "cover", "coverPicture"],
] as const) {
  router.post(path, multerUploadFile().single(field), async (req, res) => {
    const data = await userService.uploadPicture(req.file, req.user.sub, target);
    res.json({ success: true, message: "Uploaded", data });
  });
}

// Get my profile
router.get("/", async (req, res) => {
  const data = await userService.profile(new Types.ObjectId(req.user.sub));
  res.json({ success: true, message: "Profile fetched successfully", data });
});

router.patch("/", isValid(updateProfileSchema), async (req, res) => {
  await userService.update(req.user.sub, req.body);
  res.sendStatus(204);
});

router.patch("/password", isValid(changePasswordSchema), async (req, res) => {
  await userService.changePassword(req.user.sub, req.body.oldPassword, req.body.newPassword);
  res.sendStatus(204);
});

router.patch("/fcm-token", isValid(fcmTokenSchema), async (req, res) => {
  await userService.saveFcmToken(req.user.sub, req.body.token);
  res.sendStatus(204);
});

router.get("/search", async (req, res) => {
  res.json({ success: true, data: await userService.search(req.user.sub, String(req.query.q ?? "")) });
});

router.get("/suggestions", async (req, res) => {
  res.json({ success: true, data: await userService.suggestions(req.user.sub) });
});

router.get("/blocked", async (req, res) => {
  res.json({ success: true, data: await userService.blockedList(req.user.sub) });
});

router.post("/block/:userId", async (req, res) => {
  await userService.block(req.user.sub, req.params.userId as string);
  res.sendStatus(204);
});

router.delete("/block/:userId", async (req, res) => {
  await userService.unblock(req.user.sub, req.params.userId as string);
  res.sendStatus(204);
});

router.get("/:userId", async (req, res) => {
  res.json({ success: true, data: await userService.publicProfile(req.user.sub, req.params.userId as string) });
});

export default router;
