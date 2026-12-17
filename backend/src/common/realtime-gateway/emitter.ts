import type { Server } from "socket.io";

// بيخلي الـ services تبعت events من غير ما تعتمد على الـ gateway نفسه
let io: Server | undefined;

export const setIO = (server: Server) => (io = server);
export const emitTo = (rooms: string | string[], event: string, payload: unknown) => {
  io?.to(rooms).emit(event, payload);
};
export const isOnline = (userId: string) => !!io?.sockets.adapter.rooms.has(userId);
export const joinRoom = (userId: string, room: string) => io?.in(userId).socketsJoin(room);
export const leaveRoom = (userId: string, room: string) => io?.in(userId).socketsLeave(room);
