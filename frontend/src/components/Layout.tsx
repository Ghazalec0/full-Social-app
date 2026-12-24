import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, Bookmark, Clapperboard, Compass, Home, LogOut, MessageCircle, Search, Settings, Users } from "lucide-react";
import { api } from "../lib/api";
import { User } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { Avatar } from "./ui";
import { FriendButton } from "./FriendButton";
import { useI18n } from "../lib/i18n";
import { Preferences } from "./Preferences";
import { ErrorBoundary } from "./ErrorBoundary";
import { Suggestions } from "./Suggestions";
import { Logo } from "./Logo";

const NAV = [
  { to: "/", icon: Home, label: "Home" },
  { to: "/explore", icon: Compass, label: "Explore" },
  { to: "/reels", icon: Clapperboard, label: "Reels" },
  { to: "/friends", icon: Users, label: "Friends", badge: "requests" },
  { to: "/messages", icon: MessageCircle, label: "Messages", badge: "unreadMessages" },
  { to: "/notifications", icon: Bell, label: "Alerts", badge: "unreadNotices" },
] as const;

function SearchBox() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<User[] | null>(null);
  const nav = useNavigate();
  const { t } = useI18n();
  useEffect(() => {
    if (!q.trim()) return setResults(null);
    const t = setTimeout(() => api<User[]>(`/user/search?q=${encodeURIComponent(q)}`).then(setResults).catch(() => setResults([])), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="search">
      <Search size={18} />
      <input value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setTimeout(() => setResults(null), 200)} placeholder={t("Search people")} aria-label={t("Search people")} />
      <AnimatePresence>
        {results && (
          <motion.div className="card dropdown" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {!results.length && <p className="muted pad">{t("No one found for “{q}”.", { q })}</p>}
            {results.map((u) => (
              <div key={u._id} className="user-row" onMouseDown={() => { nav(`/u/${u._id}`); setQ(""); }}>
                <Avatar user={u} size={36} link={false} /><span className="grow">{u.userName}</span>
                <span onMouseDown={(e) => e.stopPropagation()}><FriendButton user={u} /></span>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Layout() {
  const { me, logout } = useAuth();
  const live = useLive();
  const { n: num } = useI18n();
  const { t } = useI18n();
  const loc = useLocation();
  const reels = loc.pathname.startsWith("/reels");
  const wide = loc.pathname.startsWith("/messages") || reels;
  const showSide = !wide && loc.pathname !== "/explore"; // في الإكسبلور الاقتراحات جوه الصفحة نفسها

  return (
    <div className="app">
      <header className="topbar">
        <NavLink to="/" className="brand"><Logo size={36} />lamma</NavLink>
        <SearchBox />
        <nav className="tabs" aria-label={t("Main")}>
          {NAV.map(({ to, icon: Icon, label, ...rest }) => {
            const n = "badge" in rest ? live[rest.badge] : 0;
            return (
              <NavLink key={to} to={to} end={to === "/"} className="tab" aria-label={t(label)}>
                {({ isActive }) => (
                  <>
                    <Icon size={22} />
                    <span className="lbl">{t(label)}</span>
                    <AnimatePresence>{n > 0 && <motion.b className="badge" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} key={n}>{n > 9 ? `${num(9)}+` : num(n)}</motion.b>}</AnimatePresence>
                    {isActive && <motion.i layoutId="tab-ink" className="ink" />}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
        <div className="row">
          <Preferences />
          <NavLink to={`/u/${me?._id}`} aria-label={t("My profile")}><Avatar user={me!} size={36} link={false} /></NavLink>
        </div>
      </header>
      <div className={`shell ${wide ? "wide" : ""} ${reels ? "reels" : ""}`}>
        <aside className="side left">
          <nav className="card menu-card">
            <NavLink to={`/u/${me?._id}`} className="side-link profile"><Avatar user={me!} size={40} link={false} /><b>{me?.userName}</b></NavLink>
            <NavLink to="/saved" className="side-link"><Bookmark size={19} />{t("Saved posts")}</NavLink>
            <NavLink to="/settings" className="side-link"><Settings size={19} />{t("Settings")}</NavLink>
            <button className="side-link" onClick={logout}><LogOut size={19} />{t("Log out")}</button>
          </nav>
        </aside>
        <AnimatePresence mode="wait">
          <motion.main key={loc.pathname.split("/")[1]} className="main" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
            <ErrorBoundary resetKey={loc.pathname}><Outlet /></ErrorBoundary>
          </motion.main>
        </AnimatePresence>
        {showSide && <aside className="side right"><Suggestions /></aside>}
      </div>
    </div>
  );
}
