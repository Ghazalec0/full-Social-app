import multer, { memoryStorage, Multer } from "multer";
import { BadRequestException } from "./error.utils";

export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

// memoryStorage علشان نفس الملف يتبعت لأي cloud provider (local أو S3)
export function multerUploadFile(): Multer {
  return multer({
    storage: memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 6 },
    fileFilter: (_req, file, cb) => {
      if (IMAGE_TYPES[file.mimetype]) return cb(null, true);
      cb(new BadRequestException("only jpg, png, webp and gif images are allowed"));
    },
  });
}
