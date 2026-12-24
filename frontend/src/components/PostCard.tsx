import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bookmark, Globe, Lock, MessageCircle, MoreHorizontal, Pencil, Repeat2, Trash2 } from "lucide-react";
import { api, media } from "../lib/api";
import { ago, REACTIONS } from "../lib/format";
import { Post } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { Avatar, Confirm, Menu, Modal } from "./ui";
import { useI18n } from "../lib/i18n";
import { User } from "../lib/types";
import { Comments } from "./Comments";

function Gallery({ files, onOpen }: { files: string[]; onOpen: (i: number) => void }) {
  const { t, n } = useI18n();
  return (
    <div className={`gallery g${Math.min(files.length, 4)}`}>
      {files.slice(0, 4).map((f, i) => (
        <button key={f} onClick={() => onOpen(i)} aria-label={t("Open photo")}>
          <img src={media(f)} alt="" loading="lazy" />
          {i === 3 && files.length > 4 && <span className="more-count">+{n(files.length - 4)}</span>}
        </button>
      ))}
    </div>
  );
}

function Body({ post, light }: { post: Post; light?: boolean }) {
  const { t, lang } = useI18n();
  const [view, setView] = useState<number | null>(null);
  return (
    <div className="post-body">
      <div className="post-head">
        <Avatar user={post.userId} size={light ? 34 : 44} />
        <div className="grow">
          <Link to={`/u/${post.userId._id}`} className="name">{post.userId.userName}</Link>
          <small className="muted">
            <Link to={`/post/${post._id}`}>{ago(post.createdAt, lang)}</Link> · {post.privacy === "friends" ? <Lock size={11} aria-label={t("Friends only")} /> : <Globe size={11} aria-label={t("Public")} />}
          </small>
        </div>
      </div>
      {post.content && <p className="post-text">{post.content}</p>}
      {!!post.attachments?.length && <Gallery files={post.attachments.filter(Boolean)} onOpen={setView} />}
      {createPortal(<AnimatePresence>
        {view !== null && (
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setView(null)}>
            <motion.img src={media(post.attachments![view])} alt="" initial={{ scale: 0.85 }} animate={{ scale: 1 }} />
            {post.attachments!.length > 1 && (
              <div className="dots">{post.attachments!.map((_, i) => <i key={i} className={i === view ? "on" : ""} onClick={(e) => { e.stopPropagation(); setView(i); }} />)}</div>
            )}
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </div>
  );
}

export function PostCard({ post: initial, onDelete, onShared, open }: { post: Post; onDelete?: (id: string) => void; onShared?: (p: Post) => void; open?: boolean }) {
  const { me } = useAuth();
  const { run } = useLive();
  const { t, n } = useI18n();
  const [post, setPost] = useState(initial);
  const [comments, setComments] = useState(!!open);
  const [picker, setPicker] = useState(false);
  const [modal, setModal] = useState<"share" | "edit" | "delete" | "reactions" | null>(null);
  const [reactors, setReactors] = useState<{ user: User; reaction: number }[] | null>(null);
  const [text, setText] = useState("");
  const [burst, setBurst] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const mine = post.userId._id === me?._id;

  const react = (reaction: number) => {
    setPicker(false);
    const same = post.myReaction === reaction;
    setPost((p) => ({ ...p, myReaction: same ? null : reaction, reactionsCount: p.reactionsCount + (same ? -1 : p.myReaction === null ? 1 : 0) }));
    if (!same) setBurst((b) => b + 1);
    run(() => api(`/post/${post._id}/reaction`, "POST", { reaction }));
  };
  const save = async () => {
    const r = await api<{ saved: boolean }>(`/post/${post._id}/save`, "POST").catch(() => null);
    if (r) setPost({ ...post, saved: r.saved });
  };
  const current = post.myReaction !== null ? REACTIONS[post.myReaction] ?? null : null;
  const enter = () => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setPicker(true), 350); };
  const leave = () => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setPicker(false), 300); };

  return (
    <motion.article className="card post" initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }}>
      <div className="post-top">
        <Body post={post} />
        {mine && (
          <Menu icon={<MoreHorizontal size={20} />} label={t("Post options")}>
            {!post.isShare && <button onClick={() => { setText(post.content ?? ""); setModal("edit"); }}><Pencil size={15} />{t("Edit")}</button>}
            <button className="danger" onClick={() => setModal("delete")}><Trash2 size={15} />{t("Delete")}</button>
          </Menu>
        )}
      </div>
      {post.isShare && (
        <div className="shared">
          {post.sharedPost ? <Body post={post.sharedPost} light /> : <p className="muted">{t("This post isn't available anymore.")}</p>}
        </div>
      )}
      <div className="counts">
        <button disabled={!post.reactionsCount} aria-label={t("See who reacted")} onClick={() => { setReactors(null); setModal("reactions"); api(`/post/${post._id}/reactions`).then(setReactors).catch(() => setReactors([])); }}>
          {(post.topReactions ?? []).map((r) => REACTIONS[r]?.emoji ?? "").join("")} {post.reactionsCount > 0 && n(post.reactionsCount)}
        </button>
        <button onClick={() => setComments(!comments)}>{t("{c} comments · {s} shares", { c: post.commentsCount, s: post.sharesCount })}</button>
      </div>
      <div className="actions">
        <div className="react-wrap" onMouseEnter={enter} onMouseLeave={leave}>
          <AnimatePresence>
            {picker && (
              <motion.div className="picker card" initial={{ opacity: 0, y: 12, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12 }}>
                {REACTIONS.map((r, i) => (
                  <motion.button key={r.label} aria-label={t(r.label)} title={t(r.label)} onClick={() => react(i)} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1, transition: { delay: i * 0.035 } }} whileHover={{ scale: 1.5, y: -8 }}>
                    {r.emoji}
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
          <button className={`act ${current ? "on" : ""}`} onClick={() => react(post.myReaction ?? 0)} onTouchStart={enter} onTouchEnd={() => clearTimeout(timer.current)}>
            <motion.span key={burst} initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 12 }}>{current?.emoji ?? "👍"}</motion.span>
            {t(current?.label ?? "Like")}
          </button>
        </div>
        <button className="act" onClick={() => setComments(!comments)}><MessageCircle size={18} />{t("Comment")}</button>
        <button className="act" onClick={() => setModal("share")}><Repeat2 size={18} />{t("Share")}</button>
        <button className={`act ${post.saved ? "on" : ""}`} onClick={save} aria-pressed={post.saved} aria-label={t("Save post")}><Bookmark size={18} fill={post.saved ? "currentColor" : "none"} /></button>
      </div>
      <AnimatePresence initial={false}>
        {comments && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden" }}>
            <Comments postId={post._id} postOwner={post.userId._id} onCount={(d) => setPost((p) => ({ ...p, commentsCount: Math.max(0, p.commentsCount + d) }))} />
          </motion.div>
        )}
      </AnimatePresence>

      <Modal open={modal === "reactions"} title={t("Reactions")} onClose={() => setModal(null)}>
        {reactors === null && <div className="skeleton line" />}
        {reactors?.length === 0 && <p className="muted">{t("No reactions yet.")}</p>}
        {reactors?.map((r) => (
          <div key={r.user._id} className="user-row"><Avatar user={r.user} size={38} /><span className="grow">{r.user.userName}</span><span aria-label={t(REACTIONS[r.reaction]?.label ?? "Like")}>{REACTIONS[r.reaction]?.emoji ?? "👍"}</span></div>
        ))}
      </Modal>
      <Modal open={modal === "share"} title={t("Share this post")} onClose={() => setModal(null)}>
        <textarea dir="auto" placeholder={t("Say something about this…")} value={text} onChange={(e) => setText(e.target.value)} maxLength={3000} />
        <div className="row end"><button className="btn" onClick={async () => {
          const ok = await run(async () => onShared?.(await api(`/post/${post._id}/share`, "POST", { content: text.trim() || undefined })), t("Shared to your profile"));
          if (ok) { setModal(null); setText(""); setPost((p) => ({ ...p, sharesCount: p.sharesCount + 1 })); }
        }}>{t("Share now")}</button></div>
      </Modal>
      <Modal open={modal === "edit"} title={t("Edit post")} onClose={() => setModal(null)}>
        <textarea dir="auto" value={text} onChange={(e) => setText(e.target.value)} maxLength={3000} />
        <div className="row end"><button className="btn" onClick={async () => {
          const ok = await run(async () => setPost({ ...post, ...(await api<Post>(`/post/${post._id}`, "PATCH", { content: text })) }), t("Post updated"));
          if (ok) setModal(null);
        }}>{t("Save")}</button></div>
      </Modal>
      <Confirm open={modal === "delete"} title={t("Delete this post?")} action={t("Delete")} onClose={() => setModal(null)}
        onConfirm={() => run(() => api(`/post/${post._id}`, "DELETE"), t("Post deleted")).then((ok) => ok && onDelete?.(post._id))} />
    </motion.article>
  );
}
