import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { api } from "../lib/api";
import { User } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { Avatar, Empty, Skeleton } from "../components/ui";
import { FriendButton } from "../components/FriendButton";
import { useI18n } from "../lib/i18n";

const TABS = ["requests", "friends", "discover"] as const;
type Req = { _id: string; sender: User; receiver: User };

export function Friends() {
  const { friends, me } = useAuth();
  const { requests, online } = useLive();
  const { t, n } = useI18n();
  const [tab, setTab] = useState<(typeof TABS)[number]>("requests");
  const [reqs, setReqs] = useState<{ incoming: Req[]; outgoing: Req[] } | null>(null);
  const [people, setPeople] = useState<User[] | null>(null);
  const reload = () => api("/request").then(setReqs).catch(() => undefined);
  useEffect(() => { reload(); }, [requests]);
  useEffect(() => { if (tab === "discover") api<User[]>("/user/suggestions").then(setPeople); }, [tab]);

  const row = (u: User, extra: React.ReactNode) => (
    <motion.div layout key={u._id} className="card user-row big" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -40 }}>
      <Avatar user={u} size={56} />
      <div className="grow"><Link to={`/u/${u._id}`} className="name">{u.userName}</Link>{!!u.mutual && <small className="muted block">{t("{n} mutual friends", { n: u.mutual })}</small>}{u.bio && <small className="muted block">{u.bio}</small>}</div>
      {extra}
    </motion.div>
  );

  return (
    <>
      <h1 className="page-title">{t("Friends")}</h1>
      <div className="seg" role="tablist">
        {TABS.map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {k === "requests" ? `${t("Requests")}${requests ? ` (${n(requests)})` : ""}` : k === "friends" ? t("All friends ({n})", { n: friends.length }) : t("Discover")}
            {tab === k && <motion.i layoutId="seg" />}
          </button>
        ))}
      </div>
      {tab === "requests" && (
        <>
          {!reqs && <Skeleton n={2} />}
          <AnimatePresence>{reqs?.incoming.filter((r) => r.sender).map((r) => row({ ...r.sender, relation: "received", requestId: r._id }, <FriendButton user={{ ...r.sender, relation: "received", requestId: r._id }} onChange={reload} />))}</AnimatePresence>
          {reqs && !reqs.incoming.length && <Empty title={t("No pending requests")}><p className="muted">{t("When someone adds you, it'll show up here.")}</p></Empty>}
          {!!reqs?.outgoing.filter((r) => r.receiver).length && <h3 className="sub">{t("Sent by you")}</h3>}
          <AnimatePresence>{reqs?.outgoing.filter((r) => r.receiver).map((r) => row(r.receiver, <FriendButton user={{ ...r.receiver, relation: "sent", requestId: r._id }} onChange={reload} />))}</AnimatePresence>
        </>
      )}
      {tab === "friends" && (
        <>
          {!friends.length && <Empty title={t("No friends yet")}><p className="muted">{t("Try the Discover tab to find people.")}</p></Empty>}
          {friends.map((u) => row({ ...u, relation: "friends" }, <div className="row"><span className={`pill ${online.has(u._id) ? "on" : ""}`}>{online.has(u._id) ? t("Online") : t("Offline")}</span><Link className="btn sm ghost" to={`/messages/u/${u._id}`}><MessageCircle size={16} />{t("Message")}</Link></div>))}
        </>
      )}
      {tab === "discover" && (
        <>
          {!people && <Skeleton n={3} />}
          {people?.length === 0 && <Empty title={t("You've met everyone")} />}
          {people?.filter((u) => u._id !== me?._id).map((u) => row(u, <FriendButton user={u} />))}
        </>
      )}
    </>
  );
}
