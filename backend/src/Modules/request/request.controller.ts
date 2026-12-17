import { Router } from "express";
import { Types } from "mongoose";

import requestService from "./request.service";
import { isAuthenticated, isValid } from "../../Middlewares";
import { friendSchema } from "./request.validation";

const router = Router();

// incoming + outgoing
router.get("/", isAuthenticated, async (req, res) => {
  res.json({ success: true, data: await requestService.list(req.user.sub) });
});

// close friend / relationship
router.patch("/friend/:friendId", isAuthenticated, isValid(friendSchema), async (req, res) => {
  const data = await requestService.updateFriend(req.user.sub, req.params.friendId as string, req.body);
  res.json({ success: true, data });
});

// Send friend request
router.post(
  "/:receiverId",
  isAuthenticated,
  async (req, res, next) => {
    try {
      const senderId = new Types.ObjectId(req.user.sub);
      const receiverId = new Types.ObjectId(req.params.receiverId as string);

      await requestService.sendRequest(
        senderId,
        receiverId
      );

      return res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  }
);

// Accept friend request
router.post(
  "/accept/:id",
  isAuthenticated,
  async (req, res, next) => {
    try {
      const userId = new Types.ObjectId(req.user.sub);
      const requestId = new Types.ObjectId(req.params.id as string);

      await requestService.acceptRequest(
        userId,
        requestId
      );

      return res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  }
);

// Decline friend request
router.delete(
  "/decline/:id",
  isAuthenticated,
  async (req, res, next) => {
    try {
      const userId = new Types.ObjectId(req.user.sub);
      const requestId = new Types.ObjectId(req.params.id as string);

      await requestService.declineRequest2(
        userId,
        requestId
      );

      return res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  }
);

// Remove friend
router.delete(
  "/remove/:friendId",
  isAuthenticated,
  async (req, res, next) => {
    try {
      const userId = new Types.ObjectId(req.user.sub);
      const friendId = new Types.ObjectId(req.params.friendId as string);

      await requestService.removeFriend(
        userId,
        friendId
      );

      return res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  }
);

export default router;