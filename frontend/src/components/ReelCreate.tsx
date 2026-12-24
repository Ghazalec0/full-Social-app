import { useEffect, useRef, useState } from "react";
import { Film, Upload } from "lucide-react";
import { form } from "../lib/api";
import { uploadWithProgress } from "../lib/upload";
import { Reel } from "../lib/types";
import { useI18n } from "../lib/i18n";
import { useLive } from "../context/LiveContext";
import { Modal } from "./ui";

const MAX_MB = 60, MAX_SECONDS = 90;

// بيلقط صورة مصغّرة من الفيديو في المتصفح (من غير ffmpeg على السيرفر)
async function captureThumbnail(video: HTMLVideoElement): Promise<Blob | undefined> {
  try {
    await new Promise<void>((ok, fail) => {
      video.onseeked = () => ok();
      video.onerror = () => fail();
      video.currentTime = Math.min(0.5, (video.duration || 1) / 2);
    });
    const scale = Math.min(1, 480 / (video.videoWidth || 480));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((video.videoWidth || 480) * scale);
    canvas.height = Math.round((video.videoHeight || 854) * scale);
    canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob((b) => res(b ?? undefined), "image/jpeg", 0.8));
  } catch {
    return undefined; // مش مشكلة: الريل هيشتغل من غير thumbnail
  }
}

export function ReelCreate({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (r: Reel) => void }) {
  const { t, n } = useI18n();
  const { toast } = useLive();
  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const reset = () => { setFile(undefined); setUrl(""); setDuration(0); setCaption(""); setProgress(null); };
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { if (!open) reset(); }, [open]);

  const pick = (f?: File) => {
    if (!f) return;
    if (f.size > MAX_MB * 1024 * 1024) return toast(t("The video must be smaller than {n} MB", { n: MAX_MB }), "error");
    setFile(f); setUrl(URL.createObjectURL(f)); setDuration(0);
  };
  const submit = async () => {
    if (!file) return;
    setProgress(0);
    try {
      const thumb = video.current ? await captureThumbnail(video.current) : undefined;
      const body = form({ video: file, thumbnail: thumb, caption: caption.trim() || undefined, duration: String(Math.round(duration)) });
      const reel = await uploadWithProgress<Reel>("/reel", body, setProgress);
      toast(t("Your reel is live"));
      onCreated(reel);
      onClose();
    } catch (e: any) {
      toast(e.message, "error");
      setProgress(null);
    }
  };
  const uploading = progress !== null;

  return (
    <Modal open={open} title={t("Create reel")} onClose={() => !uploading && onClose()}>
      {!file ? (
        <button className="drop" onClick={() => input.current?.click()}>
          <Film size={34} /><b>{t("Choose a video")}</b><small className="muted">{t("Up to {s} seconds and {n} MB", { s: MAX_SECONDS, n: MAX_MB })}</small>
        </button>
      ) : (
        <div className="reel-preview">
          <video ref={video} src={url} controls playsInline preload="metadata"
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (d > MAX_SECONDS) { toast(t("Reels can be up to {s} seconds", { s: MAX_SECONDS }), "error"); reset(); } else setDuration(d);
            }} />
        </div>
      )}
      <input ref={input} hidden type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <textarea rows={2} maxLength={500} placeholder={t("Write a caption…")} value={caption} onChange={(e) => setCaption(e.target.value)} disabled={uploading} />
      {uploading && <div className="progress" role="progressbar" aria-valuenow={progress ?? 0}><i style={{ width: `${progress}%` }} /><span>{n(progress ?? 0)}%</span></div>}
      <div className="row end">
        {file && !uploading && <button className="btn ghost" onClick={reset}>{t("Change video")}</button>}
        <button className="btn" disabled={!file || !duration || uploading} onClick={submit}><Upload size={16} />{uploading ? t("Uploading…") : t("Share reel")}</button>
      </div>
    </Modal>
  );
}
