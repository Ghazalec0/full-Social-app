import { ICacheProvider } from "../cache.interface";
import { MemoryCacheProvider } from "../memory/memory.service";
import { createClient, RedisClientType } from "redis";

interface RedisConfig {
    url: string;
}

// لو Redis مش متاح (الدومين مش بيتحل، قاعدة بيانات اتمسحت، النت قاطع...) بنكمل على cache داخلي
// بدل ما السيرفر يعلّق أو يطبع آلاف الأخطاء. ولما Redis يرجع بنستخدمه تاني لوحده.
export class RedisCacheProvider implements ICacheProvider {
    private client: RedisClientType;
    private fallback = new MemoryCacheProvider();
    private warned = false;

    constructor(config: RedisConfig) {
        this.client = createClient({
            url: config.url,
            disableOfflineQueue: true, // مفيش أوامر تتراكم وهو مقطوع
            socket: {
                connectTimeout: 5000,
                // محاولة كل ثانية ثم 2، 4... بحد أقصى 30 ثانية
                reconnectStrategy: (retries) => Math.min(1000 * 2 ** retries, 30_000),
            },
        }) as RedisClientType;

        this.client.on("error", (error) => {
            if (this.warned) return;
            this.warned = true;
            console.log(`Redis unavailable (${error.message}). Using in-memory cache until it reconnects (OTP codes are lost on restart).`);
        });
        this.client.on("ready", () => {
            this.warned = false;
            console.log("Redis connected");
        });

        this.client.connect().catch(() => undefined);
    }

    // بيجرب Redis الأول، ولو مش جاهز أو فشل بيستخدم الـ fallback
    private async run<T>(redis: () => Promise<T>, memory: () => Promise<T>): Promise<T> {
        if (!this.client.isReady) return memory();
        try {
            return await redis();
        } catch {
            return memory();
        }
    }

    delete(key: string) {
        return this.run(async () => { await this.client.del(key); }, () => this.fallback.delete(key));
    }

    get(key: string) {
        return this.run(() => this.client.get(key), () => this.fallback.get(key));
    }

    set(key: string, value: string, ttlSeconds: number) {
        return this.run(
            async () => {
                if (ttlSeconds) await this.client.set(key, value, { EX: ttlSeconds });
                else await this.client.set(key, value);
            },
            () => this.fallback.set(key, value, ttlSeconds),
        );
    }

    // ==============================
    // Redis Set
    // ==============================

    addToSet(key: string, value: string) {
        return this.run(async () => { await this.client.sAdd(key, value); }, () => this.fallback.addToSet(key, value));
    }

    getAllFromSet(key: string) {
        return this.run(() => this.client.sMembers(key), () => this.fallback.getAllFromSet(key));
    }

    rmSet(key: string, value: string) {
        return this.run(async () => { await this.client.sRem(key, value); }, () => this.fallback.rmSet(key, value));
    }
}
