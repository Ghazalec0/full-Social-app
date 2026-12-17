const env = process.env;

export const DB_URI = env.DB_URI as string;
export const SEND_MAIL_USER = env.SEND_MAIL_USER as string;
export const SEND_MAIL_PASS = env.SEND_MAIL_PASS as string;
export const REDIS_URL = env.REDIS_URL as string;

export const S3_REGION = env.S3_REGION as string;
export const S3_BUCKET_NAME = env.S3_BUCKET_NAME as string;
export const S3_ACCESS_KEY_ID = env.S3_ACCESS_KEY_ID as string;
export const S3_SECRET_ACCESS_KEY = env.S3_SECRET_ACCESS_KEY as string;

export const ACCESS_TOKEN_SECRET = env.ACCESS_TOKEN_SECRET as string;
export const REFRESH_TOKEN_SECRET = env.REFRESH_TOKEN_SECRET || `${ACCESS_TOKEN_SECRET}:refresh`;
// القيمة الافتراضية هي المفتاح القديم علشان البيانات المشفرة قبل كده تفضل تتفك
export const ENCRYPTION_KEY = env.ENCRYPTION_KEY || "12345678123456781234567812345678";
