import nodemailer, { type Transporter } from "nodemailer";

/**
 * Sends email (support replies, password resets, announcements, events) with whichever is set up:
 *
 *  1. Gmail (free, no domain needed, about 500 emails a day):
 *       GMAIL_USER          the Gmail address, e.g. irms.okeata@gmail.com
 *       GMAIL_APP_PASSWORD  a 16-letter "app password" from that Google account (not its normal password)
 *  2. Resend (needs a domain you own, verified at resend.com):
 *       RESEND_API_KEY and MAIL_FROM, e.g. "IRMS <no-reply@yourdomain.org>"
 *
 * If both are set, Resend is used. While building on your own computer with neither,
 * the email is printed in the terminal where `npm run dev` runs instead.
 * Never throws: returns false when the email couldn't be sent.
 */
const FROM_NAME = "IRMS · Oke-Ata Institute";

let gmail: Transporter | null = null;
function gmailTransport() {
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;
  gmail ??= nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user, pass: pass.replace(/\s+/g, "") }, // Google shows it as "abcd efgh ijkl mnop"
  });
  return gmail;
}

export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;

  if (key && from) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, text }),
      });
      if (!res.ok) console.error("Email failed (Resend)", res.status, await res.text().catch(() => ""));
      return res.ok;
    } catch (err) {
      console.error("Email failed (Resend)", err);
      return false;
    }
  }

  const g = gmailTransport();
  if (g) {
    try {
      await g.sendMail({ from: { name: FROM_NAME, address: process.env.GMAIL_USER! }, to, subject, text });
      return true;
    } catch (err) {
      console.error("Email failed (Gmail)", err instanceof Error ? err.message : err);
      return false;
    }
  }

  if (process.env.NODE_ENV !== "production") {
    console.log(`\n──── Email (not sent: email isn't set up yet) ────\nTo: ${to}\nSubject: ${subject}\n\n${text}\n─────────────────────────────────────────────────\n`);
    return true;
  }
  console.error("Email isn't set up: add GMAIL_USER and GMAIL_APP_PASSWORD (or RESEND_API_KEY and MAIL_FROM)");
  return false;
}

export const mailReady = () =>
  !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM) ||
  !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) ||
  process.env.NODE_ENV !== "production";

/**
 * Sends the same email to many people, one at a time (Gmail allows about 500 a day).
 * Meant to run after the response has gone out (see `after` in next/server).
 */
export async function sendMany(to: string[], subject: string, text: string, max = 400) {
  const unique = [...new Set(to.map((e) => e.trim().toLowerCase()).filter(Boolean))].slice(0, max);
  let sent = 0;
  for (const address of unique) {
    if (await sendMail(address, subject, text)) sent++;
  }
  return sent;
}

/** The site's address for links in emails. Set APP_URL in production, e.g. https://irms-rho.vercel.app */
export function appUrl(fallbackOrigin?: string) {
  return (process.env.APP_URL || fallbackOrigin || "http://localhost:3000").replace(/\/+$/, "");
}

/** Every email ends the same way */
export function footer(base: string) {
  return `\n\n—\nIRMS · Institute of Religion, Abeokuta Oke-Ata Stake\n${base}\nTo stop these emails, switch off "Email me" under My Account.`;
}
