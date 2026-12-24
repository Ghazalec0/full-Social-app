import { useCallback, useEffect, useRef, useState } from "react";
import { Bookmark, Compass } from "lucide-react";
import { api } from "../lib/api";
import { Post } from "../lib/types";
import { PostCard } from "../components/PostCard";
import { Composer } from "../components/Composer";
import { Stories } from "../components/Stories";
import { Suggestions } from "../components/Suggestions";
import { ReelsCarousel } from "../components/ReelsCarousel";
import { Empty, Skeleton } from "../components/ui";
import { Link } from "react-router-dom";
import { useI18n } from "../lib/i18n";

export function usePosts(query: string) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const page = useRef(1);
  const load = useCallback(async (reset: boolean) => {
    if (reset) { page.current = 1; setPosts(null); }
    try {
      const r = await api<{ items: Post[]; hasMore: boolean }>(`/post?${query}&page=${page.current}`);
      setPosts((p) => (reset ? r.items : [...(p ?? []), ...r.items]));
      setMore(r.hasMore); page.current++;
    } catch (e: any) { setError(e.message); setPosts((p) => p ?? []); }
  }, [query]);
  useEffect(() => { load(true); }, [load]);
  return { posts, setPosts, more, load: () => load(false), error };
}

export function PostList({ query, empty, compose, afterCompose }: { query: string; empty: React.ReactNode; compose?: boolean; afterCompose?: React.ReactNode }) {
  const { tErr } = useI18n();
  const { posts, setPosts, more, load, error } = usePosts(query);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more || !end.current) return;
    const o = new IntersectionObserver(([e]) => e!.isIntersecting && load(), { rootMargin: "400px" });
    o.observe(end.current);
    return () => o.disconnect();
  }, [more, posts?.length]);
  return (
    <>
      {compose && <Composer onPost={(p) => setPosts((l) => [p, ...(l ?? [])])} />}
      {afterCompose}
      {error && <div className="note err">{tErr(error)}</div>}
      {posts === null && <Skeleton />}
      {posts?.length === 0 && !error && empty}
      {posts?.filter((p) => p?.userId).map((p) => <PostCard key={p._id} post={p} onDelete={(id) => setPosts((l) => l!.filter((x) => x._id !== id))} onShared={(s) => setPosts((l) => (compose ? [s, ...(l ?? [])] : l))} />)}
      <div ref={end} />
    </>
  );
}

export function Home() {
  const { t } = useI18n();
  return (
    <>
      <Stories />
      <Suggestions inline className="narrow-only" />
      <PostList query="scope=feed" compose afterCompose={<ReelsCarousel />} empty={<Empty title={t("Your feed is quiet")}><p className="muted">{t("Add friends or look around Explore to fill it up.")}</p><Link to="/explore" className="btn sm"><Compass size={16} />{t("Explore")}</Link></Empty>} />
    </>
  );
}
export function Explore() {
  const { t } = useI18n();
  return (
    <>
      <h1 className="page-title">{t("Explore")}</h1>
      <Suggestions inline />
      <PostList query="scope=explore" empty={<Empty title={t("Nothing to explore yet")}><p className="muted">{t("Public posts from everyone show up here.")}</p></Empty>} />
    </>
  );
}
export function Saved() {
  const { t } = useI18n();
  return (
    <>
      <h1 className="page-title">{t("Saved posts")}</h1>
      <PostList query="scope=saved" empty={<Empty title={t("No saved posts")}><p className="muted">{t("Tap the bookmark on any post to keep it here.")}</p><Bookmark /></Empty>} />
    </>
  );
}

export function PostPage({ id }: { id: string }) {
  const { t, tErr } = useI18n();
  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Post>(`/post/${id}`).then(setPost).catch((e) => setError(e.status === 404 ? "This post doesn't exist or you can't see it." : e.message)); }, [id]);
  if (error) return <Empty title={tErr(error)}><Link className="btn sm" to="/">{t("Back home")}</Link></Empty>;
  return post ? <PostCard post={post} open /> : <Skeleton n={1} />;
}
