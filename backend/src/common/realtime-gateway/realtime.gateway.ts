import { Server, Socket } from "socket.io";
import * as http from "http";
import { ACCESS_TOKEN_SECRET } from "../../config";
import { verify, JwtPayload } from "jsonwebtoken";
import { Types } from "mongoose";
import chatService from "../../Modules/chat/chat.service";
import { userRepo } from "../../DB/Models/user/user.repository";
import { getFriendIds } from "../utils/user.utils";
import { emitTo, isOnline, setIO } from "./emitter";

interface SocketUser extends JwtPayload {
  sub: string;
  email: string;
}

export class RealtimeGateway {
  private readonly _io: Server;

  constructor(server: http.Server) {
    this._io = new Server(server, { cors: { origin: "*" } });
    setIO(this._io);
    this.establishConnection();
  }

  public establishConnection(): void {
    this._io.use((socket: Socket, next): void => {
      const token = socket.handshake.auth?.authorization;
      if (!token) return next(new Error("Access token is required"));
      try {
        socket.data = verify(token, ACCESS_TOKEN_SECRET) as SocketUser;
        next();
      } catch {
        next(new Error("Invalid access token"));
      }
    });

    this._io.on("connection", (socket: Socket): void => {
      const user = socket.data as SocketUser;
      const me = new Types.ObjectId(user.sub);
      // room باسم اليوزر >> كل أجهزته بتستقبل
      socket.join(user.sub);

      // أي handler يقع ميوقعش السيرفر
      const on = (event: string, handler: (data: any) => Promise<void>) =>
        socket.on(event, async (data, ack) => {
          try {
            await handler(data ?? {});
            if (typeof ack === "function") ack({ success: true });
          } catch (error) {
            console.log(`${event} error:`, (error as Error).message);
            socket.emit("custom_error", { message: (error as Error).message });
            if (typeof ack === "function") ack({ success: false, message: (error as Error).message });
          }
        });

      on("sendMessage", async ({ content, sendTo }) => {
        const text = String(content ?? "").trim().slice(0, 2000);
        if (!text || !sendTo) return;
        const message = await chatService.createMessage(me, new Types.ObjectId(sendTo), text);
        socket.emit("successMessage", { content: text, sendTo, message });
      });

      on("sendGroupMessage", async ({ content, groupId }) => {
        const text = String(content ?? "").trim().slice(0, 2000);
        if (!text || !groupId) return;
        const message = await chatService.createGroupMessage(me, new Types.ObjectId(groupId), text);
        socket.emit("successMessage", { content: text, sendTo: groupId, message });
      });

      on("typing", async ({ sendTo, groupId, isTyping }) => {
        if (!sendTo && !groupId) return;
        const targets = groupId ? await chatService.participantIds(me, groupId) : [String(sendTo)];
        if (!targets.length) return;
        const sender = await userRepo.getOne({ _id: me }, "userName profilePicture");
        emitTo(targets, "typing", { from: user.sub, sender, isTyping: !!isTyping, groupId: groupId || null });
      });

      this.presence(user.sub, socket).catch((e) => console.log("presence:", e.message));
    });
  }

  private async presence(userId: string, socket: Socket) {
    socket.on("disconnect", async () => {
      if (isOnline(userId)) return; // لسه فاتح من جهاز تاني
      const friends = (await getFriendIds(userId)).map(String);
      if (friends.length) emitTo(friends, "presence", { userId, online: false });
    });
    const friends = (await getFriendIds(userId)).map(String);
    socket.on("onlineFriends", (ack) => typeof ack === "function" && ack(friends.filter(isOnline)));
    socket.emit("onlineFriends", friends.filter(isOnline));
    if (friends.length) emitTo(friends, "presence", { userId, online: true });
  }

  public get io(): Server {
    return this._io;
  }
}
