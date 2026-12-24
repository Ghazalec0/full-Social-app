import { FormEvent, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { useTheme } from "../lib/theme";
import { toLatinDigits, useI18n } from "../lib/i18n";
import { User } from "../lib/types";
import { Avatar } from "../components/ui";
import { useEffect } from "react";

export function Settings() {
  const { me, reload } = useAuth();
  const { run } = useLive();
  const { dark, toggle } = useTheme();
  const { t, lang, setLang, n } = useI18n();
  const [p, setP] = useState({ userName: me?.userName ?? "", bio: me?.bio ?? "", phoneNumber: me?.phoneNumber ?? "", gender: String(me?.gender ?? 0) });
  const [pw, setPw] = useState({ oldPassword: "", newPassword: "" });
  const [blocked, setBlocked] = useState<User[] | null>(null);
  useEffect(() => { api<User[]>("/user/blocked").then(setBlocked).catch(() => setBlocked([])); }, []);
  const [perm, setPerm] = useState("Notification" in window ? Notification.permission : "denied");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api("/user", "PATCH", { userName: p.userName, bio: p.bio, gender: Number(p.gender), phoneNumber: p.phoneNumber }), t("Profile saved"))) reload();
  };
  const change = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api("/user/password", "PATCH", pw), t("Password changed"))) setPw({ oldPassword: "", newPassword: "" });
  };

  return (
    <>
      <h1 className="page-title">{t("Settings")}</h1>
      <form className="card pad stack" onSubmit={save}>
        <h3>{t("Profile")}</h3>
        <label>{t("Name")}<input required minLength={2} maxLength={20} value={p.userName} onChange={(e) => setP({ ...p, userName: e.target.value })} /></label>
        <label>{t("Bio")}<textarea dir="auto" maxLength={160} rows={2} value={p.bio} onChange={(e) => setP({ ...p, bio: e.target.value })} /><small className="muted">{n(p.bio.length)}/{n(160)}</small></label>
        <div className="grid2">
          <label>{t("Phone")}<input value={p.phoneNumber} placeholder={n("01012345678")} onChange={(e) => setP({ ...p, phoneNumber: toLatinDigits(e.target.value) })} /></label>
          <label>{t("Gender")}<select value={p.gender} onChange={(e) => setP({ ...p, gender: e.target.value })}><option value="0">{t("Male")}</option><option value="1">{t("Female")}</option></select></label>
        </div>
        <div className="row end"><button className="btn">{t("Save changes")}</button></div>
      </form>
      <form className="card pad stack" onSubmit={change}>
        <h3>{t("Password")}</h3>
        <label>{t("Current password")}<input required type="password" value={pw.oldPassword} onChange={(e) => setPw({ ...pw, oldPassword: e.target.value })} autoComplete="current-password" /></label>
        <label>{t("New password")}<input required type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} autoComplete="new-password" /></label>
        <div className="row end"><button className="btn">{t("Change password")}</button></div>
      </form>
      <section className="card pad stack">
        <h3>{t("Blocked people")}</h3>
        {blocked?.length === 0 && <p className="muted">{t("You haven't blocked anyone.")}</p>}
        {blocked?.map((u) => (
          <div key={u._id} className="user-row"><Avatar user={u} size={38} link={false} /><span className="grow">{u.userName}</span>
            <button className="btn ghost sm" onClick={async () => { if (await run(() => api(`/user/block/${u._id}`, "DELETE"), t("Unblocked"))) setBlocked(blocked.filter((b) => b._id !== u._id)); }}>{t("Unblock")}</button></div>
        ))}
      </section>
      <section className="card pad stack">
        <h3>{t("Preferences")}</h3>
        <div className="row between"><span>{t("Language")}</span><div className="seg-mini"><button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>English</button><button className={lang === "ar" ? "on" : ""} onClick={() => setLang("ar")}>العربية</button></div></div>
        <div className="row between"><span>{t("Dark mode")}</span><button className={`switch ${dark ? "on" : ""}`} role="switch" aria-checked={dark} aria-label={t("Dark mode")} onClick={toggle}><i /></button></div>
        <div className="row between">
          <span>{t("Desktop notifications")}<small className="muted block">{perm === "denied" ? t("Blocked in your browser settings") : t("Shown when this tab is in the background")}</small></span>
          <button className="btn ghost sm" disabled={perm !== "default"} onClick={() => Notification.requestPermission().then(setPerm)}>{perm === "granted" ? t("Enabled") : t("Enable")}</button>
        </div>
      </section>
    </>
  );
}
