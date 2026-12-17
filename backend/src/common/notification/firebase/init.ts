import { FirebasePushNotificationProvider } from "./firebase.service";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Firebase اختياري: لو مفيش service account السيرفر يشتغل عادي من غير push
function loadProvider() {
  try {
    let raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    const dir = path.join(process.cwd(), "src", "config");
    if (!raw && existsSync(dir)) {
      const file = readdirSync(dir).find((f) => f.includes("firebase-adminsdk") && f.endsWith(".json"));
      if (file) raw = readFileSync(path.join(dir, file), "utf-8");
    }
    return raw ? new FirebasePushNotificationProvider(JSON.parse(raw)) : null;
  } catch (error) {
    console.log("Firebase disabled:", (error as Error).message);
    return null;
  }
}

export const firebasePushNotificationProvider = loadProvider();
