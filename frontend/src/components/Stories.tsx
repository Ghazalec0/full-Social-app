import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, Plus, Send, Trash2, X } from "lucide-react";
import { api, form, media } from "../lib/api";
import { ago } from "../lib/format";
import { User } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { Avatar, Modal } from "./ui";
import { useI18n } from "../lib/i18n";

interface Story { _id: string; image?: string; text?: string; background: number; seen: boolean; views?: number; createdAt: string }
interface Group { user: User; stories: Story[]; allSeen: boolean }
export const BACKGROUNDS = ["linear-gradient(135deg,#1877f2,#0a4fc4)", "linear-gradient(135deg,#31a24c,#1b6b30)", "linear-gradient(135deg,#f02849,#a30f28)", "linear-gradient(135deg,#65676b,#2e3033)", "linear-gradient(135deg,#f7b928,#e08a00)", "linear-gradient(135deg,#7f5af0,#4b2fb8)"];

function Viewer({ groups, start, onClose, onChange }: { groups: Group[]; start: number; onClose: () => void; onChange: () => void }) {
  const { me } = useAuth();
  const { run, socket, toast } = useLive();
  const { t, lang } = useI18n();
  const [g, setG] = useState(start);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reply, setReply] = useState("");
  const group = groups[g]!;
  const story = group.stories[i]!;
  const mine = group.user._id === me?._id;

  const next = () => (i < group.stories.length - 1 ? setI(i + 1) : g < groups.length - 1 ? (setG(g + 1), setI(0)) : onClose());
  const prev = () => (i > 0 ? setI(i - 1) : g > 0 ? (setG(g - 1), setI(0)) : undefined);
  useEffect(() => { if (!mine && !story.seen) api(`/story/${story._id}/view`, "POST").catch(() => undefined); }, [story._id]);
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(next, 5500);
    return () => clearTimeout(t);
  }, [g, i, paused]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => (e.key === "Escape" ? onClose() : e.key === "ArrowRight" ? next() : e.key === "ArrowLeft" ? prev() : null);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  return (
    <motion.div className="story-viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="story-card" style={{ background: story.image ? "#000" : BACKGROUNDS[story.background] }} onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)}>
        {story.image && <img src={media(story.image)} alt="" />}
        {story.text && <p dir="auto" className={story.image ? "cap" : "big"}>{story.text}</p>}
        <div className="bars">
          {group.stories.map((s, k) => (
            <span key={s._id}><motion.i key={`${g}-${i}`} initial={{ width: k < i ? "100%" : "0%" }} animate={{ width: k <= i ? "100%" : "0%" }} transition={{ duration: k === i ? 5.5 : 0, ease: "linear" }} style={{ animationPlayState: paused ? "paused" : "running" }} /></span>
          ))}
        </div>
        <header>
          <Avatar user={group.user} size={36} link={false} />
          <div className="grow"><b>{group.user.userName}</b><small>{ago(story.createdAt, lang)}</small></div>
          {mine && <button className="icon" aria-label={t("Delete story")} onClick={async () => { if (await run(() => api(`/story/${story._id}`, "DELETE"), t("Story deleted"))) { onChange(); onClose(); } }}><Trash2 size={18} /></button>}
          <button className="icon" aria-label={t("Close")} onClick={onClose}><X size={22} /></button>
        </header>
        <button className="tap left" aria-label={t("Previous")} onClick={prev} /><button className="tap right" aria-label={t("Next")} onClick={next} />
        <footer onPointerDown={(e) => e.stopPropagation()}>
          {mine ? <span className="views"><Eye size={16} />{t("{n} views", { n: story.views ?? 0 })}</span> : (
            <div className="input-pill">
              <input dir="auto" placeholder={t("Reply to {name}…", { name: group.user.userName })} value={reply} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onChange={(e) => setReply(e.target.value)} />
              <button className="icon accent" aria-label={t("Send reply")} disabled={!reply.trim()} onClick={async () => {
                socket?.emit("sendMessage", { sendTo: group.user._id, content: `↩ Story: ${reply}` });
                setReply("");
                toast(t("Reply sent"));
              }}><Send size={18} /></button>
            </div>
          )}
        </footer>
      </div>
    </motion.div>
  );
}

export function Stories() {
  const { t } = useI18n();
  const { me } = useAuth();
  const { run } = useLive();
  const [groups, setGroups] = useState<Group[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [create, setCreate] = useState(false);
  const [text, setText] = useState("");
  const [bg, setBg] = useState(0);
  const [file, setFile] = useState<File>();
  const ref = useRef<HTMLInputElement>(null);
  const load = () => api<Group[]>("/story").then(setGroups).catch(() => undefined);
  useEffect(() => { load(); }, []);
  const mineIdx = groups.findIndex((g) => g.user._id === me?._id);

  return (
    <>
      <div className="stories">
        <button className="story add" onClick={() => setCreate(true)}>
          <Avatar user={me!} size={64} link={false} /><span className="plus"><Plus size={14} /></span><small>{t("Your story")}</small>
        </button>
        {groups.map((g, i) => (
          <motion.button key={g.user._id} className={`story ${g.allSeen ? "seen" : ""}`} onClick={() => setOpen(i)} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.05 }}>
            <span className="ring"><Avatar user={g.user} size={60} link={false} /></span>
            <small>{g.user._id === me?._id ? t("Yours") : g.user.userName}</small>
          </motion.button>
        ))}
      </div>
      <AnimatePresence>{open !== null && <Viewer groups={groups} start={open} onClose={() => { setOpen(null); load(); }} onChange={load} />}</AnimatePresence>
      <Modal open={create} title={t("Create story")} onClose={() => setCreate(false)}>
        <div className="story-preview" style={{ background: file ? "#000" : BACKGROUNDS[bg] }}>
          {file && <img src={URL.createObjectURL(file)} alt="" />}
          <textarea dir="auto" maxLength={200} placeholder={t("Type something…")} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="row">
          {BACKGROUNDS.map((b, i) => <button key={b} className={`swatch ${i === bg ? "on" : ""}`} style={{ background: b }} aria-label={t("Background {n}", { n: i + 1 })} onClick={() => { setBg(i); setFile(undefined); }} />)}
          <button className="btn ghost sm" onClick={() => ref.current?.click()}>{t("Photo")}</button>
          <input ref={ref} hidden type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0])} />
        </div>
        <div className="row end"><button className="btn" disabled={!text.trim() && !file} onClick={async () => {
          if (await run(() => api("/story", "POST", form({ text: text.trim() || undefined, background: String(bg), image: file })), t("Story shared for 24 hours"))) { setCreate(false); setText(""); setFile(undefined); load(); if (mineIdx < 0) setTimeout(load, 200); }
        }}>{t("Share story")}</button></div>
      </Modal>
    </>
  );
}
