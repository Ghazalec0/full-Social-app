import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { LiveProvider } from "./context/LiveContext";
import { Layout } from "./components/Layout";
import { AuthPage } from "./pages/Auth";
import { Explore, Home, PostPage, Saved } from "./pages/Feed";
import { Friends } from "./pages/Friends";
import { Messages } from "./pages/Messages";
import { Notifications } from "./pages/Notifications";
import { Profile } from "./pages/Profile";
import { Settings } from "./pages/Settings";
import { Reels } from "./pages/Reels";
import { useTheme } from "./lib/theme";
import { Logo } from "./components/Logo";
import { useI18n } from "./lib/i18n";

const PostRoute = () => <PostPage id={useParams().id!} />;

export default function App() {
  const { me, loading, error, reload } = useAuth();
  useTheme();
  const { t, tErr } = useI18n();
  if (loading) return <div className="splash"><Logo size={84} className="pulse" /></div>;
  if (error) return <div className="splash"><div className="card pad center"><h3>{t("Can't reach Lamma")}</h3><p className="muted">{tErr(error)}</p><button className="btn" onClick={reload}>{t("Try again")}</button></div></div>;
  if (!me) return <AuthPage />;
  return (
    <LiveProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="explore" element={<Explore />} />
          <Route path="saved" element={<Saved />} />
          <Route path="reels" element={<Reels />} />
          <Route path="reels/:id" element={<Reels />} />
          <Route path="friends" element={<Friends />} />
          <Route path="messages" element={<Messages />} />
          <Route path="messages/u/:userId" element={<Messages />} />
          <Route path="messages/g/:groupId" element={<Messages />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="u/:id" element={<Profile />} />
          <Route path="post/:id" element={<PostRoute />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Route>
      </Routes>
    </LiveProvider>
  );
}
