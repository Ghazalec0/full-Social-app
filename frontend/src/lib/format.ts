export const REACTIONS = [
  { emoji: "👍", label: "Like" },
  { emoji: "❤️", label: "Love" },
  { emoji: "😂", label: "Haha" },
  { emoji: "😮", label: "Wow" },
  { emoji: "😢", label: "Sad" },
  { emoji: "😡", label: "Angry" },
];

// في وضع العربي كل الأرقام عربية (٠١٢٣) وفي الإنجليزي لاتينية. لو عايز لاتينية دايماً غيّرها لـ "latn"
const NUMERALS = "arab";
const locale = (lang: "en" | "ar") => (lang === "ar" ? `ar-EG-u-nu-${NUMERALS}` : undefined);
const num = (v: number, lang: "en" | "ar") => v.toLocaleString(locale(lang), { useGrouping: false });

export function ago(date: string, lang: "en" | "ar" = "en") {
  const d = new Date(date);
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  const ar = lang === "ar";
  if (s < 60) return ar ? "الآن" : "now";
  if (s < 3600) return ar ? `${num(Math.floor(s / 60), lang)} د` : `${Math.floor(s / 60)}m`;
  if (s < 86400) return ar ? `${num(Math.floor(s / 3600), lang)} س` : `${Math.floor(s / 3600)}h`;
  if (s < 604800) return ar ? `${num(Math.floor(s / 86400), lang)} ي` : `${Math.floor(s / 86400)}d`;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(locale(lang), { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

export const clock = (d: string, lang: "en" | "ar" = "en") =>
  new Date(d).toLocaleTimeString(locale(lang), { hour: "numeric", minute: "2-digit" });

// 1200 -> 1.2K / ١٫٢ ألف
export const compact = (v: number, lang: "en" | "ar" = "en") =>
  new Intl.NumberFormat(locale(lang), { notation: "compact", maximumFractionDigits: 1 }).format(v);

// الوقت المتبقي على انتهاء الستوري: "5 س" / "5h" ثم بالدقايق
export function remaining(date: string, lang: "en" | "ar" = "en") {
  const ms = Math.max(0, new Date(date).getTime() - Date.now());
  const h = Math.floor(ms / 3_600_000);
  const m = Math.max(1, Math.ceil((ms % 3_600_000) / 60_000));
  if (lang === "ar") return h ? `${num(h, lang)} س` : `${num(m, lang)} د`;
  return h ? `${h}h` : `${m}m`;
}
