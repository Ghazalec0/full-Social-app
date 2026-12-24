import { API, ApiError, refreshSession, tokens } from "./api";

// رفع ملفات كبيرة (فيديو) مع نسبة التقدّم: fetch مفيهوش upload progress فبنستخدم XHR
export function uploadWithProgress<T = any>(path: string, body: FormData, onProgress: (pct: number) => void, retry = true): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", API + path);
    if (tokens.access) xhr.setRequestHeader("Authorization", `Bearer ${tokens.access}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onerror = () => reject(new ApiError("Can't reach the server. Check that the backend is running.", 0));
    xhr.onload = async () => {
      if (xhr.status === 401 && retry && (await refreshSession())) return uploadWithProgress<T>(path, body, onProgress, false).then(resolve, reject);
      let json: any = {};
      try { json = JSON.parse(xhr.responseText); } catch { /* not json */ }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(json.data as T);
      const details = json.details?.map((d: any) => d.message).join(" · ");
      reject(new ApiError(details || json.message || "Something went wrong", xhr.status));
    };
    xhr.send(body);
  });
}
