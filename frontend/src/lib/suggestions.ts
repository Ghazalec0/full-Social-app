import { api } from "./api";
import { User } from "./types";

// طلب واحد بيتشارك بين السايد بار والإكسبلور والرئيسية بدل 3 طلبات
let cache: { at: number; promise: Promise<User[]> } | null = null;

export function loadSuggestions() {
  if (!cache || Date.now() - cache.at > 30_000) cache = { at: Date.now(), promise: api<User[]>("/user/suggestions").catch(() => [] as User[]) };
  return cache.promise;
}
export const invalidateSuggestions = () => { cache = null; };
