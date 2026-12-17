import { S3_BUCKET_NAME } from "../../config";
import { ICloudProvider } from "./cloud.interface";
import { LocalCloudProvider } from "./local/local.service";
import { s3CloudProvider } from "./s3/init";

// لو S3 متظبط في .env نستخدمه، غير كده الملفات تتحفظ في uploads/
export const cloudProvider: ICloudProvider = S3_BUCKET_NAME ? s3CloudProvider : new LocalCloudProvider();
