import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, Lock, Plus, Send, Star, Trash2, Users, X } from "lucide-react";
import { api, form, media } from "../lib/api";
import { ago, REACTIONS, remaining } from "../lib/format";
import { User } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { Avatar, Modal } from "./ui";
import { useI18n } from "../lib/i18n";

type Audience = "friends" | "close" | "custom";
interface StoryItem {
  _id: string; image?: string; text?: string; background: number; seen: boolean; createdAt: string; expiresAt: string;
  myReaction: number | null; views?: number; reactionsCount?: number; audience?: Audience;
}
interface Group { user: User; stories: StoryItem[]; allSeen: boolean }
export const BACKGROUNDS = ["linear-gradient(135deg,#1877f2,#0a4fc4)", "linear-gradient(135deg,#31a24c,#1b6b30)", "linear-gradient(135deg,#f02849,#a30f28)", "linear-gradient(135deg,#65676b,#2e3033)", "linear-gradient(135deg,#f7b928,#e08a00)", "linear-gradient(135deg,#7f5af0,#4b2fb8)"];
const AUDIENCES: { id: Audience; icon: typeof Users; title: string; desc: string }[] = [
  { id: "friends", icon: Users, title: "Friends", desc: "All your friends can see it" },
  { id: "close", icon: Star, title: "Close friends", desc: "Only people on your close friends list" },
  { id: "custom", icon: Lock, title: "Specific friends", desc: "Only the friends you choose" },
];

function Viewers({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useI18n();
  const [list, setList] = useState<{ user: User; reaction: number | null }[] | null>(null);
  useEffect(() => { api(`/story/${id}/viewers`).then(setList).catch(() => setList([])); }, [id]);
  return (
    <Modal open title={t("Seen by")} onClose={onClose}>
      {list === null && <div className="skeleton line" />}
      {list?.length === 0 && <p className="muted">{t("No one has seen this story yet.")}</p>}
      {list?.map((v) => (
        <div key={v.user._id} className="user-row"><Avatar user={v.user} size={38} link={false} /><span className="grow">{v.user.userName}</span>{v.reaction !== null && <span aria-label={t(REACTIONS[v.reaction]?.label ?? "Like")}>{REACTIONS[v.reaction]?.emoji}</span>}</div>
      ))}
    </Modal>
  );
}

function Viewer({ groups, start, onClose, onChange }: { groups: Group[]; start: number; onClose: () => void; onChange: () => void }) {
  const { me } = useAuth();
  const { run, socket, toast } = useLive();
  const { t, lang, n } = useI18n();
  const [g, setG] = useState(start);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reply, setReply] = useState("");
  const [viewers, setViewers] = useState(false);
  const [mine, setMine] = useState<Record<string, number | null>>({});
  const [bursts, setBursts] = useState<{ id: number; emoji: string }[]>([]);
  const group = groups[g]!;
  const story = group.stories[i]!;
  const owner = group.user._id === me?._id;
  const reaction = story._id in mine ? mine[story._id] : story.myReaction;
  const stop = paused || viewers;

  const next = () => (i < group.stories.length - 1 ? setI(i + 1) : g < groups.length - 1 ? (setG(g + 1), setI(0)) : onClose());
  const prev = () => (i > 0 ? setI(i - 1) : g > 0 ? (setG(g - 1), setI(0)) : undefined);
  // ستوري عدّى عليها 24 ساعة وهي مفتوحة: نعدّي عليها
  useEffect(() => { if (new Date(story.expiresAt) <= new Date()) next(); }, [g, i]);
  useEffect(() => { if (!owner && !story.seen) api(`/story/${story._id}/view`, "POST").catch(() => undefined); }, [story._id]);
  useEffect(() => {
    if (stop) return;
    const timer = setTimeout(next, 5500);
    return () => clearTimeout(timer);
  }, [g, i, stop]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => (e.key === "Escape" ? onClose() : e.key === "ArrowRight" ? (lang === "ar" ? prev() : next()) : e.key === "ArrowLeft" ? (lang === "ar" ? next() : prev()) : null);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const react = async (r: number) => {
    const emoji = REACTIONS[r]!.emoji;
    setBursts((b) => [...b, { id: Date.now() + Math.random(), emoji }]);
    setTimeout(() => setBursts((b) => b.slice(1)), 1100);
    const before = reaction;
    setMine((m) => ({ ...m, [story._id]: before === r ? null : r })); // optimistic
    const ok = await run(async () => { const res = await api<{ myReaction: number | null }>(`/story/${story._id}/reaction`, "POST", { reaction: r }); setMine((m) => ({ ...m, [story._id]: res.myReaction })); });
    if (!ok) setMine((m) => ({ ...m, [story._id]: before }));
  };
  const AudIcon = AUDIENCES.find((a) => a.id === story.audience)?.icon;

  return (
    <motion.div className="story-viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="story-card" style={{ background: story.image ? "#000" : BACKGROUNDS[story.background] }} onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        {story.image && <img src={media(story.image)} alt="" />}
        {story.text && <p className={story.image ? "cap" : "big"}>{story.text}</p>}
        <div className="bars">
          {group.stories.map((s, k) => (
            <span key={s._id}><motion.i key={`${g}-${i}-${stop}`} initial={{ width: k < i ? "100%" : "0%" }} animate={{ width: k <= i ? "100%" : "0%" }} transition={{ duration: k === i && !stop ? 5.5 : 0, ease: "linear" }} /></span>
          ))}
        </div>
        <header>
          <Avatar user={group.user} size={36} link={false} />
          <div className="grow"><b>{group.user.userName}</b><small>{ago(story.createdAt, lang)} · {t("Expires in {time}", { time: remaining(story.expiresAt, lang) })}{owner && AudIcon && <> · <AudIcon size={11} aria-label={t(AUDIENCES.find((a) => a.id === story.audience)!.title)} /></>}</small></div>
          {owner && <button className="icon" aria-label={t("Delete story")} onClick={async () => { if (await run(() => api(`/story/${story._id}`, "DELETE"), t("Story deleted"))) { onChange(); onClose(); } }}><Trash2 size={18} /></button>}
          <button className="icon" aria-label={t("Close")} onClick={onClose}><X size={22} /></button>
        </header>
        <button className="tap left" aria-label={t("Previous")} onClick={prev} /><button className="tap right" aria-label={t("Next")} onClick={next} />
        <div className="bursts" aria-hidden="true">
          <AnimatePresence>{bursts.map((b) => <motion.span key={b.id} initial={{ y: 0, opacity: 1, scale: 0.6 }} animate={{ y: -220, opacity: 0, scale: 1.8 }} exit={{ opacity: 0 }} transition={{ duration: 1 }}>{b.emoji}</motion.span>)}</AnimatePresence>
        </div>
        <footer onPointerDown={(e) => e.stopPropagation()}>
          {owner ? (
            <button className="views" onClick={() => setViewers(true)}><Eye size={16} />{t("{n} views", { n: story.views ?? 0 })}{!!story.reactionsCount && <span> · ❤️ {n(story.reactionsCount)}</span>}</button>
          ) : (
            <>
              <div className="story-reacts" role="group" aria-label={t("React to story")}>
                {REACTIONS.map((r, k) => (
                  <motion.button key={r.label} whileTap={{ scale: 1.5 }} whileHover={{ scale: 1.25, y: -4 }} className={reaction === k ? "on" : ""} aria-pressed={reaction === k} aria-label={t(r.label)} onClick={() => react(k)}>{r.emoji}</motion.button>
                ))}
              </div>
              <div className="input-pill">
                <input placeholder={t("Reply to {name}…", { name: group.user.userName })} value={reply} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && reply.trim() && (socket?.emit("sendMessage", { sendTo: group.user._id, content: t("↩ Story: {text}", { text: reply }) }), setReply(""), toast(t("Reply sent")))} />
                <button className="icon accent" aria-label={t("Send reply")} disabled={!reply.trim()} onClick={() => { socket?.emit("sendMessage", { sendTo: group.user._id, content: t("↩ Story: {text}", { text: reply }) }); setReply(""); toast(t("Reply sent")); }}><Send size={18} /></button>
              </div>
            </>
          )}
        </footer>
      </div>
      {viewers && <Viewers id={story._id} onClose={() => setViewers(false)} />}
    </motion.div>
  );
}

export function Stories() {
  const { me, friends } = useAuth();
  const { run } = useLive();
  const { t } = useI18n();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [create, setCreate] = useState(false);
  const [text, setText] = useState("");
  const [bg, setBg] = useState(0);
  const [file, setFile] = useState<File>();
  const [audience, setAudience] = useState<Audience>("friends");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const load = () => api<Group[]>("/story").then((g) => setGroups(g.filter((x) => x?.user))).catch(() => setGroups([]));
  useEffect(() => { load(); }, []);
  const ready = !!text.trim() || !!file;
  const valid = ready && (audience !== "custom" || picked.length > 0);

  const submit = async () => {
    setBusy(true);
    const data = form({ text: text.trim() || undefined, background: String(bg), audience, image: file });
    if (audience === "custom") picked.forEach((id) => data.append("allowed", id));
    const ok = await run(() => api("/story", "POST", data), t("Story shared for 24 hours"));
    setBusy(false);
    if (ok) { setCreate(false); setText(""); setFile(undefined); setAudience("friends"); setPicked([]); load(); }
  };

  return (
    <>
      <div className="stories">
        <button className="story add" onClick={() => setCreate(true)}>
          <Avatar user={me!} size={64} link={false} /><span className="plus"><Plus size={14} /></span><small>{t("Your story")}</small>
        </button>
        {groups === null && [1, 2, 3].map((k) => <span key={k} className="story skeleton-story" />)}
        {groups?.map((g, i) => (
          <motion.button key={g.user._id} className={`story ${g.allSeen ? "seen" : ""}`} onClick={() => setOpen(i)} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.05 }}>
            <span className="ring"><Avatar user={g.user} size={60} link={false} /></span>
            <small>{g.user._id === me?._id ? t("Yours") : g.user.userName}</small>
          </motion.button>
        ))}
      </div>
      {createPortal(<AnimatePresence>{open !== null && groups && <Viewer groups={groups} start={open} onClose={() => { setOpen(null); load(); }} onChange={load} />}</AnimatePresence>, document.body)}
      <Modal open={create} title={t("Create story")} onClose={() => setCreate(false)}>
        <div className="story-preview" style={{ background: file ? "#000" : BACKGROUNDS[bg] }}>
          {file && <img src={URL.createObjectURL(file)} alt="" />}
          <textarea maxLength={200} placeholder={t("Type something…")} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="row wrap">
          {BACKGROUNDS.map((b, i) => <button key={b} className={`swatch ${i === bg ? "on" : ""}`} style={{ background: b }} aria-label={t("Background {n}", { n: i + 1 })} onClick={() => { setBg(i); setFile(undefined); }} />)}
          <button className="btn ghost sm" onClick={() => ref.current?.click()}>{t("Photo")}</button>
          <input ref={ref} hidden type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0])} />
        </div>
        <h4>{t("Who can see your story")}</h4>
        <div className="audience" role="radiogroup">
          {AUDIENCES.map((a) => (
            <label key={a.id} className={`aud ${audience === a.id ? "on" : ""}`}>
              <input type="radio" name="aud" checked={audience === a.id} onChange={() => setAudience(a.id)} />
              <a.icon size={20} /><span><b>{t(a.title)}</b><small className="muted block">{t(a.desc)}</small></span>
            </label>
          ))}
        </div>
        {audience === "custom" && (
          <div className="pick-list">
            {!friends.length && <p className="muted">{t("Add some friends first.")}</p>}
            {friends.map((f) => (
              <label key={f._id} className="user-row"><input type="checkbox" checked={picked.includes(f._id)} onChange={() => setPicked((p) => (p.includes(f._id) ? p.filter((x) => x !== f._id) : [...p, f._id]))} /><Avatar user={f} size={32} link={false} /><span>{f.userName}</span></label>
            ))}
          </div>
        )}
        <small className="muted">{t("Disappears after 24 hours")}</small>
        <div className="row end"><button className="btn" disabled={!valid || busy} onClick={submit}>{busy ? t("Posting…") : t("Share story")}</button></div>
      </Modal>
    </>
  );
}
