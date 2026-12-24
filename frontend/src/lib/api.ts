// في التطوير بنستخدم localhost:3000 تلقائي. في الـ production لازم VITE_API_URL يتحدد (مثلاً في Vercel > Settings > Environment Variables)
export const API = ((import.meta.env.VITE_API_URL as string | undefined) || (import.meta.env.DEV ? "http://localhost:3000" : "")).replace(/\/$/, "");
export const API_MISSING = "The API address isn't configured. Set VITE_API_URL to your backend URL and redeploy.";

export const tokens = {
  get access() { return localStorage.getItem("lamma.access"); },
  get refresh() { return localStorage.getItem("lamma.refresh"); },
  set(t: { accessToken: string; refreshToken: string }) {
    localStorage.setItem("lamma.access", t.accessToken);
    localStorage.setItem("lamma.refresh", t.refreshToken);
  },
  clear() {
    localStorage.removeItem("lamma.access");
    localStorage.removeItem("lamma.refresh");
  },
};

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

let refreshing: Promise<boolean> | null = null;
export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${API}/auth/refresh-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: tokens.refresh }),
  })
    .then(async (r) => {
      if (!r.ok) return false;
      tokens.set((await r.json()).data);
      return true;
    })
    .catch(() => false)
    .finally(() => (refreshing = null));
  return refreshing;
}

export async function api<T = any>(path: string, method = "GET", body?: unknown, retry = true): Promise<T> {
  if (!API) throw new ApiError(API_MISSING, 0);
  const form = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(API + path, {
      method,
      headers: {
        ...(tokens.access && { Authorization: `Bearer ${tokens.access}` }),
        ...(body !== undefined && !form && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check that the backend is running.", 0);
  }
  if (res.status === 401 && retry && tokens.refresh && !path.startsWith("/auth/")) {
    if (await refreshSession()) return api<T>(path, method, body, false);
    tokens.clear();
    location.assign("/");
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const details = json.details?.map((d: any) => d.message).join(" · ");
    throw new ApiError(details || json.message || "Something went wrong", res.status);
  }
  return json.data as T;
}

export const media = (key?: string) => (!key ? "" : /^https?:/.test(key) ? key : `${API}/uploads/${key}`);

export const form = (fields: Record<string, string | Blob | Blob[] | undefined>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (Array.isArray(v)) v.forEach((f) => data.append(k, f));
    else if (v !== undefined) data.append(k, v);
  }
  return data;
};
