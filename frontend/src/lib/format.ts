export const REACTIONS = [
  { emoji: "👍", label: "Like" },
  { emoji: "❤️", label: "Love" },
  { emoji: "😂", label: "Haha" },
  { emoji: "😮", label: "Wow" },
  { emoji: "😢", label: "Sad" },
  { emoji: "😡", label: "Angry" },
];

export function ago(date: string, lang: "en" | "ar" = "en") {
  const s = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  const ar = lang === "ar";
  const n = (v: number) => (ar ? v.toLocaleString("ar-EG") : String(v));
  if (s < 60) return ar ? "الآن" : "now";
  if (s < 3600) return ar ? `${n(Math.floor(s / 60))} د` : `${Math.floor(s / 60)}m`;
  if (s < 86400) return ar ? `${n(Math.floor(s / 3600))} س` : `${Math.floor(s / 3600)}h`;
  if (s < 604800) return ar ? `${n(Math.floor(s / 86400))} ي` : `${Math.floor(s / 86400)}d`;
  return new Date(date).toLocaleDateString(ar ? "ar-EG" : undefined, { day: "numeric", month: "short" });
}

export const clock = (d: string, lang: "en" | "ar" = "en") =>
  new Date(d).toLocaleTimeString(lang === "ar" ? "ar-EG" : undefined, { hour: "numeric", minute: "2-digit" });
