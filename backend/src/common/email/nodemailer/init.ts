import { NodemailerProvider } from "./nodemailer.service";
import { IMailProvider } from "../email.interface";
import { SEND_MAIL_PASS, SEND_MAIL_USER } from "../../../config";

// MAIL_MODE=console يطبع الإيميل (وفيه الـ OTP) في التيرمنال بدل ما يبعته
const consoleMailer: IMailProvider = {
  async send(to, subject, html) {
    console.log(`[mail] to=${to} subject=${subject} body=${html.replace(/<[^>]+>/g, "")}`);
  },
};

export const nodemailerProvider: IMailProvider =
  process.env.MAIL_MODE === "console" || !SEND_MAIL_USER
    ? consoleMailer
    : new NodemailerProvider({
        service: "gmail",
        host: "smtp.gmail.com",
        port: 587,
        auth: { user: SEND_MAIL_USER, pass: SEND_MAIL_PASS },
      });
