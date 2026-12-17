import { randomUUID } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ICloudProvider } from "../cloud.interface";
import { IMAGE_TYPES } from "../../utils/multer.utils";

export const UPLOADS_DIR = process.env.VERCEL ? "/tmp/uploads" : path.join(process.cwd(), "uploads");

export class LocalCloudProvider implements ICloudProvider {
  async uploadFile(file: Express.Multer.File, _folder: string) {
    await mkdir(UPLOADS_DIR, { recursive: true });
    const key = `${randomUUID()}${IMAGE_TYPES[file.mimetype] ?? ""}`;
    await writeFile(path.join(UPLOADS_DIR, key), file.buffer);
    return { key, url: `/uploads/${key}` };
  }

  async deleteFile(key: string) {
    await unlink(path.join(UPLOADS_DIR, path.basename(key))).catch(() => undefined);
    return true;
  }

  async getFile(key: string) {
    const file = path.join(UPLOADS_DIR, path.basename(key));
    return existsSync(file) ? createReadStream(file) : undefined;
  }
}
