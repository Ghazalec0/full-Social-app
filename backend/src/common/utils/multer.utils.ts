import multer, { memoryStorage, Multer } from "multer";
import { BadRequestException } from "./error.utils";

export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};
export const MEDIA_TYPES: Record<string, string> = { ...IMAGE_TYPES, ...VIDEO_TYPES };

// ريلز: فيديو (لحد 60MB) + صورة مصغّرة اختيارية
export function multerUploadMedia(): Multer {
  return multer({
    storage: memoryStorage(),
    limits: { fileSize: 60 * 1024 * 1024, files: 2 },
    fileFilter: (_req, file, cb) => {
      const ok = file.fieldname === "video" ? !!VIDEO_TYPES[file.mimetype] : !!IMAGE_TYPES[file.mimetype];
      if (ok) return cb(null, true);
      cb(new BadRequestException(file.fieldname === "video" ? "only mp4, webm and mov videos are allowed" : "only jpg, png, webp and gif images are allowed"));
    },
  });
}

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
