import { FormEvent, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { toLatinDigits, useI18n } from "../lib/i18n";
import { Preferences } from "../components/Preferences";
import { Logo } from "../components/Logo";

type Mode = "login" | "signup" | "verify" | "forgot" | "reset";
const TITLES: Record<Mode, [string, string]> = {
  login: ["Welcome back", "Your friends are already here."],
  signup: ["Join the gathering", "Create your account in a minute."],
  verify: ["Check your email", "Enter the 6-digit code we sent you."],
  forgot: ["Forgot your password?", "We'll email you a code to reset it."],
  reset: ["Choose a new password", "Enter the code from your email."],
};

export function AuthPage() {
  const { login } = useAuth();
  const { t, tErr, n } = useI18n();
  const [mode, setMode] = useState<Mode>("login");
  const [f, setF] = useState({ userName: "", email: "", password: "", phoneNumber: "", gender: "0", otp: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const go = (m: Mode, note = "") => { setMode(m); setError(""); setInfo(note); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      if (mode === "login") await login(f.email, f.password);
      else if (mode === "signup") {
        await api("/auth/signup", "POST", { userName: f.userName, email: f.email, password: f.password, gender: Number(f.gender), ...(f.phoneNumber && { phoneNumber: f.phoneNumber }) });
        go("verify", t("We sent a code to {email}", { email: f.email }));
      } else if (mode === "verify") {
        await api("/auth/verify-account", "POST", { email: f.email, otp: f.otp });
        await login(f.email, f.password).catch(() => go("login", t("Account verified. Log in to continue.")));
      } else if (mode === "forgot") {
        await api("/auth/send-otp", "POST", { email: f.email });
        go("reset", t("Code sent to {email}", { email: f.email }));
      } else {
        await api("/auth/reset-password", "PATCH", { email: f.email, otp: f.otp, newPassword: f.password });
        go("login", t("Password changed. Log in with the new one."));
      }
    } catch (err: any) {
      setError(tErr(err.message));
    } finally {
      setBusy(false);
    }
  };
  const resend = () => api("/auth/send-otp", "POST", { email: f.email }).then(() => setInfo(t("New code sent"))).catch((e) => setError(tErr(e.message)));
  const password = mode === "login" || mode === "signup" || mode === "reset";

  return (
    <div className="auth">
      <Preferences className="auth-prefs" />
      <motion.div className="auth-hero" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <Logo size={84} className="hero-logo" />
        <h1>lamma</h1>
        <p>{t("Connect with friends and the people around you.")}</p>
      </motion.div>
      <motion.form className="card auth-card" onSubmit={submit} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, type: "spring", damping: 24 }}>
        {(mode === "verify" || mode === "forgot" || mode === "reset") && <button type="button" className="back" onClick={() => go("login")}><ArrowLeft size={16} className="flip" />{t("Back to login")}</button>}
        <AnimatePresence mode="wait">
          <motion.div key={mode} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
            <h2>{t(TITLES[mode][0])}</h2>
            <p className="muted">{t(TITLES[mode][1])}</p>
            {info && <div className="note ok">{info}</div>}
            {error && <div className="note err" role="alert">{error}</div>}
            {mode === "signup" && <label>{t("Name")}<input required minLength={2} maxLength={20} value={f.userName} onChange={set("userName")} autoComplete="username" /></label>}
            <label>{t("Email")}<input required type="email" value={f.email} onChange={set("email")} autoComplete="email" disabled={mode === "verify" || mode === "reset"} /></label>
            {mode === "signup" && (
              <div className="grid2">
                <label>{t("Phone (optional)")}<input inputMode="tel" placeholder={n("01012345678")} value={f.phoneNumber} onChange={(e) => setF({ ...f, phoneNumber: toLatinDigits(e.target.value) })} /></label>
                <label>{t("Gender")}<select value={f.gender} onChange={set("gender")}><option value="0">{t("Male")}</option><option value="1">{t("Female")}</option></select></label>
              </div>
            )}
            {(mode === "verify" || mode === "reset") && <label>{t("Code")}<input required inputMode="numeric" pattern="\d{6}" maxLength={6} className="otp" value={f.otp} onChange={(e) => setF({ ...f, otp: toLatinDigits(e.target.value) })} autoComplete="one-time-code" /></label>}
            {password && <label>{mode === "reset" ? t("New password") : t("Password")}<input required type="password" value={f.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>}
            {(mode === "signup" || mode === "reset") && <small className="muted">{t("8+ characters with upper & lower case, a number and one of @#$%!?&")}</small>}
            <motion.button whileTap={{ scale: 0.97 }} className="btn block" disabled={busy}>{busy ? t("Please wait…") : t({ login: "Log in", signup: "Create account", verify: "Verify and continue", forgot: "Send code", reset: "Change password" }[mode])}</motion.button>
            {mode === "verify" && <button type="button" className="link" onClick={resend}>{t("Send a new code")}</button>}
            {mode === "login" && <button type="button" className="link" onClick={() => go("forgot")}>{t("Forgot password?")}</button>}
            {(mode === "login" || mode === "signup") && (
              <p className="alt">{mode === "login" ? t("New here?") : t("Already a member?")} <button type="button" className="link" onClick={() => go(mode === "login" ? "signup" : "login")}>{mode === "login" ? t("Create an account") : t("Log in")}</button></p>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.form>
    </div>
  );
}
