import z from "zod";
import { generalFields } from "../../common";

export const updateProfileSchema = z.object({
  userName: generalFields.userName.optional(),
  bio: z.string().trim().max(160).optional(),
  gender: generalFields.gender,
  phoneNumber: generalFields.phoneNumber.or(z.literal("")).optional(),
});

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1),
  newPassword: generalFields.password,
});

export const fcmTokenSchema = z.object({ token: z.string().min(10).max(500) });
