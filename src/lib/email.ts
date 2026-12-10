// Order emails — SERVER ONLY. Sends via Resend.
// Mirrors src/lib/telegram.ts: env-based credentials, returns { ok, reason },
// never throws, never blocks the order.
//
// Two emails, both automatic:
//   1. Customer: "your order is being processed" — sent by the website itself.
//      Custom work is authorised, not captured, at checkout, so the wording
//      says the order is being processed, never that payment was received.
//   2. Alert to Nelson: order details + a one-tap WhatsApp link to the
//      customer, so there is nothing for him to look up.
//
// If RESEND_API_KEY is not set, sending is skipped gracefully (the order is
// never blocked, nothing crashes). Env vars live in Vercel, never in the repo.
import { Resend } from "resend";

/** Nelson's inbox for order alerts. */
const NELSON_EMAIL =
  process.env.ORDER_ALERT_EMAIL ?? "nelsonnesan.nn@gmail.com";

/**
 * From address. Until pressnpeel.sg is verified in Resend, the default
 * onboarding@resend.dev only delivers to the Resend account owner's own
 * email — customer emails will not arrive until the domain is verified.
 */
function fromAddress(): string {
  return process.env.RESEND_FROM ?? "Press N Peel <onboarding@resend.dev>";
}

export type EmailResult = {
  ok: boolean;
  reason?: string;
  /** True when there was nothing to send (e.g. no customer email on file). */
  skipped?: boolean;
};

/** Everything either email needs about an order. */
export type OrderEmailInput = {
  /** Display reference, e.g. "#123" or "ENQ-5". Empty string = no number. */
  ref: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  /** Order total in SGD, null when unknown (e.g. an unpriced enquiry). */
  total: number | null;
  /** Plain-text item lines for Nelson's alert (e.g. "Die-cut stickers — 10 × $0.70"). */
  lines: string[];
};

function resendClient(): Resend | null {
  const key = process.env.RESEND_API_KEY ?? "";
  if (!key) return null;
  return new Resend(key);
}

function firstName(fullName: string): string {
  return fullName.trim().split(" ")[0] || fullName;
}

/**
 * Normalise a free-text checkout phone number to the digits a wa.me link
 * needs (international format, no +). Returns null if unusable.
 */
export function toWaMeNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d]/g, "");
  if (/^65[89]\d{7}$/.test(digits)) return digits; // 65 + SG mobile
  if (/^[89]\d{7}$/.test(digits)) return `65${digits}`; // SG mobile
  if (/^\d{8,15}$/.test(digits)) return digits; // already international
  return null;
}

/** One-tap link that opens the customer's WhatsApp chat with a message ready. */
export function waMeLink(phone: string | null | undefined, message: string): string | null {
  const number = toWaMeNumber(phone);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function customerBody(order: OrderEmailInput): { text: string; html: string } {
  const name = firstName(order.customerName);
  const refText = order.ref ? `Your order ${order.ref}` : "Your order";
  const totalText =
    order.total != null ? ` Order total: SGD $${order.total.toFixed(2)}.` : "";
  const text = [
    `Hi ${name}, thanks for ordering from Press N Peel! ${refText} is now being processed — we'll print and cut your stickers and let you know when they're ready.${totalText} Questions? Just reply to this email.`,
    "",
    "Press N Peel — Leave Your Mark!",
  ].join("\n");
  const html = [
    `<p>Hi ${escapeHtml(name)}, thanks for ordering from Press N Peel! ${escapeHtml(refText)} is now being processed — we&rsquo;ll print and cut your stickers and let you know when they&rsquo;re ready.${order.total != null ? ` Order total: <strong>SGD $${order.total.toFixed(2)}</strong>.` : ""} Questions? Just reply to this email.</p>`,
    `<p>Press N Peel — Leave Your Mark!</p>`,
  ].join("\n");
  return { text, html };
}

function alertBody(order: OrderEmailInput): { text: string; html: string } {
  const lines: string[] = [
    `New order${order.ref ? ` ${order.ref}` : ""} — Press N Peel`,
    "",
    `Customer: ${order.customerName}`,
    `Email: ${order.customerEmail}`,
  ];
  if (order.customerPhone) lines.push(`Phone: ${order.customerPhone}`);
  if (order.lines.length > 0) {
    lines.push("", "Items:");
    for (const line of order.lines) lines.push(`• ${line}`);
  }
  if (order.total != null) lines.push("", `Total: SGD $${order.total.toFixed(2)}`);
  const link = waMeLink(
    order.customerPhone,
    `Hi ${firstName(order.customerName)}, thanks for your Press N Peel order${order.ref ? ` ${order.ref}` : ""} — it's being processed. I'll send your proof soon.`
  );
  if (link) {
    lines.push("", `Message the customer on WhatsApp: ${link}`);
  }
  const text = lines.join("\n");
  const htmlLines = lines.map((line) => {
    if (line.startsWith("Message the customer on WhatsApp: ")) {
      const url = line.slice("Message the customer on WhatsApp: ".length);
      return `<p><a href="${escapeHtml(url)}">Message the customer on WhatsApp</a></p>`;
    }
    if (line === "") return "";
    if (line.startsWith("• ")) return `<p style="margin:0">• ${escapeHtml(line.slice(2))}</p>`;
    return `<p style="margin:0">${escapeHtml(line)}</p>`;
  });
  return { text, html: htmlLines.join("\n") };
}

async function sendEmail(
  to: string,
  subject: string,
  body: { text: string; html: string }
): Promise<EmailResult> {
  const client = resendClient();
  if (!client) {
    return { ok: false, reason: "RESEND_API_KEY is not set" };
  }
  try {
    const { error } = await client.emails.send({
      from: fromAddress(),
      to,
      subject,
      text: body.text,
      html: body.html,
    });
    if (error) {
      return { ok: false, reason: error.message || "Resend error" };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : "network error",
    };
  }
}

/** The "your job is being processed" email to the customer. Skips if no email on file. */
export async function sendCustomerProcessingEmail(
  order: OrderEmailInput
): Promise<EmailResult> {
  if (!order.customerEmail) {
    return { ok: false, skipped: true, reason: "no customer email on file" };
  }
  const subject = order.ref
    ? `Your Press N Peel order ${order.ref} is being processed`
    : "Your Press N Peel order is being processed";
  return sendEmail(order.customerEmail, subject, customerBody(order));
}

/** The order alert to Nelson, with a one-tap WhatsApp link to the customer. */
export async function sendOrderAlertEmail(
  order: OrderEmailInput
): Promise<EmailResult> {
  const subject = order.ref
    ? `New order ${order.ref} — Press N Peel`
    : "New order — Press N Peel";
  return sendEmail(NELSON_EMAIL, subject, alertBody(order));
}

/**
 * Send both order emails. Each send is independent — one failing never
 * blocks the other, and neither ever throws.
 */
export async function sendOrderEmails(order: OrderEmailInput): Promise<{
  customer: EmailResult;
  alert: EmailResult;
}> {
  const [customer, alert] = await Promise.all([
    sendCustomerProcessingEmail(order),
    sendOrderAlertEmail(order),
  ]);
  return { customer, alert };
}
