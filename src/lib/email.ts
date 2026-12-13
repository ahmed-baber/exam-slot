import "server-only";
import nodemailer from "nodemailer";
import { env } from "@/lib/env";

export type MailResult = { delivered: true } | { delivered: false; reason: string };

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

async function send(to: string, subject: string, html: string, text: string): Promise<MailResult> {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = env();
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    // Development fallback (documented in README): no SMTP configured.
    console.info(`[email:dev-fallback] To: ${to}\nSubject: ${subject}\n${text}`);
    return { delivered: false, reason: "SMTP not configured (development fallback)" };
  }
  try {
    const transport = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    await transport.sendMail({ from: MAIL_FROM ?? SMTP_USER, to, subject, html, text });
    return { delivered: true };
  } catch (err) {
    console.error("[email] send failed", err);
    console.info(`[email:fallback-after-error] To: ${to}\n${text}`);
    return { delivered: false, reason: "Email delivery failed" };
  }
}

function layout(title: string, body: string, link: string, cta: string) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0f172a">
  <h2 style="color:#1e3a8a">${escape(title)}</h2>${body}
  <p><a href="${escape(link)}" style="display:inline-block;background:#1e3a8a;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">${escape(cta)}</a></p>
  <p style="font-size:12px;color:#64748b">This link works once and expires in 24 hours. If you did not expect this email, ignore it.</p></div>`;
}

/** PDF 4.3: sent the moment a student is created; contains a secure set-password link. */
export function sendAccountCreatedEmail(to: string, name: string, link: string) {
  const html = layout(
    "Your ExamSlot portal account",
    `<p>Dear ${escape(name)},</p><p>A student portal account has been created for you at the Virtual University ExamSlot system. Please set your password to sign in.</p>`,
    link,
    "Set my password",
  );
  const text = `Dear ${name},\nA student portal account has been created for you on ExamSlot.\nSet your password (single use, expires in 24 hours): ${link}`;
  return send(to, "Your ExamSlot account has been created", html, text);
}

/** PDF 5.1: forgot password uses the same email reset mechanism. */
export function sendPasswordResetEmail(to: string, name: string, link: string) {
  const html = layout(
    "Reset your ExamSlot password",
    `<p>Dear ${escape(name)},</p><p>We received a request to reset your password.</p>`,
    link,
    "Reset password",
  );
  const text = `Dear ${name},\nReset your ExamSlot password (single use, expires in 24 hours): ${link}`;
  return send(to, "Reset your ExamSlot password", html, text);
}
