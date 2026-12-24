import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Image as ImageIcon, Pencil, Send, Trash2 } from "lucide-react";
import { api, form, media } from "../lib/api";
import { ago, REACTIONS } from "../lib/format";
import { Comment, User } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { Avatar } from "./ui";
import { useI18n } from "../lib/i18n";

function Field({ postId, parentId, placeholder, onDone, autoFocus }: { postId: string; parentId?: string; placeholder: string; onDone: (c: Comment) => void; autoFocus?: boolean }) {
  const { me, friends } = useAuth();
  const { t } = useI18n();
  const { run } = useLive();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File>();
  const [mentions, setMentions] = useState<User[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const query = text.match(/@(\S*)$/)?.[1];
  const matches = query !== undefined ? friends.filter((f) => f.userName.toLowerCase().startsWith(query.toLowerCase())).slice(0, 4) : [];

  const send = async () => {
    if (!text.trim() && !file) return;
    const body = form({ content: text.trim() || undefined, attachment: file });
    mentions.filter((m) => text.includes(`@${m.userName}`)).forEach((m) => body.append("mentions", m._id));
    const ok = await run(async () => onDone(await api(`/comment/${postId}${parentId ? `/${parentId}` : ""}`, "POST", body)));
    if (ok) { setText(""); setFile(undefined); setMentions([]); }
  };

  return (
    <div className="comment-field">
      <Avatar user={me!} size={32} link={false} />
      <div className="grow rel">
        <div className="input-pill">
          <input autoFocus={autoFocus} dir="auto" value={text} placeholder={placeholder} maxLength={1000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
          <button className="icon" aria-label={t("Attach photo")} onClick={() => fileRef.current?.click()}><ImageIcon size={18} /></button>
          <input ref={fileRef} hidden type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0])} />
          <button className="icon accent" aria-label={t("Send comment")} disabled={!text.trim() && !file} onClick={send}><Send size={18} /></button>
        </div>
        {file && <small className="muted">📎 {file.name}</small>}
        {!!matches.length && (
          <div className="mention-list card">
            {matches.map((m) => (
              <button key={m._id} onClick={() => { setText(text.replace(/@\S*$/, `@${m.userName} `)); setMentions([...mentions, m]); }}>
                <Avatar user={m} size={24} link={false} />{m.userName}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Item({ c, postId, postOwner, depth, onRemove }: { c: Comment; postId: string; postOwner: string; depth: number; onRemove: (id: string) => void }) {
  const { me } = useAuth();
  const { run } = useLive();
  const { t, lang, n } = useI18n();
  const [item, setItem] = useState(c);
  const [replies, setReplies] = useState<Comment[] | null>(null);
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [count, setCount] = useState(c.repliesCount);

  const loadReplies = async () => setReplies(await api(`/comment/${postId}/${item._id}`));
  const react = (reaction: number) => {
    const same = item.myReaction === reaction;
    setItem({ ...item, myReaction: same ? null : reaction, reactionsCount: item.reactionsCount + (same ? -1 : item.myReaction === null ? 1 : 0) });
    run(() => api(`/comment/${item._id}/reaction`, "POST", { reaction }));
  };
  const save = async () => {
    if (await run(() => api(`/comment/${item._id}`, "PATCH", { content: editing }))) { setItem({ ...item, content: editing! }); setEditing(null); }
  };
  const remove = async () => { if (await run(() => api(`/comment/${item._id}`, "DELETE"), t("Comment deleted"))) onRemove(item._id); };

  return (
    <motion.div layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="comment">
      <Avatar user={item.userId} size={depth ? 28 : 34} />
      <div className="grow">
        <div className="bubble">
          <b>{item.userId.userName}</b>
          {editing !== null ? (
            <div className="row"><input dir="auto" value={editing} onChange={(e) => setEditing(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} autoFocus /><button className="btn sm" onClick={save}>{t("Save")}</button></div>
          ) : (
            item.content && <p>{item.content}</p>
          )}
          {item.attachment && <img className="comment-img" src={media(item.attachment)} alt="" />}
        </div>
        <div className="meta">
          <button className={item.myReaction !== null ? "on" : ""} onClick={() => react(item.myReaction === null ? 1 : item.myReaction)}>
            {item.myReaction !== null ? REACTIONS[item.myReaction]?.emoji ?? "👍" : t("Like")}
          </button>
          <button onClick={() => setReplying(!replying)}>{t("Reply")}</button>
          {item.reactionsCount > 0 && <span>❤️ {n(item.reactionsCount)}</span>}
          <span>{ago(item.createdAt, lang)}</span>
          {item.userId._id === me?._id && <button aria-label={t("Edit comment")} onClick={() => setEditing(item.content ?? "")}><Pencil size={12} /></button>}
          {(item.userId._id === me?._id || postOwner === me?._id) && <button aria-label={t("Delete comment")} onClick={remove}><Trash2 size={12} /></button>}
        </div>
        {count > 0 && replies === null && <button className="more" onClick={loadReplies}>{count > 1 ? t("View {n} replies", { n: count }) : t("View {n} reply", { n: count })}</button>}
        <AnimatePresence>
          {replies?.filter((r) => r?.userId).map((r) => <Item key={r._id} c={r} postId={postId} postOwner={postOwner} depth={depth + 1} onRemove={(id) => { setReplies(replies.filter((x) => x._id !== id)); setCount(count - 1); }} />)}
        </AnimatePresence>
        {replying && (
          <Field postId={postId} parentId={item._id} placeholder={t("Reply to {name}…", { name: item.userId.userName })} autoFocus
            onDone={(r) => { setReplies([...(replies ?? []), r]); setCount(count + 1); setReplying(false); }} />
        )}
      </div>
    </motion.div>
  );
}

export function Comments({ postId, postOwner, onCount }: { postId: string; postOwner: string; onCount: (delta: number) => void }) {
  const { t } = useI18n();
  const [list, setList] = useState<Comment[] | null>(null);
  useEffect(() => { api<Comment[]>(`/comment/${postId}`).then(setList).catch(() => setList([])); }, [postId]);
  return (
    <div className="comments">
      <Field postId={postId} placeholder={t("Write a comment…")} onDone={(c) => { setList([...(list ?? []), c]); onCount(1); }} />
      {list === null && <div className="skeleton line" />}
      <AnimatePresence>
        {list?.filter((c) => c?.userId).map((c) => <Item key={c._id} c={c} postId={postId} postOwner={postOwner} depth={0} onRemove={(id) => { setList(list.filter((x) => x._id !== id)); onCount(-1 - (c.repliesCount || 0)); }} />)}
      </AnimatePresence>
    </div>
  );
}
