import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AtSign, Bell, Check, CheckCheck, Clapperboard, Heart, MessageCircle, MoreHorizontal, Repeat2, Trash2, UserPlus, Users } from "lucide-react";
import { api } from "../lib/api";
import { ago } from "../lib/format";
import { Notice } from "../lib/types";
import { NOTICE_TEXT, useLive, useSocketEvent } from "../context/LiveContext";
import { useI18n } from "../lib/i18n";
import { Avatar, Confirm, Empty, Menu, Skeleton } from "../components/ui";

// أيقونة صغيرة على الأفاتار بتوضح نوع الإشعار (زي فيسبوك)
const BADGE: Record<string, { icon: typeof Heart; color: string }> = {
  reaction: { icon: Heart, color: "#f02849" }, story_reaction: { icon: Heart, color: "#f02849" }, reel_reaction: { icon: Heart, color: "#f02849" },
  comment: { icon: MessageCircle, color: "#31a24c" }, reply: { icon: MessageCircle, color: "#31a24c" }, reel_comment: { icon: MessageCircle, color: "#31a24c" }, story_reply: { icon: MessageCircle, color: "#31a24c" },
  friend_request: { icon: UserPlus, color: "#1877f2" }, friend_accept: { icon: UserPlus, color: "#1877f2" },
  share: { icon: Repeat2, color: "#1877f2" }, mention: { icon: AtSign, color: "#7f5af0" }, group: { icon: Users, color: "#1877f2" },
};
const GROUPABLE = new Set(["reaction", "comment", "reply", "share", "mention", "story_reaction", "reel_reaction", "reel_comment"]);
const targetOf = (n: Notice) => n.comment?._id ?? n.post?._id ?? n.story?._id ?? n.reel?._id ?? "";
const DAY = 24 * 60 * 60 * 1000;

interface Group { key: string; items: Notice[]; ids: string[]; read: boolean; latest: Notice }
const full = (n: Notice) => n.comment?.content ?? n.post?.content ?? n.story?.text ?? n.reel?.caption ?? "";
const snippet = (n: Notice) => full(n).slice(0, 70).trimEnd();

function groupUp(items: Notice[]): Group[] {
  const map = new Map<string, Group>();
  for (const n of items) {
    const key = GROUPABLE.has(n.type) ? `${n.type}:${targetOf(n)}` : n._id;
    const g = map.get(key);
    if (g) { g.items.push(n); g.ids.push(n._id); g.read &&= n.read; } else map.set(key, { key, items: [n], ids: [n._id], read: n.read, latest: n });
  }
  return [...map.values()];
}

export function Notifications() {
  const { refresh } = useLive();
  const { t, lang } = useI18n();
  const nav = useNavigate();
  const [items, setItems] = useState<Notice[] | null>(null);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [confirm, setConfirm] = useState<"read" | "all" | null>(null);

  const load = useCallback(async (p: number, reset: boolean) => {
    const r = await api<{ items: Notice[]; hasMore: boolean }>(`/notification?page=${p}${tab === "unread" ? "&unread=true" : ""}`).catch(() => ({ items: [] as Notice[], hasMore: false }));
    setItems((cur) => (reset ? r.items : [...(cur ?? []), ...r.items.filter((x) => !cur?.some((y) => y._id === x._id))]));
    setMore(r.hasMore); setPage(p);
  }, [tab]);
  useEffect(() => { setItems(null); load(1, true); }, [load]);
  useSocketEvent("notification", (n: Notice) => { if (n.sender) setItems((l) => (l && !l.some((x) => x._id === n._id) ? [n, ...l] : l)); });

  const groups = useMemo(() => groupUp(items ?? []), [items]);
  const fresh = groups.filter((g) => Date.now() - new Date(g.latest.createdAt).getTime() < DAY);
  const earlier = groups.filter((g) => !fresh.includes(g));

  // تعليم مقروء/غير مقروء (متفائل) ثم السيرفر
  const setRead = async (ids: string[], read: boolean) => {
    setItems((l) => l?.map((x) => (ids.includes(x._id) ? { ...x, read } : x)) ?? null);
    await api("/notification/state", "PATCH", { ids, read }).catch(() => load(1, true));
    refresh();
  };
  const remove = async (ids: string[]) => {
    const backup = items;
    setItems((l) => l?.filter((x) => !ids.includes(x._id)) ?? null);
    await api("/notification/delete", "POST", { ids }).catch(() => setItems(backup));
    refresh();
  };
  const bulk = async (scope: "read" | "all") => {
    await api(`/notification?scope=${scope}`, "DELETE").catch(() => undefined);
    await load(1, true); refresh();
  };
  const open = (g: Group) => {
    if (!g.read) setRead(g.ids, true);
    const n = g.latest;
    nav(n.type === "friend_request" ? "/friends" : n.type === "friend_accept" ? `/u/${n.sender._id}` : n.type === "group" ? "/messages" : n.type.startsWith("reel") && n.reel ? `/reels/${n.reel._id}` : n.type.startsWith("story") ? "/" : n.post ? `/post/${n.post._id}` : `/u/${n.sender._id}`);
  };

  const sentence = (g: Group) => {
    const n = g.latest;
    const others = new Set(g.items.map((x) => x.sender._id)).size - 1;
    const action = n.type === "reaction" ? (n.comment ? "reacted to your comment" : "reacted to your post") : NOTICE_TEXT[n.type] ?? "";
    const snip = snippet(n);
    return (
      <>
        <b><bdi>{n.sender.userName}</bdi></b>{" "}
        {others > 0 && <>{others === 1 ? t("and 1 other") : t("and {n} others", { n: others })}{" "}</>}
        {t(action)}
        {snip && <span className="muted">{": "}<bdi>“{snip}{full(n).length > 70 ? "…" : ""}”</bdi></span>}
      </>
    );
  };

  const row = (g: Group, i: number) => {
    const B = BADGE[g.latest.type] ?? { icon: Bell, color: "#1877f2" };
    return (
      <motion.div key={g.key} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ delay: Math.min(i, 6) * 0.03 }}
        className={`notice ${g.read ? "" : "unread"}`} role="link" tabIndex={0} onClick={() => open(g)} onKeyDown={(e) => e.key === "Enter" && open(g)}>
        <span className="notice-avatar">
          <Avatar user={g.latest.sender} size={52} link={false} />
          <i className="type-badge" style={{ background: B.color }}><B.icon size={12} fill={B.icon === Heart ? "#fff" : "none"} /></i>
        </span>
        <div className="grow">
          <p className="notice-text">{sentence(g)}</p>
          <small className={g.read ? "muted" : "when"}>{ago(g.latest.createdAt, lang)}</small>
        </div>
        {!g.read && <i className="unread-dot" aria-label={t("Unread")} />}
        <span className="notice-menu" onClick={(e) => e.stopPropagation()}>
          <Menu icon={<MoreHorizontal size={20} />} label={t("Notification options")}>
            {g.read ? <button onClick={() => setRead(g.ids, false)}><Bell size={15} />{t("Mark as unread")}</button> : <button onClick={() => setRead(g.ids, true)}><Check size={15} />{t("Mark as read")}</button>}
            <button className="danger" onClick={() => remove(g.ids)}><Trash2 size={15} />{t("Delete this notification")}</button>
          </Menu>
        </span>
      </motion.div>
    );
  };

  return (
    <>
      <div className="row between notif-head">
        <h1 className="page-title">{t("Notifications")}</h1>
        <Menu icon={<MoreHorizontal size={22} />} label={t("Notification options")}>
          <button onClick={async () => { await api("/notification/read", "PATCH"); setItems((l) => l?.map((x) => ({ ...x, read: true })) ?? null); refresh(); }}><CheckCheck size={15} />{t("Mark all read")}</button>
          <button className="danger" onClick={() => setConfirm("read")}><Trash2 size={15} />{t("Delete read notifications")}</button>
          <button className="danger" onClick={() => setConfirm("all")}><Trash2 size={15} />{t("Delete all notifications")}</button>
        </Menu>
      </div>
      <div className="pills" role="tablist">
        {(["all", "unread"] as const).map((k) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{k === "all" ? t("All") : t("Unread")}</button>)}
      </div>
      {!items && <Skeleton n={4} />}
      {items && !groups.length && <Empty title={tab === "unread" ? t("No unread notifications") : t("You're all caught up")}><Bell /><p className="muted">{t("Reactions, comments and friend requests will land here.")}</p></Empty>}
      <div className="card notice-list">
        <AnimatePresence initial={false}>
          {!!fresh.length && <h3 key="h-new" className="sec">{t("New")}</h3>}
          {fresh.map(row)}
          {!!earlier.length && <h3 key="h-old" className="sec">{t("Earlier")}</h3>}
          {earlier.map((g, i) => row(g, i + fresh.length))}
        </AnimatePresence>
        {more && <button className="btn ghost block more-btn" disabled={loadingMore} onClick={async () => { setLoadingMore(true); await load(page + 1, false); setLoadingMore(false); }}>{loadingMore ? t("Please wait…") : t("See previous notifications")}</button>}
      </div>
      <Confirm open={confirm !== null} title={confirm === "all" ? t("Delete all notifications?") : t("Delete read notifications?")} action={t("Delete")} onClose={() => setConfirm(null)} onConfirm={() => bulk(confirm!)} />
    </>
  );
}
