import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Clapperboard, Play, Plus } from "lucide-react";
import { api, media } from "../lib/api";
import { compact } from "../lib/format";
import { Reel } from "../lib/types";
import { useI18n } from "../lib/i18n";
import { Avatar } from "./ui";
import { ReelCreate } from "./ReelCreate";

function Thumb({ reel, showUser = true }: { reel: Reel; showUser?: boolean }) {
  const { lang } = useI18n();
  return (
    <Link to={`/reels/${reel._id}`} className="reel-card">
      {reel.thumbnail ? <img src={media(reel.thumbnail)} alt="" loading="lazy" decoding="async" /> : <video src={`${media(reel.video)}#t=0.5`} preload="metadata" muted playsInline />}
      <span className="shade" />
      {showUser && <span className="by"><Avatar user={reel.userId} size={30} link={false} /></span>}
      <span className="meta">{showUser && <b>{reel.userId.userName}</b>}<small><Play size={11} fill="#fff" /> {compact(reel.viewsCount, lang)}</small></span>
    </Link>
  );
}

// شريط الريلز في الرئيسية (زي فيسبوك)
export function ReelsCarousel() {
  const { t } = useI18n();
  const [items, setItems] = useState<Reel[] | null>(null);
  const [create, setCreate] = useState(false);
  useEffect(() => { api<{ items: Reel[] }>("/reel?limit=10").then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  if (items && !items.length)
    return (
      <section className="card pad reels-strip">
        <div className="row between"><h3 className="reels-title"><Clapperboard size={20} />{t("Reels")}</h3></div>
        <p className="muted">{t("No reels yet. Be the first to share one!")}</p>
        <button className="btn sm" onClick={() => setCreate(true)}><Plus size={16} />{t("Create reel")}</button>
        <ReelCreate open={create} onClose={() => setCreate(false)} onCreated={(r) => setItems([r])} />
      </section>
    );
  return (
    <section className="card pad reels-strip" aria-label={t("Reels")}>
      <div className="row between">
        <h3 className="reels-title"><Clapperboard size={20} />{t("Reels")}</h3>
        <div className="row"><button className="btn ghost sm" onClick={() => setCreate(true)}><Plus size={15} />{t("Create")}</button><Link to="/reels" className="link">{t("See all")}</Link></div>
      </div>
      <div className="reel-row">
        {items === null && [1, 2, 3, 4].map((i) => <span key={i} className="reel-card skeleton" />)}
        {items?.map((r) => <Thumb key={r._id} reel={r} />)}
      </div>
      <ReelCreate open={create} onClose={() => setCreate(false)} onCreated={(r) => setItems((l) => [r, ...(l ?? [])])} />
    </section>
  );
}

// تبويب الريلز في البروفايل
export function ReelsGrid({ userId, own }: { userId: string; own: boolean }) {
  const { t } = useI18n();
  const [items, setItems] = useState<Reel[] | null>(null);
  const [create, setCreate] = useState(false);
  useEffect(() => { setItems(null); api<{ items: Reel[] }>(`/reel?userId=${userId}&limit=20`).then((r) => setItems(r.items)).catch(() => setItems([])); }, [userId]);
  return (
    <>
      {own && <div className="row end" style={{ marginTop: 0, marginBottom: 12 }}><button className="btn sm" onClick={() => setCreate(true)}><Plus size={16} />{t("Create reel")}</button></div>}
      {items && !items.length && <div className="card empty"><Clapperboard size={34} /><h3>{t("No reels yet")}</h3></div>}
      <div className="reel-grid">
        {items === null && [1, 2, 3].map((i) => <span key={i} className="reel-card skeleton" />)}
        {items?.map((r) => <Thumb key={r._id} reel={r} showUser={false} />)}
      </div>
      <ReelCreate open={create} onClose={() => setCreate(false)} onCreated={(r) => setItems((l) => [r, ...(l ?? [])])} />
    </>
  );
}
