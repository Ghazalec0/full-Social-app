import { ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { media } from "../lib/api";
import { User } from "../lib/types";
import { useLive } from "../context/LiveContext";
import { useI18n } from "../lib/i18n";

export function Avatar({ user, size = 40, link = true, src }: { user?: Partial<User>; size?: number; link?: boolean; src?: string }) {
  const { online } = useLive();
  const { t } = useI18n();
  const picture = src ?? user?.profilePicture;
  const hue = [...(user?.userName ?? "?")].reduce((a, c) => a + c.charCodeAt(0) * 7, 0) % 360;
  const body = (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4, background: `hsl(${hue} 38% 48%)` }}>
      {user?.userName?.[0]?.toUpperCase()}
      {picture && <img key={picture} src={media(picture)} alt="" onError={(e) => (e.currentTarget.style.display = "none")} />}
      {user?._id && online.has(user._id) && <i className="dot" title={t("Online")} />}
    </span>
  );
  return link && user?._id ? <Link to={`/u/${user._id}`} aria-label={user.userName}>{body}</Link> : body;
}

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div className="modal card" role="dialog" aria-modal="true" aria-label={title} initial={{ y: 40, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 40, scale: 0.95 }}>
            <header><h3>{title}</h3><button className="icon" onClick={onClose} aria-label={t("Close")}><X size={20} /></button></header>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Confirm({ open, title, action, onClose, onConfirm }: { open: boolean; title: string; action: string; onClose: () => void; onConfirm: () => void }) {
  const { t } = useI18n();
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <div className="row end">
        <button className="btn ghost" onClick={onClose}>{t("Cancel")}</button>
        <button className="btn danger" onClick={() => { onClose(); onConfirm(); }}>{action}</button>
      </div>
    </Modal>
  );
}

export function Menu({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  return (
    <div className="menu" ref={ref}>
      <button className="icon" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>{icon}</button>
      <AnimatePresence>
        {open && (
          <motion.div className="menu-list card" onClick={() => setOpen(false)} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const Skeleton = ({ n = 3 }) => <>{Array.from({ length: n }, (_, i) => <div key={i} className="card skeleton" />)}</>;
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="card empty"><div className="orbit"><i /><i /><i /></div><h3>{title}</h3>{children}</div>
);
