// auth.validation.ts
import z from "zod";
import { generalFields } from "../../common";

const otp = z.coerce.string().regex(/^\d{6}$/, "otp must be 6 digits");

export const signupSchema = z.object({
  email: generalFields.email,
  gender: generalFields.gender,
  password: generalFields.password,
  userName: generalFields.userName,
  phoneNumber: generalFields.phoneNumber.optional(),
});

export const loginSchema = z.object({
  email: generalFields.email,
  password: z.string().min(1, "password is required"),
});

export const verifyAccountSchema = z.object({ email: generalFields.email, otp });
export const sendOtpSchema = z.object({ email: generalFields.email });
export const resetPasswordSchema = z.object({ email: generalFields.email, otp, newPassword: generalFields.password });
export const refreshSchema = z.object({ refreshToken: z.string().min(1) });
