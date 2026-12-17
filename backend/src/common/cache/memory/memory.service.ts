import { ICacheProvider } from "../cache.interface";

// بديل Redis وقت التطوير لو REDIS_URL مش موجود
export class MemoryCacheProvider implements ICacheProvider {
  private store = new Map<string, { value: string; expiresAt: number }>();
  private sets = new Map<string, Set<string>>();

  async get(key: string) {
    const item = this.store.get(key);
    if (!item || item.expiresAt < Date.now()) return null;
    return item.value;
  }
  async set(key: string, value: string, ttlSeconds: number) {
    this.store.set(key, { value, expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : Infinity });
  }
  async delete(key: string) {
    this.store.delete(key);
  }
  async addToSet(key: string, value: string) {
    this.sets.set(key, (this.sets.get(key) ?? new Set()).add(value));
  }
  async getAllFromSet(key: string) {
    return [...(this.sets.get(key) ?? [])];
  }
  async rmSet(key: string, value: string) {
    this.sets.get(key)?.delete(value);
  }
}
