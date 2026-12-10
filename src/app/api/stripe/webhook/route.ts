// Stripe webhook — SERVER ONLY. Fires after payment, whether or not the
// customer returns to the site.
// Listens for checkout.session.completed: the customer has completed checkout
// (card charged, or authorised/held for custom work). It marks the order paid,
// sends the "Payment received" Telegram ping the same way the success page
// does, and sends both order emails (customer "being processed" + alert to
// Nelson). The customer wording says the order is "being processed" — never
// "payment received", since custom work is authorised, not captured, here.
// The webhook always returns HTTP 200: Stripe retries non-2xx, which could
// double-send. Failures are logged; the order is never blocked.
import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import {
  getOrderBySession,
  markOrderPaid,
  setNotified,
  setEmailSent,
  type OrderRecord,
} from "@/lib/orders";
import {
  sendTelegramMessage,
  buildPaymentNotification,
} from "@/lib/telegram";
import { sendOrderEmails, type OrderEmailInput } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function emailInput(order: OrderRecord): OrderEmailInput {
  const lines: string[] = [];
  if (Array.isArray(order.items)) {
    for (const item of order.items) {
      lines.push(
        `${item.name} — ${item.detail} (${item.quantity} × $${(item.unitCents / 100).toFixed(2)} = $${(item.lineCents / 100).toFixed(2)})`
      );
    }
  } else if (order.product_name) {
    lines.push(
      `${order.product_name} (${order.option_label ?? ""}) × ${order.quantity ?? 1}`
    );
  }
  if (Array.isArray(order.fees)) {
    for (const fee of order.fees) {
      lines.push(`${fee.label}: $${(fee.amountCents / 100).toFixed(2)}`);
    }
  }
  return {
    ref: `#${order.id}`,
    customerName: order.customer_name,
    customerEmail: order.customer_email,
    customerPhone: order.customer_phone,
    total: order.total,
    lines,
  };
}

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
      // Telegram "Payment received" ping — same message as the success page,
      // once only (the notified_paid flag is shared with the success page).
      if (!order.notified_paid) {
        const sent = await sendTelegramMessage(
          buildPaymentNotification({
            orderId: order.id,
            productName: order.product_name ?? "Order",
            optionLabel: order.option_label ?? "",
            quantity: order.quantity ?? 1,
            unitPrice: order.unit_price ?? order.total ?? 0,
            total: order.total,
            customerName: order.customer_name,
            customerEmail: order.customer_email,
            customerPhone: order.customer_phone ?? "",
            status: "Paid",
          })
        );
        if (sent.ok) await setNotified(order.id, "paid");
        else console.error("Telegram payment ping failed for order", order.id, sent.reason);
      }
      // Both order emails — once only (duplicate webhook deliveries re-check
      // the flag first).
      if (!order.email_sent) {
        const results = await sendOrderEmails(emailInput(order));
        const done =
          (results.customer.ok || results.customer.skipped) &&
          (results.alert.ok || results.alert.skipped);
        if (done) {
          await setEmailSent(order.id);
        } else {
          console.error(
            "Order emails failed for order",
            order.id,
            JSON.stringify(results)
          );
        }
      }
    }
  }
  return NextResponse.json({ received: true });
}
