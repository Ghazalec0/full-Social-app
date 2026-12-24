import mongoose from "mongoose";
import { DB_URI } from "../config";

type MongooseCache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

const globalStore = globalThis as typeof globalThis & { mongooseCache?: MongooseCache };
const cached: MongooseCache = (globalStore.mongooseCache ??= { conn: null, promise: null });

export async function connectDB() {
  if (cached.conn) return cached.conn;

  cached.promise ??= mongoose.connect(DB_URI, { bufferCommands: false }).then(async (m) => {
    // bufferCommands مقفول: نستنى الـ models تخلص init قبل أي query
    await Promise.all(Object.values(m.models).map((model) => model.init().catch((e) => console.log("index:", e.message))));
    await m.models.Story?.collection.dropIndex("expiresAt_1").catch(() => undefined); // TTL قديم: بقى purgeExpired بيمسح الستوري وصورها
    console.log("DB Connected successfully");
    return m;
  });

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    console.log("fail to connect to DB", (e as Error).message);
    throw e;
  }
  return cached.conn;
}
