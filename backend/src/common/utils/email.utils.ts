import type { SendMailOptions } from "nodemailer";
import { nodemailerProvider } from "../email/nodemailer/init";

export const sendMail = async ({ to, subject, html }: SendMailOptions) => {
  await nodemailerProvider.send(String(to), String(subject), String(html));
};
