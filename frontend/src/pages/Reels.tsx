import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronUp, Clapperboard, Heart, MessageCircle, MoreHorizontal, Pause, Play, Plus, Send, Share2, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { api, media } from "../lib/api";
import { ago, compact } from "../lib/format";
import { Reel } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { useI18n } from "../lib/i18n";
import { Avatar, Confirm, Empty, Menu } from "../components/ui";
import { ReelCreate } from "../components/ReelCreate";

interface RComment { _id: string; userId: { _id: string; userName: string; profilePicture?: string }; content: string; createdAt: string }

function ReelComments({ reel, onClose, onCount }: { reel: Reel; onClose: () => void; onCount: (d: number) => void }) {
  const { t, lang } = useI18n();
  const { me } = useAuth();
  const { run } = useLive();
  const [items, setItems] = useState<RComment[] | null>(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [text, setText] = useState("");
  const load = useCallback(async (p: number) => {
    const r = await api<{ items: RComment[]; hasMore: boolean }>(`/reel/${reel._id}/comments?page=${p}`).catch(() => ({ items: [] as RComment[], hasMore: false }));
    setItems((l) => (p === 1 ? r.items : [...(l ?? []), ...r.items])); setMore(r.hasMore); setPage(p);
  }, [reel._id]);
  useEffect(() => { setItems(null); load(1); }, [load]);
  const send = async () => {
    const content = text.trim();
    if (!content) return;
    const ok = await run(async () => { const c = await api<RComment>(`/reel/${reel._id}/comments`, "POST", { content }); setItems((l) => [c, ...(l ?? [])]); onCount(1); });
    if (ok) setText("");
  };
  return (
    <motion.aside className="reel-comments" initial={{ x: "var(--slide, 40px)", opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ opacity: 0 }} aria-label={t("Comments")}>
      <header><h3>{t("Comments")}</h3><button className="icon" onClick={onClose} aria-label={t("Close")}><X size={20} /></button></header>
      <div className="list">
        {items === null && <div className="skeleton line" />}
        {items?.length === 0 && <p className="muted center pad">{t("No comments yet. Start the conversation.")}</p>}
        {items?.map((c) => (
          <div key={c._id} className="comment">
            <Avatar user={c.userId} size={32} />
            <div className="grow">
              <div className="bubble"><b>{c.userId.userName}</b><p>{c.content}</p></div>
              <div className="meta"><span>{ago(c.createdAt, lang)}</span>
                {(c.userId._id === me?._id || reel.userId._id === me?._id) && <button aria-label={t("Delete comment")} onClick={() => run(async () => { await api(`/reel/${reel._id}/comments/${c._id}`, "DELETE"); setItems((l) => l?.filter((x) => x._id !== c._id) ?? null); onCount(-1); })}><Trash2 size={12} /></button>}
              </div>
            </div>
          </div>
        ))}
        {more && <button className="more" onClick={() => load(page + 1)}>{t("See more comments")}</button>}
      </div>
      <footer className="input-pill">
        <input maxLength={500} placeholder={t("Write a comment…")} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
        <button className="icon accent" aria-label={t("Send comment")} disabled={!text.trim()} onClick={send}><Send size={18} /></button>
      </footer>
    </motion.aside>
  );
}

function Slide({ reel, active, near, muted, setMuted, onChange, onRemove, onComments }: {
  reel: Reel; active: boolean; near: boolean; muted: boolean; setMuted: (m: boolean) => void;
  onChange: (r: Reel) => void; onRemove: (id: string) => void; onComments: () => void;
}) {
  const { t, lang } = useI18n();
  const { me } = useAuth();
  const { run, toast } = useLive();
  const v = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [flash, setFlash] = useState<"play" | "pause" | "heart" | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const mine = reel.userId._id === me?._id;
  const liked = reel.myReaction !== null;

  useEffect(() => {
    const el = v.current;
    if (!el) return;
    if (active) el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    else { el.pause(); setPlaying(false); }
  }, [active, near]);
  useEffect(() => { if (v.current) v.current.muted = muted; }, [muted, near]);
  useEffect(() => {
    const onHide = () => { const el = v.current; if (!el || !active) return; if (document.hidden) el.pause(); else el.play().catch(() => undefined); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [active]);
  // مشاهدة بتتحسب بعد ثانية ونص من الظهور
  useEffect(() => {
    if (!active || mine) return;
    const timer = setTimeout(() => api(`/reel/${reel._id}/view`, "POST").catch(() => undefined), 1500);
    return () => clearTimeout(timer);
  }, [active]);
  useEffect(() => { if (flash) { const x = setTimeout(() => setFlash(null), 700); return () => clearTimeout(x); } }, [flash]);

  const toggle = () => {
    const el = v.current; if (!el) return;
    if (el.paused) { el.play().then(() => setPlaying(true)).catch(() => undefined); setFlash("play"); } else { el.pause(); setPlaying(false); setFlash("pause"); }
  };
  const like = () => {
    const prev = reel.myReaction;
    onChange({ ...reel, myReaction: liked ? null : 1, reactionsCount: Math.max(0, reel.reactionsCount + (liked ? -1 : 1)) });
    run(() => api(`/reel/${reel._id}/reaction`, "POST", { reaction: liked ? prev : 1 })).then((ok) => { if (!ok) onChange(reel); });
  };
  const share = async () => {
    const link = `${location.origin}/reels/${reel._id}`;
    try { await navigator.clipboard.writeText(link); toast(t("Link copied")); } catch { toast(link); }
    api<{ sharesCount: number }>(`/reel/${reel._id}/share`, "POST").then((r) => onChange({ ...reel, sharesCount: r.sharesCount })).catch(() => undefined);
  };
  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const el = v.current; if (!el?.duration) return;
    const r = e.currentTarget.getBoundingClientRect();
    el.currentTime = ((e.clientX - r.left) / r.width) * el.duration;
  };

  return (
    <section className="reel-slide" data-id={reel._id}>
      <div className="reel-wrap">
        <div className="reel-stage" onDoubleClick={() => { if (!liked) like(); setFlash("heart"); }}>
          {near && !failed ? (
            <video ref={v} src={media(reel.video)} poster={media(reel.thumbnail)} loop playsInline muted={muted} preload={active ? "auto" : "metadata"}
              onClick={toggle} onTimeUpdate={(e) => setProgress((e.currentTarget.currentTime / (e.currentTarget.duration || 1)) * 100)}
              onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)} />
          ) : failed ? (
            <div className="reel-fail"><Clapperboard size={34} /><p>{t("This video can't be played")}</p></div>
          ) : (
            reel.thumbnail && <img className="poster" src={media(reel.thumbnail)} alt="" loading="lazy" />
          )}
          <AnimatePresence>{flash && (
            <motion.div key={flash + Date.now()} className="flash" initial={{ scale: 0.6, opacity: 0.9 }} animate={{ scale: 1.4, opacity: 0 }} transition={{ duration: 0.7 }}>
              {flash === "heart" ? <Heart size={84} fill="#fff" /> : flash === "play" ? <Play size={64} fill="#fff" /> : <Pause size={64} fill="#fff" />}
            </motion.div>)}</AnimatePresence>
          {!playing && active && !failed && <button className="big-play" onClick={toggle} aria-label={t("Play")}><Play size={44} fill="#fff" /></button>}
          <button className="mute" onClick={() => setMuted(!muted)} aria-label={muted ? t("Unmute") : t("Mute")}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>
          <div className="info">
            <div className="author">
              <Avatar user={reel.userId} size={40} />
              <div className="grow"><Link to={`/u/${reel.userId._id}`} className="name">{reel.userId.userName}</Link><small>{ago(reel.createdAt, lang)} · {t("{n} views", { n: compact(reel.viewsCount, lang) })}</small></div>
            </div>
            {reel.caption && <p className={`caption ${expanded ? "open" : ""}`} onClick={() => setExpanded(!expanded)}>{reel.caption}</p>}
          </div>
          <div className="seek" onClick={seek} role="slider" aria-label={t("Seek")} aria-valuenow={Math.round(progress)}><i style={{ width: `${progress}%` }} /></div>
        </div>
        <div className="reel-actions">
          <button className={liked ? "on" : ""} onClick={like} aria-pressed={liked} aria-label={t("Like")}><span><Heart size={24} fill={liked ? "currentColor" : "none"} /></span><small>{compact(reel.reactionsCount, lang)}</small></button>
          <button onClick={onComments} aria-label={t("Comments")}><span><MessageCircle size={24} /></span><small>{compact(reel.commentsCount, lang)}</small></button>
          <button onClick={share} aria-label={t("Share")}><span><Share2 size={24} /></span><small>{compact(reel.sharesCount, lang)}</small></button>
          {mine && <Menu icon={<MoreHorizontal size={24} />} label={t("More options")}><button className="danger" onClick={() => setConfirm(true)}><Trash2 size={15} />{t("Delete reel")}</button></Menu>}
        </div>
      </div>
      <Confirm open={confirm} title={t("Delete this reel?")} action={t("Delete")} onClose={() => setConfirm(false)}
        onConfirm={() => run(() => api(`/reel/${reel._id}`, "DELETE"), t("Reel deleted")).then((ok) => ok && onRemove(reel._id))} />
    </section>
  );
}

export function Reels() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const [list, setList] = useState<Reel[] | null>(null);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [create, setCreate] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setList(null); setActive(0);
    (async () => {
      const [first, feed] = await Promise.all([
        id ? api<Reel>(`/reel/${id}`).catch(() => null) : null,
        api<{ items: Reel[]; hasMore: boolean }>("/reel?limit=8").catch(() => ({ items: [] as Reel[], hasMore: false })),
      ]);
      setList(first ? [first, ...feed.items.filter((r) => r._id !== first._id)] : feed.items);
      setMore(feed.hasMore); setPage(1);
      box.current?.scrollTo({ top: 0 });
    })();
  }, [id]);

  // أي سلايد بيكون ظاهر أكتر من 60% هو النشط
  useEffect(() => {
    const root = box.current;
    if (!root || !list?.length) return;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting && e.intersectionRatio > 0.6) setActive(Number((e.target as HTMLElement).dataset.index)); }), { root, threshold: [0.6] });
    [...root.children].forEach((el, i) => { (el as HTMLElement).dataset.index = String(i); io.observe(el); });
    return () => io.disconnect();
  }, [list?.length]);

  // تحميل الصفحة اللي بعدها قبل نهاية القايمة
  useEffect(() => {
    if (!list || !more || loadingMore || active < list.length - 2) return;
    setLoadingMore(true);
    api<{ items: Reel[]; hasMore: boolean }>(`/reel?limit=8&page=${page + 1}`).then((r) => {
      setList((l) => [...(l ?? []), ...r.items.filter((x) => !l?.some((y) => y._id === x._id))]); setMore(r.hasMore); setPage((p) => p + 1);
    }).catch(() => setMore(false)).finally(() => setLoadingMore(false));
  }, [active, list?.length, more]);

  useEffect(() => { const r = list?.[active]; if (r) history.replaceState(null, "", `/reels/${r._id}`); }, [active, list]);

  const go = (d: number) => (box.current?.children[active + d] as HTMLElement | undefined)?.scrollIntoView({ behavior: "smooth", block: "start" });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName)) return;
      if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); go(1); } else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); go(-1); } else if (e.key === "m") setMuted((x) => !x);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const update = (r: Reel) => setList((l) => l?.map((x) => (x._id === r._id ? { ...x, ...r } : x)) ?? null);
  const commentsReel = list?.find((r) => r._id === commentsFor);

  return (
    <div className={`reels-page ${commentsFor ? "with-comments" : ""}`} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="reels-top"><h1><Clapperboard size={22} />{t("Reels")}</h1><button className="btn sm" onClick={() => setCreate(true)}><Plus size={16} /><span>{t("Create reel")}</span></button></div>
      {list === null && <div className="reels-loading"><span className="skeleton" /></div>}
      {list?.length === 0 && <div className="reels-empty"><Empty title={t("No reels yet")}><p className="muted">{t("Be the first to share a reel.")}</p><button className="btn sm" onClick={() => setCreate(true)}><Plus size={16} />{t("Create reel")}</button></Empty></div>}
      <div className="reels-scroll" ref={box}>
        {list?.map((r, i) => (
          <Slide key={r._id} reel={r} active={i === active} near={Math.abs(i - active) <= 1} muted={muted} setMuted={setMuted} onChange={update}
            onRemove={(rid) => { setList((l) => l?.filter((x) => x._id !== rid) ?? null); setCommentsFor(null); }} onComments={() => setCommentsFor(r._id)} />
        ))}
        {loadingMore && <section className="reel-slide"><span className="skeleton reel-stage" /></section>}
      </div>
      {!!list?.length && (
        <div className="reels-nav">
          <button className="icon" disabled={active === 0} onClick={() => go(-1)} aria-label={t("Previous reel")}><ChevronUp size={24} /></button>
          <button className="icon" disabled={active >= list.length - 1} onClick={() => go(1)} aria-label={t("Next reel")}><ChevronDown size={24} /></button>
        </div>
      )}
      <AnimatePresence>
        {commentsReel && <ReelComments key={commentsReel._id} reel={commentsReel} onClose={() => setCommentsFor(null)} onCount={(d) => update({ ...commentsReel, commentsCount: Math.max(0, commentsReel.commentsCount + d) })} />}
      </AnimatePresence>
      <ReelCreate open={create} onClose={() => setCreate(false)} onCreated={(r) => { setList((l) => [r, ...(l ?? [])]); setActive(0); box.current?.scrollTo({ top: 0 }); }} />
    </div>
  );
}
