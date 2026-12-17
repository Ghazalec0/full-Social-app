import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { api, tokens } from "../lib/api";
import { User } from "../lib/types";

interface Auth {
  me: User | null;
  friends: User[];
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<Auth>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<User | null>(null);
  const [friends, setFriends] = useState<User[]>([]);
  const [loading, setLoading] = useState(!!tokens.access);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setError("");
    try {
      const data = await api<{ user: User; friends: any[] }>("/user");
      setMe(data.user);
      setFriends(data.friends.map((f) => (f.user?._id === data.user._id ? f.friend : f.user)).filter(Boolean));
    } catch (e: any) {
      if (e.status === 401 || e.status === 404) tokens.clear();
      else setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (tokens.access) reload(); }, [reload]);

  const login = async (email: string, password: string) => {
    tokens.set(await api("/auth/login", "POST", { email, password }));
    await reload();
  };
  const logout = () => {
    tokens.clear();
    location.assign("/");
  };

  return <Ctx.Provider value={{ me, friends, loading, error, reload, login, logout }}>{children}</Ctx.Provider>;
}
