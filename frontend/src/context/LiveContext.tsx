import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { io, Socket } from "socket.io-client";
import { AnimatePresence, motion } from "framer-motion";
import { API, api, media, refreshSession, tokens } from "../lib/api";
import { Chat, Notice } from "../lib/types";
import { useAuth } from "./AuthContext";
import { useI18n } from "../lib/i18n";

export const NOTICE_TEXT: Record<string, string> = {
  friend_request: "sent you a friend request",
  friend_accept: "accepted your friend request",
  reaction: "reacted to your content",
  comment: "commented on your post",
  reply: "replied to your comment",
  mention: "mentioned you",
  share: "shared your post",
  group: "added you to a group",
  story_reaction: "reacted to your story",
  reel_reaction: "reacted to your reel",
  reel_comment: "commented on your reel",
  story_reply: "replied to your story",
};

interface Live {
  socket: Socket | null;
  online: Set<string>;
  unreadNotices: number;
  unreadMessages: number;
  requests: number;
  refresh: () => void;
  toast: (text: string, tone?: "ok" | "error") => void;
  run: (action: () => Promise<unknown>, done?: string) => Promise<boolean>;
}

const Ctx = createContext<Live>(null!);
export const useLive = () => useContext(Ctx);

// بيسمع event من السوكت طول ما الـ component موجود
export function useSocketEvent(event: string, handler: (data: any) => void) {
  const { socket } = useLive();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const listener = (data: any) => ref.current(data);
    socket?.on(event, listener);
    return () => { socket?.off(event, listener); };
  }, [socket, event]);
}

export function LiveProvider({ children }: { children: ReactNode }) {
  const { me, reload } = useAuth();
  const { t, tErr } = useI18n();
  const tRef = useRef(t);
  tRef.current = t;
  const [socket, setSocket] = useState<Socket | null>(null);
  const [online, setOnline] = useState(new Set<string>());
  const [counts, setCounts] = useState({ unreadNotices: 0, unreadMessages: 0, requests: 0 });
  const [toasts, setToasts] = useState<{ id: number; text: string; tone: string; image?: string }[]>([]);

  const push = useCallback((text: string, tone = "ok", image?: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone, image }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const refresh = useCallback(() => {
    if (!tokens.access) return;
    Promise.all([api("/notification"), api<Chat[]>("/chat"), api("/request")])
      .then(([n, chats, r]) =>
        setCounts({
          unreadNotices: n.unread,
          unreadMessages: chats.reduce((sum, c) => sum + (c.unread || 0), 0),
          requests: r.incoming.length,
        }),
      )
      .catch(() => undefined);
  }, []);

  const run = useCallback(async (action: () => Promise<unknown>, done?: string) => {
    try {
      await action();
      if (done) push(done);
      return true;
    } catch (e: any) {
      push(e.message, "error");
      return false;
    }
  }, [push]);

  useEffect(() => {
    if (!me?._id || !API) return;
    refresh();
    const s = io(API, { auth: (cb) => cb({ authorization: tokens.access }) });
    s.on("connect", refresh);
    s.on("connect_error", async (e) => {
      if (/token/i.test(e.message) && (await refreshSession())) s.connect();
    });
    s.on("onlineFriends", (ids: string[]) => setOnline(new Set(ids)));
    s.on("presence", ({ userId, online }) =>
      setOnline((set) => {
        const next = new Set(set);
        online ? next.add(userId) : next.delete(userId);
        return next;
      }),
    );
    s.on("notification", (n: Notice) => {
      const text = `\u2068${n.sender.userName}\u2069 ${tRef.current(NOTICE_TEXT[n.type] ?? "")}`;
      push(text, "ok", media(n.sender.profilePicture));
      if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification("Lamma", { body: text });
      if (n.type === "friend_accept") {
        reload();
        s.emit("onlineFriends", (ids: string[]) => setOnline(new Set(ids)));
      }
      refresh();
    });
    s.on("newMessage", (m) => {
      if (m.sender._id !== me._id) {
        if (!location.pathname.startsWith("/messages")) push(`\u2068${m.sender.userName}\u2069: ${m.content || tRef.current("sent a photo")}`, "ok", media(m.sender.profilePicture));
        setTimeout(refresh, 600);
      }
    });
    s.on("chatDeleted", refresh);
    s.on("custom_error", (e) => push(e.message, "error"));
    setSocket(s);
    return () => { s.disconnect(); setSocket(null); };
  }, [me?._id]);

  return (
    <Ctx.Provider value={{ socket, online, ...counts, refresh, toast: push, run }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map((x) => (
            <motion.div key={x.id} layout className={`toast ${x.tone}`} initial={{ opacity: 0, x: 60, scale: 0.9 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 60 }}>
              {x.image && <img src={x.image} alt="" />}
              <span>{x.tone === "error" ? tErr(x.text) : t(x.text)}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
