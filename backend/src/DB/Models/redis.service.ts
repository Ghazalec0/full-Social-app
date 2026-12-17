import { redisCacheProvider } from "../../common/cache/redis/init";

export async function setIntoCache(key: string, value: string | number, expire: number) {
  await redisCacheProvider.set(key, String(value), expire);
}

export async function getFromCache(key: string) {
  return redisCacheProvider.get(key);
}

export async function deleteFromCache(key: string) {
  await redisCacheProvider.delete(key);
}
