import { Router, Request } from "express";
import { Types } from "mongoose";
import chatService from "./chat.service";
import { isAuthenticated, isValid } from "../../Middlewares";
import { multerUploadFile } from "../../common/utils/multer.utils";
import { createGroupSchema, editMessageSchema, membersSchema, updateGroupSchema } from "./chat.validation";

const router: Router = Router();
router.use(isAuthenticated, (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

const me = (req: Request) => new Types.ObjectId(req.user.sub);
const oid = (req: Request, key: string) => new Types.ObjectId(req.params[key] as string);

router.get("/", async (req, res) => {
  res.json({ message: "Success", data: await chatService.list(me(req)) });
});

router.post("/group", isValid(createGroupSchema), async (req, res) => {
  res.status(201).json({ message: "Success", data: await chatService.createGroup(me(req), req.body) });
});

router.get("/group/:groupId", async (req, res) => {
  res.json({ message: "Success", data: await chatService.getGroupChat(oid(req, "groupId"), me(req)) });
});

router.patch("/group/:groupId", multerUploadFile().single("image"), isValid(updateGroupSchema.partial()), async (req, res) => {
  await chatService.updateGroup(me(req), req.params.groupId as string, req.body, req.file);
  res.sendStatus(204);
});

router.post("/group/:groupId/members", isValid(membersSchema), async (req, res) => {
  await chatService.addMembers(me(req), req.params.groupId as string, req.body.participants);
  res.sendStatus(204);
});

router.delete("/group/:groupId/members/:userId", async (req, res) => {
  await chatService.removeMember(me(req), req.params.groupId as string, req.params.userId as string);
  res.sendStatus(204);
});

router.patch("/read/:chatId", async (req, res) => {
  await chatService.markRead(me(req), oid(req, "chatId"));
  res.sendStatus(204);
});

router.patch("/clear/:chatId", async (req, res) => {
  res.json(await chatService.clearChatForMe(me(req), oid(req, "chatId")));
});

router.post("/:chatId/image", multerUploadFile().single("image"), async (req, res) => {
  const data = await chatService.sendImage(me(req), oid(req, "chatId"), req.file, req.body?.content);
  res.status(201).json({ message: "Success", data });
});

router.patch("/message/:messageId", isValid(editMessageSchema), async (req, res) => {
  res.json({ message: "Success", data: await chatService.editMessage(me(req), req.params.messageId as string, req.body.content) });
});

router.delete("/message/:messageId", async (req, res) => {
  const scope = req.query.scope === "me" ? "me" : "everyone";
  res.json(await chatService.deleteMessage(me(req), req.params.messageId as string, scope));
});

router.get("/:userId", async (req, res) => {
  res.json({ message: "Success", data: await chatService.getChat(oid(req, "userId"), me(req)) });
});

router.delete("/:userId", async (req, res) => {
  res.json(await chatService.deleteChat(me(req), oid(req, "userId")));
});

export default router;
