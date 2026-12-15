// E-posta gönderimi ve ortak AnıBaskı şablonu — yeni e-postalar buradan geçer.
import { Resend } from "resend";

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export const tl = (n: number) => `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`;

/** Gönderir; anahtar yoksa sessizce atlar. Hata fırlatır (çağıran yakalar). */
export async function sendEmail({ to, subject, html }: { to: string; subject: string; html: string }): Promise<void> {
  if (!process.env.RESEND_API_KEY || !to) return;
  const from = process.env.EMAIL_FROM || "AnıBaskı <onboarding@resend.dev>";
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ from, to, subject, html });
  if (error) throw new Error(`[email] ${error.message}`);
}

/**
 * Ortak çerçeve. body güvenli HTML olmalı (değişkenleri escapeHtml ile geçirin).
 * cta: tek ana düğme.
 */
export function emailLayout({ heading, subheading, body, cta }: {
  heading: string;
  subheading?: string;
  body: string;
  cta?: { label: string; href: string };
}): string {
  return `<!DOCTYPE html>
<html lang="tr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#fdfbf7;font-family:Arial,Helvetica,sans-serif;color:#3d405b">
  <div style="max-width:600px;margin:24px auto;background:#ffffff;border-radius:16px;border:1px solid #ece8e1;overflow:hidden">
    <div style="padding:24px 32px;border-bottom:1px solid #ece8e1">
      <p style="margin:0 0 16px;font-family:Georgia,serif;font-size:20px;color:#3d405b">Anı<span style="color:#b15336">Baskı</span></p>
      <h1 style="margin:0;font-size:22px;line-height:1.3;color:#3d405b">${heading}</h1>
      ${subheading ? `<p style="margin:6px 0 0;font-size:14px;color:#4d5270">${subheading}</p>` : ""}
    </div>
    <div style="padding:24px 32px;font-size:15px;line-height:1.6">
      ${body}
      ${cta ? `<p style="margin:28px 0 4px;text-align:center"><a href="${cta.href}" style="display:inline-block;padding:12px 28px;background:#e07a5f;color:#ffffff;border-radius:24px;font-size:14px;font-weight:700;text-decoration:none">${cta.label}</a></p>` : ""}
    </div>
    <div style="background:#fdfbf7;padding:16px 32px;border-top:1px solid #ece8e1;text-align:center">
      <p style="margin:0;font-size:12px;color:#4d5270">AnıBaskı · Sorularınız için <a href="mailto:bilgi@anibaski.com" style="color:#b15336">bilgi@anibaski.com</a></p>
    </div>
  </div>
</body>
</html>`;
}
