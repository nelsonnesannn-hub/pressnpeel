// Stripe webhook — SERVER ONLY. Fires the customer WhatsApp message after payment.
// Listens for checkout.session.completed: the customer has completed checkout
// (card charged, or authorised/held for custom work). The message says the
// order is "being processed" — never "payment received", since custom work is
// authorised, not captured, at this point.
// The webhook always returns HTTP 200: Stripe retries non-2xx, which could
// double-send. Failures are logged; the order is never blocked.
import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { getOrderBySession, markOrderPaid, setWhatsappSent } from "@/lib/orders";
import {
  normalisePhone,
  sendWhatsAppTemplate,
  templateName,
} from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  const stripe = getStripe();
  if (!secret || !stripe) return NextResponse.json({ received: true });
  // Raw body is required: Stripe verifies the signature against the exact bytes.
  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature") ?? "";
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, secret);
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as { id: string; payment_status?: string };
    const order = await getOrderBySession(session.id);
    if (order) {
      await markOrderPaid(order.id, session.payment_status ?? "paid");
      const to = normalisePhone(order.customer_phone);
      if (to && !order.whatsapp_sent) {
        const firstName = order.customer_name.split(" ")[0] || order.customer_name;
        const sent = await sendWhatsAppTemplate(to, templateName("order"), [
          firstName,
          `#${order.id}`,
          order.total.toFixed(2),
        ]);
        if (sent.ok) await setWhatsappSent(order.id);
        else console.error("WhatsApp send failed for order", order.id, sent.reason);
      }
    }
  }
  return NextResponse.json({ received: true });
}
