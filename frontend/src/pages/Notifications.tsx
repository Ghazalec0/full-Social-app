import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Bell, CheckCheck } from "lucide-react";
import { api } from "../lib/api";
import { ago } from "../lib/format";
import { Notice } from "../lib/types";
import { NOTICE_TEXT, useLive, useSocketEvent } from "../context/LiveContext";
import { Avatar, Empty, Skeleton } from "../components/ui";
import { useI18n } from "../lib/i18n";

export function Notifications() {
  const { refresh } = useLive();
  const { t, lang } = useI18n();
  const [items, setItems] = useState<Notice[] | null>(null);
  const load = () => api<{ items: Notice[] }>("/notification").then((r) => setItems(r.items));
  useEffect(() => { load(); }, []);
  useSocketEvent("notification", (n: Notice) => setItems((l) => [n, ...(l ?? [])]));
  const to = (n: Notice) => (n.type.startsWith("friend") ? (n.type === "friend_request" ? "/friends" : `/u/${n.sender._id}`) : n.type === "group" ? "/messages" : n.post ? `/post/${n.post}` : `/u/${n.sender._id}`);
  return (
    <>
      <div className="row between">
        <h1 className="page-title">{t("Notifications")}</h1>
        <button className="btn ghost sm" onClick={async () => { await api("/notification/read", "PATCH"); setItems(items?.map((n) => ({ ...n, read: true })) ?? null); refresh(); }}><CheckCheck size={16} />{t("Mark all read")}</button>
      </div>
      {!items && <Skeleton n={4} />}
      {items?.length === 0 && <Empty title={t("You're all caught up")}><Bell /><p className="muted">{t("Reactions, comments and friend requests will land here.")}</p></Empty>}
      {items?.map((n, i) => (
        <motion.div key={n._id} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
          <Link to={to(n)} className={`card notice ${n.read ? "" : "unread"}`} onClick={() => { if (!n.read) { api(`/notification/${n._id}/read`, "PATCH").then(refresh); setItems(items.map((x) => (x._id === n._id ? { ...x, read: true } : x))); } }}>
            <Avatar user={n.sender} size={46} link={false} />
            <div className="grow"><b>{n.sender.userName}</b> {t(NOTICE_TEXT[n.type] ?? "")}<small className="muted block">{ago(n.createdAt, lang)}</small></div>
            {!n.read && <i className="unread-dot" />}
          </Link>
        </motion.div>
      ))}
    </>
  );
}
