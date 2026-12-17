import { RedisCacheProvider } from "./redis.service";
import { MemoryCacheProvider } from "../memory/memory.service";
import { ICacheProvider } from "../cache.interface";
import { REDIS_URL } from "../../../config";

export const redisCacheProvider: ICacheProvider = REDIS_URL
  ? new RedisCacheProvider({ url: REDIS_URL })
  : new MemoryCacheProvider();
