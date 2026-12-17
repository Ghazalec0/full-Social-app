import { Router } from "express";
import authService from "./auth.service";
import { isValid, rateLimit } from "../../Middlewares";
import {
  loginSchema,
  refreshSchema,
  resetPasswordSchema,
  sendOtpSchema,
  signupSchema,
  verifyAccountSchema,
} from "./auth.validation";

const router = Router();
router.use(rateLimit(20, 10 * 60 * 1000));

router.post("/signup", isValid(signupSchema), async (req, res) => {
  await authService.signup(req.body);
  return res.status(201).json({ success: true, message: "check your email for the verification code" });
});

router.post("/login", isValid(loginSchema), async (req, res) => {
  const data = await authService.login(req.body);
  return res.status(200).json({ success: true, message: "login successfully", data });
});

router.post("/verify-account", isValid(verifyAccountSchema), async (req, res) => {
  await authService.verifyAccount(req.body);
  return res.status(201).json({ success: true, message: "user created successfully" });
});

router.post("/send-otp", isValid(sendOtpSchema), async (req, res) => {
  await authService.sendOTP(req.body);
  return res.status(200).json({ success: true, message: "resend otp successfully" });
});

router.patch("/reset-password", isValid(resetPasswordSchema), async (req, res) => {
  await authService.resetPassword(req.body);
  return res.status(200).json({ success: true, message: "reset password successfully" });
});

router.post("/refresh-token", isValid(refreshSchema), async (req, res) => {
  const data = await authService.refresh(req.body.refreshToken);
  return res.status(200).json({ success: true, data });
});

export default router;
