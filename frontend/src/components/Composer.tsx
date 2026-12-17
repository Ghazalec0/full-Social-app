import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Globe, Image as ImageIcon, Lock, X } from "lucide-react";
import { api, form } from "../lib/api";
import { Post } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { Avatar } from "./ui";
import { useI18n } from "../lib/i18n";

export function Composer({ onPost }: { onPost: (p: Post) => void }) {
  const { me } = useAuth();
  const { run } = useLive();
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [privacy, setPrivacy] = useState<"public" | "friends">("public");
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const submit = async () => {
    setBusy(true);
    const ok = await run(async () => {
      const r = await api<{ createdPost: Post }>("/post/create", "POST", form({ content: text.trim() || undefined, images: files, privacy }));
      onPost(r.createdPost);
    }, t("Posted"));
    setBusy(false);
    if (ok) { setText(""); setFiles([]); setFocus(false); }
  };

  return (
    <section className="card composer">
      <div className="row top">
        <Avatar user={me!} size={44} />
        <textarea dir="auto" rows={focus || text ? 3 : 1} value={text} maxLength={3000} placeholder={t("What's on your mind, {name}?", { name: me?.userName ?? "" })} onFocus={() => setFocus(true)} onChange={(e) => setText(e.target.value)} />
      </div>
      <AnimatePresence>
        {files.length > 0 && (
          <motion.div className="previews" initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }}>
            {files.map((f, i) => (
              <motion.div key={f.name + i} layout initial={{ scale: 0.6 }} animate={{ scale: 1 }}>
                <img src={URL.createObjectURL(f)} alt="" />
                <button aria-label={t("Remove photo")} onClick={() => setFiles(files.filter((_, j) => j !== i))}><X size={14} /></button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="row between">
        <div className="row">
          <button className="btn ghost sm" onClick={() => input.current?.click()} disabled={files.length >= 6}><ImageIcon size={16} />{t("Photos")}</button>
          <input ref={input} hidden type="file" multiple accept="image/*" onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])].slice(0, 6)); e.target.value = ""; }} />
          <button className="btn ghost sm" onClick={() => setPrivacy(privacy === "public" ? "friends" : "public")}>
            {privacy === "public" ? <><Globe size={16} />{t("Public")}</> : <><Lock size={16} />{t("Friends")}</>}
          </button>
        </div>
        <button className="btn" disabled={busy || (!text.trim() && !files.length)} onClick={submit}>{busy ? t("Posting…") : t("Post")}</button>
      </div>
    </section>
  );
}
