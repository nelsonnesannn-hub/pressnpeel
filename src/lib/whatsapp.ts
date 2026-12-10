// WhatsApp order notifications — SERVER ONLY. Mirrors src/lib/telegram.ts.
// Sends an approved template message to a customer through the WhatsApp
// Business Platform Cloud API (Meta Graph API). Env credentials only —
// nothing is sent unless WHATSAPP_ENABLED is "true".
const GRAPH_VERSION = "v26.0"; // pin the version; v21.0 retires 21 Jan 2027

function phoneNumberId(): string {
  return process.env.WHATSAPP_PHONE_NUMBER_ID ?? "";
}

function accessToken(): string {
  return process.env.WHATSAPP_ACCESS_TOKEN ?? ""; // permanent system-user token
}

/** Template name per kind — env override, plan default otherwise. */
export function templateName(kind: "order" | "sellerSale"): string {
  return kind === "order"
    ? process.env.WHATSAPP_TEMPLATE_ORDER_PROCESSING ?? "order_processing_update"
    : process.env.WHATSAPP_TEMPLATE_SELLER_SALE ?? "seller_sale_alert";
}

/** Normalise a free-text checkout phone number to E.164. Returns null if unusable. */
export function normalisePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d+]/g, "");
  if (/^\+65[89]\d{7}$/.test(digits)) return digits; // +65 8xxxxxxx / 9xxxxxxx
  if (/^65[89]\d{7}$/.test(digits)) return `+${digits}`; // 65...
  if (/^[89]\d{7}$/.test(digits)) return `+65${digits}`; // 8xxxxxxx / 9xxxxxxx
  if (/^\+\d{8,15}$/.test(digits)) return digits; // already E.164 (non-SG)
  return null;
}

export async function sendWhatsAppTemplate(
  to: string,
  template: string,
  params: string[]
): Promise<{ ok: boolean; reason?: string }> {
  if (process.env.WHATSAPP_ENABLED !== "true")
    return { ok: false, reason: "WHATSAPP_ENABLED is not true" };
  const token = accessToken();
  const phoneId = phoneNumberId();
  if (!token || !phoneId)
    return { ok: false, reason: "WhatsApp credentials are not set" };
  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${phoneId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: template,
            language: { code: "en_US" },
            components: [
              {
                type: "body",
                parameters: params.map((text) => ({ type: "text", text })),
              },
            ],
          },
        }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      error?: { message?: string; code?: number };
      messages?: { id: string }[];
    };
    if (!res.ok || data.error) {
      return {
        ok: false,
        reason: data.error?.message ?? `WhatsApp HTTP ${res.status}`,
      };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : "network error" };
  }
}
