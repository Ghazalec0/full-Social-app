import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Ban, Camera, MessageCircle, MoreHorizontal, Star } from "lucide-react";
import { api, form, media } from "../lib/api";
import { User } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { Avatar, Confirm, Empty, Menu, Skeleton } from "../components/ui";
import { FriendButton } from "../components/FriendButton";
import { Composer } from "../components/Composer";
import { PostList } from "./Feed";
import { ReelsGrid } from "../components/ReelsCarousel";
import { useI18n } from "../lib/i18n";

interface Data { user: User; friends: User[]; friendsCount: number; mutualCount: number; postsCount: number }
const RELATIONS = ["", "son", "sister", "brother", "father"];

export function Profile() {
  const { id = "" } = useParams();
  const { me, reload } = useAuth();
  const { run } = useLive();
  const { t, tErr } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<"posts" | "reels" | "friends">("posts");
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const avatar = useRef<HTMLInputElement>(null);
  const cover = useRef<HTMLInputElement>(null);
  const isMe = id === me?._id;
  const nav = useNavigate();
  const [blocking, setBlocking] = useState(false);

  const load = () => api<Data>(`/user/${id}`).then(setData).catch((e) => setError(e.status === 404 ? "This profile doesn't exist." : e.message));
  useEffect(() => { setData(null); setError(""); setTab("posts"); load(); }, [id]);

  const upload = async (path: string, field: string, file?: File) => {
    if (!file) return;
    if (await run(() => api(path, "POST", form({ [field]: file })), t("Photo updated"))) { await reload(); load(); }
  };
  if (error) return <Empty title={tErr(error)} />;
  if (!data) return <Skeleton n={2} />;
  const u = data.user;

  return (
    <>
      <section className="card profile">
        <div className="cover">
          {u.coverPicture && <img src={media(u.coverPicture)} alt="" />}
          {isMe && <button className="btn sm glass" onClick={() => cover.current?.click()}><Camera size={15} />{t("Change cover")}</button>}
          <input ref={cover} hidden type="file" accept="image/*" onChange={(e) => upload("/user/cover", "cover", e.target.files?.[0])} />
        </div>
        <div className="identity">
          <div className="big-avatar">
            <Avatar user={u} size={132} link={false} />
            {isMe && <button className="icon cam" aria-label={t("Change profile photo")} onClick={() => avatar.current?.click()}><Camera size={16} /></button>}
            <input ref={avatar} hidden type="file" accept="image/*" onChange={(e) => upload("/user/profile-pic", "profile-pic", e.target.files?.[0])} />
          </div>
          <div className="grow">
            <h1>{u.userName}</h1>
            {u.bio && <p>{u.bio}</p>}
            <small className="muted">{t("{n} friends", { n: data.friendsCount })}{!isMe && data.mutualCount > 0 && ` · ${t("{n} mutual", { n: data.mutualCount })}`} · {t("{n} posts", { n: data.postsCount })}</small>
          </div>
          <div className="row wrap">
            {isMe ? <Link className="btn ghost" to="/settings">{t("Edit profile")}</Link> : (
              <>
                <FriendButton user={u} onChange={load} />
                <Link className="btn ghost sm" to={`/messages/u/${u._id}`}><MessageCircle size={16} />{t("Message")}</Link>
                <Menu icon={<MoreHorizontal size={20} />} label={t("More options")}><button className="danger" onClick={() => setBlocking(true)}><Ban size={15} />{t("Block {name}", { name: u.userName })}</button></Menu>
              </>
            )}
          </div>
        </div>
        {u.relation === "friends" && (
          <div className="friend-tools">
            <button className={`btn sm ghost ${u.closeFriend ? "on" : ""}`} aria-pressed={u.closeFriend} onClick={() => run(() => api(`/request/friend/${u._id}`, "PATCH", { closeFriend: !u.closeFriend })).then(load)}>
              <Star size={15} fill={u.closeFriend ? "currentColor" : "none"} />{t("Close friend")}
            </button>
            <label>{t("Relationship")}
              <select value={u.relationship ?? ""} onChange={(e) => run(() => api(`/request/friend/${u._id}`, "PATCH", { relationship: e.target.value || null }), t("Saved")).then(load)}>
                {RELATIONS.map((r) => <option key={r} value={r}>{r ? t(r[0]!.toUpperCase() + r.slice(1)) : "—"}</option>)}
              </select>
            </label>
          </div>
        )}
        <div className="seg flat">
          {(["posts", "reels", "friends"] as const).map((k) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{k === "posts" ? t("Posts") : k === "reels" ? t("Reels") : t("Friends")}{tab === k && <motion.i layoutId="pseg" />}</button>)}
        </div>
      </section>
      {tab === "reels" ? (
        <ReelsGrid userId={id} own={isMe} />
      ) : tab === "posts" ? (
        <PostList key={`${id}-${version}`} query={`userId=${id}`} compose={false}
          empty={<Empty title={isMe ? t("You haven't posted yet") : t("No posts to show")}><p className="muted">{isMe ? t("Share your first moment.") : u.relation !== "friends" ? t("Friends-only posts are hidden until you're friends.") : ""}</p></Empty>} />
      ) : (
        <div className="grid-people">
          {data.friends.map((f) => <Link key={f._id} to={`/u/${f._id}`} className="card person"><Avatar user={f} size={72} link={false} /><b>{f.userName}</b></Link>)}
          {!data.friends.length && <Empty title={t("No friends to show")} />}
        </div>
      )}
      <Confirm open={blocking} title={t("Block {name}?", { name: u.userName })} action={t("Block")} onClose={() => setBlocking(false)}
        onConfirm={() => run(() => api(`/user/block/${u._id}`, "POST"), t("{name} is blocked", { name: u.userName })).then((ok) => { if (ok) { reload(); nav("/"); } })} />
      {isMe && tab === "posts" && <ProfileComposer onPost={() => setVersion((v) => v + 1)} />}
    </>
  );
}

function ProfileComposer({ onPost }: { onPost: () => void }) {
  const { t } = useI18n();
  return <div className="floating-composer"><details><summary className="btn">{t("New post")}</summary><Composer onPost={onPost} /></details></div>;
}
