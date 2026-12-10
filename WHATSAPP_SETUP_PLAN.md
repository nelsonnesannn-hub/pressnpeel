# WhatsApp order messages — setup plan for pressnpeel.sg

**Status:** CODE IMPLEMENTED on branch `alfred/whatsapp-order-messages`
(10 Dec 2026) — `src/lib/whatsapp.ts`, `POST /api/stripe/webhook`,
`whatsapp_sent` flag in `src/lib/orders.ts`, opt-in line on checkout +
order form. NOT merged to master. Live test still needs Nelson's Meta
credentials (phone number ID, permanent token, approved
`order_processing_update` template) + `STRIPE_WEBHOOK_SECRET` in Vercel +
the webhook endpoint registered in the Stripe Dashboard. See §5/§7/§8.

**Approved by Nelson 9 Dec 2026:** after a customer orders and pays, they get an
automatic WhatsApp message like "Hi, your Press N Peel order is being processed".
Cost ~S$0.0205 per message (Meta utility template rate for Singapore, rate card
effective 1 Oct 2026). Also in scope later: a WhatsApp alert to Nelson himself when
a seller's product sells (marketplace) — see §9.

---

## 1. What the code already has (verified in the repo, 9 Dec 2026)

- **Customer phone is already collected and saved.** Checkout collects a
  "Phone / WhatsApp" field (`src/app/checkout/page.tsx:319`,
  `src/app/order/OrderForm.tsx:336`); the API route stores it as
  `customer_phone` on the order record (`src/lib/orders.ts`, `OrderRecord`).
  **But phone is optional** — checkout only requires name + email
  (`src/app/api/checkout/route.ts`: `if (!name || !email)`). The WhatsApp send
  must skip gracefully when there is no phone number.
- **No Stripe webhook exists.** `src/app/api/` contains only `admin`,
  `checkout`, `order`, `stock`, `upload`. There is no way today for the server
  to know a payment happened unless the customer comes back to the site.
- **Payment confirmation today happens on the success page only**
  (`src/app/order/success/page.tsx:149-180`): it retrieves the Stripe session,
  calls `markOrderPaid()`, and sends the "Payment received" Telegram ping,
  guarded by a `notified_paid` flag (plus a `pnp_notified_paid` session-metadata
  fallback). If the customer closes the tab after paying instead of returning,
  none of that runs.
- **The Telegram ping at checkout time is NOT the right trigger.** In both
  checkout handlers (`route.ts` ~line 312 single, ~line 733 cart) the Telegram
  message is sent when the Checkout Session is *created*, before payment, with
  status "Awaiting Stripe checkout". The customer WhatsApp message must go out
  only after payment — see §2.
- **The order record is ready for this.** It already has `status`
  (`pending_payment` → `paid` via `markOrderPaid`), `stripe_session_id`,
  `stripe_payment_status`, and `getOrderBySession(sessionId)` to look an order
  up from a webhook event. What is missing is a "WhatsApp sent" flag (see §7).
- **Custom work is authorised, not captured, at checkout.** Cart orders with
  any custom line use `capture_method: "manual"` — the card is held and Nelson
  captures in the Stripe Dashboard after design approval. So the correct
  trigger event is `checkout.session.completed` (fires when the customer
  completes checkout and the authorisation succeeds), and the message must say
  "being processed", never "payment received".
- **No WhatsApp sending code exists.** WhatsApp appears only as `wa.me`
  links. The new module should mirror `src/lib/telegram.ts`: env-based
  credentials, `fetch` POST, returns `{ ok, reason }`, never throws.
- **Env vars live in Vercel, not in files.** There is no `.env.local` in the
  repo; `src/lib/stripe.ts` reads env at runtime. New secrets go in the Vercel
  dashboard (Project → Settings → Environment Variables), never in the repo.

## 2. How it will work (end-to-end)

1. Customer orders on pressnpeel.sg, enters a phone number, pays by card.
2. Stripe fires `checkout.session.completed` to a new webhook endpoint
   `POST /api/stripe/webhook` (see §7).
3. The webhook verifies Stripe's signature, looks up the order by session id,
   marks it paid, and — if a phone number was given and the "WhatsApp sent"
   flag is not set — sends the approved utility template to the customer.
4. The customer gets "Hi {name}, your Press N Peel order #{id} is being
   processed…" on WhatsApp within seconds of paying.
5. If anything fails (no phone, number not on WhatsApp, Meta error), the
   failure is logged and the order is unaffected. The webhook always returns
   HTTP 200 to Stripe so Stripe does not retry and double-send.

The existing success-page Telegram ping stays as it is. The webhook is the
primary trigger because it fires whether or not the customer returns to the
site.

## 3. What Meta needs (the setup, in plain terms)

Direct WhatsApp **Cloud API** (Meta's own hosted API — no middleman, no monthly
fee from a provider). What has to exist:

| Piece | What it is |
|---|---|
| Meta developer account | Nelson's Facebook login at developers.facebook.com, registered as a developer |
| Meta app (type: Business) | An app with the WhatsApp product added; holds the credentials |
| Meta Business Portfolio | The business account that owns the WhatsApp account (business.facebook.com). Press N Peel's UEN is 53510880W |
| WhatsApp Business Account (WABA) | The WhatsApp business account, created when the WhatsApp product is set up |
| Phone number + Phone Number ID | The number that sends the messages (see §4 — the big decision) |
| Display name "Press N Peel" | Must be approved by Meta; must match the business |
| Permanent access token | A **system user** token with `whatsapp_business_messaging` permission, expiry "Never". The token Meta shows in the dashboard is temporary (~24 hours) and must NOT be used in production |
| Payment method on the WABA | Meta bills the per-message charges to a card on the account |
| Approved message templates | The exact wording, submitted to Meta and approved before it can be sent (see §6) |
| Business verification | Documents proving Press N Peel is a real business (ACRA BizFile profile / UEN). Needed to get the display name approved and to raise the messaging limit. Do it early — it takes days, not minutes |
| Stripe webhook | A webhook endpoint registered in the Stripe Dashboard, with its signing secret in Vercel (see §7) |

**Messaging limits (2026 rules, changed 7 Oct 2025):** a new business portfolio
starts at **250 unique customers per rolling 24 hours**, then 2,000 after
business verification (or one of Meta's other scaling paths), then automatic
10,000 → 100,000 → unlimited. The limit is per portfolio, shared by all its
numbers. PNP does a handful of orders a day, so 250 is far more than enough —
this is a non-issue, but business verification is still worth doing early
because it unlocks the display name.

**Pricing (Meta rate card effective 1 Oct 2026, Singapore):** utility template
**S$0.0205** per delivered message to a +65 number; marketing template
S$0.0937. Utility templates are charged even inside the 24-hour window (that
changed 1 Oct 2026). Messages customers send to the business are free.
At 100 orders a month the customer messages cost ~S$2.05/month.

## 4. The phone-number decision — the one thing to get right

Nelson's business number **+65 8944 7338 currently lives in the WhatsApp
Business APP on his office phone**. There are two ways to use it for the API:

### Option A (recommended): Coexistence — same number, app keeps working

Meta's **WhatsApp Business App Coexistence** lets a number already in the
WhatsApp Business app also connect to the Cloud API, and keep working in the
app at the same time. Messages are mirrored between the app and the API;
messages Nelson types in the app stay free; API messages are charged at the
rates above. Requirements (checked 9 Dec 2026):

- WhatsApp Business app version **2.24.17 or newer** on the office phone.
- The number needs genuine one-to-one activity history (commonly cited: at
  least 7 days; 30–60 days recommended for smooth approval). This number has
  been in use, so it should qualify — eligibility is confirmed during signup.
- Admin access to the Meta Business Portfolio that will own the WABA.
- **Critical gotcha: you must use the Coexistence option in Meta's Embedded
  Signup flow.** The standard signup flow registers the number for Cloud
  API-only use and **removes it from the app**. If the Coexistence option does
  not appear during signup, stop — do not complete the standard flow.
- The business name is locked across both surfaces once coexistence is on, so
  confirm "Press N Peel" is correct in both places first.
- Coexistence numbers have a low sending speed cap (sources say 5–20 messages
  per second). PNP sends a handful of messages a day, so this does not matter.
- Geographic availability varies by market; Singapore is covered under Meta's
  Global Expansion rollout — confirm it appears during signup.

### Option B (fallback): a second number for the API

Get a separate number (a spare SIM) just for the automated messages, and keep
+65 8944 7338 on the app untouched. Customers would get order updates from a
different number than the one they chat with — slightly confusing, but zero
risk to the current setup. Use this if Coexistence is not offered for the
number.

### Option C (not recommended): move the number off the app entirely

Register +65 8944 7338 for Cloud API-only. The number stops working in the
WhatsApp Business app on the office phone. Only do this if Nelson is willing
to give up the app on that number.

**Decision needed from Nelson before setup starts: Option A (try
Coexistence first, fall back to B) is the recommendation.**

## 5. Who does what

### Nelson must do himself (needs his Facebook login / his phone)

1. Log in to developers.facebook.com with his Facebook account and register
   as a developer (if not already).
2. Create the Meta Business Portfolio at business.facebook.com (or confirm
   the existing one) and complete **business verification** (ACRA documents,
   UEN 53510880W).
3. Create the Meta app (type: Business), add the WhatsApp product.
4. Run **Embedded Signup with the Coexistence option** for +65 8944 7338
   (Option A) — this needs the office phone in hand, because the WhatsApp
   Business app on that phone is part of the flow (scan/confirm). If
   Coexistence is not offered, stop and tell Alfred — do not use the standard
   flow.
5. Approve the display name "Press N Peel".
6. Add a payment method (card) to the WABA for Meta's per-message billing.
7. Create a **system user** in Business Settings → Users → System Users,
   give it access to the app and the WABA, generate a **permanent token**
   (`whatsapp_business_messaging` + `whatsapp_business_management`,
   expiry "Never"), and hand the token to Alfred through the secure vault
   flow — never paste it in chat.
8. Create the two message templates in WhatsApp Manager (§6) and wait for
   approval (up to 24 hours).
9. Add the new secrets to Vercel (or give Alfred the values via the secure
   flow and Alfred adds them): `WHATSAPP_PHONE_NUMBER_ID`,
   `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_BUSINESS_ACCOUNT_ID`,
   `STRIPE_WEBHOOK_SECRET` (from the Stripe Dashboard webhook, §7).
10. Tell Alfred the template names exactly as approved, if Meta changes them.

### Alfred does (code, no Meta account needed)

1. New `src/lib/whatsapp.ts` mirroring `src/lib/telegram.ts` (§7).
2. New `src/app/api/stripe/webhook/route.ts` (§7).
3. Add the `whatsapp_sent` flag to `OrderRecord` + setter in
   `src/lib/orders.ts`.
4. Add the opt-in line under the Phone/WhatsApp field on the checkout page
   and the order form (§7).
5. Add the env vars to Vercel (once Nelson supplies the values).
6. Register the webhook URL in the Stripe Dashboard (needs Nelson's Stripe
   login, or Nelson does it following the steps in §7).
7. Test end-to-end in Stripe test mode first, then one real low-value order
   to Nelson's own number (§8). Merge to master only after the live test
   passes, following the usual branch-first rule.

## 6. Message templates (draft — submit exactly this wording)

Templates are **utility** category (order/transaction updates, non-promotional).
Rules that shaped the wording: no marketing content in a utility template
(Meta reclassifies it to marketing at S$0.0937, or rejects it); variables are
positional `{{1}}`, `{{2}}`…; example values must be supplied at creation;
template names are lowercase letters, numbers and underscores only, max 512
characters, and must not contain words like "test"; approval takes up to 24
hours; a template whose quality rating drops to Low is auto-paused by Meta.

### Template 1 — order processing update (to the customer)

- **Name:** `order_processing_update`
- **Category:** UTILITY
- **Language:** en_US
- **Body:**
  > Hi {{1}}, thanks for ordering from Press N Peel! Your order {{2}} is now
  > being processed — we'll print and cut your stickers and let you know when
  > they're ready. Order total: SGD ${{3}}. Questions? Just reply to this message.
- **Footer:** `Press N Peel — Leave Your Mark!`
- **Variables:** `{{1}}` = customer first name (e.g. `Rey`), `{{2}}` = order
  number (e.g. `#112`), `{{3}}` = order total (e.g. `12.30`).
- **Why this wording:** "being processed" is honest for both payment types —
  fixed-price orders are captured immediately, custom work is authorised/held
  until Nelson approves the design. It never claims the payment was captured.
  No discount code, no "check out our new designs" — anything promotional
  would break the utility classification.

### Template 2 — seller-sale alert (to Nelson; marketplace, later)

- **Name:** `seller_sale_alert`
- **Category:** UTILITY
- **Language:** en_US
- **Body:**
  > Hi Nelson, new marketplace sale! {{1}} bought {{2}} from seller {{3}}
  > for SGD ${{4}}. Please send SGD ${{4}} to the seller by PayNow. Order {{5}}.
- **Variables:** `{{1}}` = buyer name, `{{2}}` = product bought,
  `{{3}}` = seller name, `{{4}}` = amount to forward, `{{5}}` = order number.
- **Open question — verify during testing:** this template is sent *to*
  Nelson's own business number *from* that same number. It is not confirmed
  that the Cloud API allows messaging the sender's own number. Test it early
  with the test number; if it fails, the fallbacks are (a) send the alert to
  Nelson's personal number instead, or (b) keep Nelson's seller-sale alert on
  **Telegram, which is already built and free** (the checkout route already
  pings him for every order) — the customer message is the only one that
  needs WhatsApp.

### Opt-in (required by Meta)

Meta requires explicit opt-in before any business-initiated template message,
and a record of it. The checkout already saves the phone number with the
order (which is the record: number + timestamp + source). What is missing is
telling the customer at the point they give the number. Add this line under
the Phone/WhatsApp field on checkout and the order form:

> We'll send your order updates on WhatsApp to this number.

Entering the number with that wording visible is the opt-in action. Do not
send to numbers given before this line existed, and never add promotional
content to the order message.

## 7. Code change sketch

### New file: `src/lib/whatsapp.ts` (mirrors `src/lib/telegram.ts`)

```ts
// WhatsApp order notifications — SERVER ONLY. Mirrors src/lib/telegram.ts.
const GRAPH_VERSION = "v26.0"; // pin the version; v21.0 retires 21 Jan 2027

function phoneNumberId(): string {
  return process.env.WHATSAPP_PHONE_NUMBER_ID ?? "";
}
function accessToken(): string {
  return process.env.WHATSAPP_ACCESS_TOKEN ?? ""; // permanent system-user token
}
function templateName(kind: "order" | "sellerSale"): string {
  return kind === "order"
    ? process.env.WHATSAPP_TEMPLATE_ORDER_PROCESSING ?? "order_processing_update"
    : process.env.WHATSAPP_TEMPLATE_SELLER_SALE ?? "seller_sale_alert";
}

/** Normalise a free-text checkout phone number to E.164. Returns null if unusable. */
export function normalisePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d+]/g, "");
  if (/^\+65[89]\d{7}$/.test(digits)) return digits;          // +65 8xxxxxxx / 9xxxxxxx
  if (/^65[89]\d{7}$/.test(digits)) return `+${digits}`;      // 65...
  if (/^[89]\d{7}$/.test(digits)) return `+65${digits}`;      // 8xxxxxxx / 9xxxxxxx
  if (/^\+\d{8,15}$/.test(digits)) return digits;              // already E.164 (non-SG)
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
```

### New file: `src/app/api/stripe/webhook/route.ts`

```ts
// Stripe webhook — SERVER ONLY. Fires the customer WhatsApp message after payment.
import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { getOrderBySession, markOrderPaid, setWhatsappSent } from "@/lib/orders";
import { normalisePhone, sendWhatsAppTemplate } from "@/lib/whatsapp";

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
        const sent = await sendWhatsAppTemplate(to, "order_processing_update", [
          firstName,
          `#${order.id}`,
          order.total.toFixed(2),
        ]);
        if (sent.ok) await setWhatsappSent(order.id);
        else console.error("WhatsApp send failed for order", order.id, sent.reason);
      }
    }
  }
  // Always 200: Stripe retries non-2xx, which could double-send.
  return NextResponse.json({ received: true });
}
```

Register in the Stripe Dashboard → Developers → Webhooks → Add endpoint:
`https://pressnpeel.sg/api/stripe/webhook`, event `checkout.session.completed`.
The signing secret it shows goes into Vercel as `STRIPE_WEBHOOK_SECRET`.

### `src/lib/orders.ts` — one new flag

```ts
// OrderRecord: add
whatsapp_sent: number; // 0 = not sent, 1 = order-processing WhatsApp sent
// createOrder: initialise whatsapp_sent: 0
// New setter, mirroring setNotified:
export async function setWhatsappSent(orderId: number): Promise<void> { ... }
```

The flag is the duplicate guard: Stripe may deliver a webhook more than once,
and the success page must not re-send either. (If the success-page fallback is
ever added later, it must check this same flag first.)

### Checkout opt-in line

Under the Phone/WhatsApp field in `src/app/checkout/page.tsx` and
`src/app/order/OrderForm.tsx`, add the sentence from §6. No new field, no
checkbox — entering the number with that wording is the opt-in.

### Env vars (names only — values go in Vercel, never in the repo)

| Variable | Value |
|---|---|
| `WHATSAPP_PHONE_NUMBER_ID` | From WhatsApp → API Setup (or WhatsApp Manager → Phone numbers) |
| `WHATSAPP_ACCESS_TOKEN` | Permanent system-user token, expiry "Never" |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | WABA ID, for reference / template management |
| `WHATSAPP_TEMPLATE_ORDER_PROCESSING` | `order_processing_update` (default if unset) |
| `WHATSAPP_TEMPLATE_SELLER_SALE` | `seller_sale_alert` (default if unset, marketplace later) |
| `WHATSAPP_NELSON_NUMBER` | E.164 number for the seller-sale alert, e.g. `6589447338` (verify self-send, §6) |
| `WHATSAPP_ENABLED` | `false` until templates are approved and tested, then `true` |
| `STRIPE_WEBHOOK_SECRET` | From the Stripe Dashboard webhook endpoint |

## 8. Testing (without spamming real customers)

1. **Meta test number first.** The app dashboard provisions a free test number
   + test WABA automatically. Send Meta's `hello_world` template to Nelson's
   own number (added as a test recipient) with the temporary token — proves
   the credentials and the endpoint work before any real number is involved.
2. **Dry-run mode.** Ship the webhook with `WHATSAPP_ENABLED=false` first:
   the webhook marks orders paid and logs "would send" without calling Meta.
   Run a Stripe test-mode order and check the log.
3. **Stripe test mode end-to-end.** Test keys + test card 4242 4242 4242 4242,
   webhook forwarded locally with the Stripe CLI
   (`stripe listen --forward-to localhost:3000/api/stripe/webhook`), customer
   phone = Nelson's own number. Confirm the template arrives on his phone.
4. **One real low-value order.** After templates are approved and
   `WHATSAPP_ENABLED=true`: place a real order for the cheapest item (A6
   kiss-cut sheet, SGD $2.55) with Nelson's own number, confirm the message
   arrives, then cancel/refund it in Stripe. Only then consider it live.
5. **Duplicate check.** Re-deliver the same webhook event from the Stripe
   Dashboard and confirm no second message is sent (the `whatsapp_sent`
   flag).
6. **Failure check.** Order with no phone number → no send, no error, order
   unaffected. Order with a landline/non-WhatsApp number → Meta error logged,
   order unaffected.

## 9. How the marketplace seller-sale alert fits

Same setup, no new Meta account: the same WABA, the same phone number, the
same permanent token, one extra template (`seller_sale_alert`, §6). It is
sent from the same place the seller's order is recorded — when a marketplace
order is created/paid and the order carries a seller, send the template to
`WHATSAPP_NELSON_NUMBER` with buyer, product, seller, amount and order
number. Cost is another ~S$0.0205 per sale. Open items before building it:
the self-send question (§6), and the payout-timing decision (right after sale
vs after delivery — Nelson to decide). If the self-send fails, the alert stays
on Telegram, which is already built and free — only the customer message
needs WhatsApp.

## 10. Costs (recap)

| Item | Cost |
|---|---|
| Cloud API itself / Meta app / WABA | Free (no monthly fee from Meta for direct Cloud API) |
| Customer order message (utility, +65) | ~S$0.0205 each |
| Seller-sale alert to Nelson (utility, +65) | ~S$0.0205 each (or S$0 on Telegram) |
| Customer replies / Nelson's app messages | Free |
| Example: 100 orders/month | ~S$2.05/month for customer messages |
| Example: 500 orders/month | ~S$10.25/month |

Meta bills the WABA's payment method. No provider/BSP is used, so there is no
extra monthly charge. (A BSP such as 360dialog or Wati would add a monthly
fee — not needed here.)

## 11. Risks

- **Template rejection.** Most common causes: wrong category (any promo
  wording in a utility template), missing example values, no approved display
  name yet, incomplete business profile. Fix by editing the rejected template
  (do not recreate it — Meta blocks reusing a template name for 30 days).
- **Coexistence not offered / fails.** The number may not be eligible, or the
  option may not appear. Do not fall back to the standard signup flow (it
  removes the number from the app). Use Option B (second number) instead.
- **Number deregistered by accident.** Registering a number for Cloud
  API-only removes it from WhatsApp. Only ever use the Coexistence flow for
  +65 8944 7338.
- **Token handling.** The permanent token is a full-access credential: it must
  live only in Vercel env vars, never in the repo, chat, or a screenshot. The
  24-hour dashboard token will silently stop working — never use it in
  production.
- **Webhook secret mismatch.** If the endpoint is registered in Stripe but
  the secret in Vercel is wrong/old, every event is rejected (400). After
  rotating a secret, update Vercel and redeploy.
- **Phone number quality.** The phone field is free text and optional; some
  numbers will be landlines, mistyped, or foreign. The send must fail soft
  (log + continue) — never block the order or the webhook.
- **Template auto-pause.** If recipients block/report the template, Meta can
  pause it automatically. Watch the template quality rating in WhatsApp
  Manager; keep the message purely transactional and only to customers who
  gave their number at checkout.
- **Business verification delay.** Verification can take days. Start it first;
  everything else can be built while it is pending, but production sending to
  real customers should wait for the approved display name.
- **Meta changes its screens.** Meta renames Business Suite / developer
  screens regularly. The concepts (system user, permanent token, WABA,
  template) are stable; the click paths may differ on the day.

## 12. Sources (read 9 Dec 2026)

- Meta's own developer docs (developers.facebook.com) returned HTTP 403 to
  the fetcher, so they were consulted via search results and via BSP
  documentation that quotes them. **Re-check Meta's docs on the day of
  setup** — screens and version numbers change.
- Cloud API setup (app → WhatsApp product → test number → system-user
  permanent token → real number → payment method): theautomate.ai "WhatsApp
  Cloud API Setup Guide" (23 Oct 2026); llxdigital.com "Messaging provider
  setup"; Rocket.Chat WhatsApp Cloud docs (updated 30 Jun 2026).
- Coexistence (same number in app + API; v2.24.17+; activity history; must
  use the Coexistence option in Embedded Signup; messages mirrored; app
  messages free): 8x8 Developer Portal "WhatsApp Business App Coexistence";
  YCloud docs "Onboard WhatsApp business app"; Wati "How to Use WhatsApp
  Business App and API on the Same Number"; Telnyx "WhatsApp Coexistence".
- Templates (utility category; explicit opt-in required; approval up to
  24h; positional `{{1}}` variables; example values required; name rules;
  auto-pause on low quality): 8x8 "Governance, Security & Compliance";
  linkiasoft "WhatsApp Message Templates: Rules, Categories & Approval Tips";
  Telnyx "Manage WhatsApp Message Templates" (updated 12 Nov 2026).
- Messaging limits (250 → 2,000 → 10,000 → 100,000 → unlimited; per
  portfolio since 7 Oct 2025; business verification is the path off 250):
  theautomate.ai "How to Increase Your WhatsApp API Messaging Limit"
  (29 Oct 2026); sendiee.com "WhatsApp Messaging Limits" (Nov 2026).
- Send endpoint `POST https://graph.facebook.com/v26.0/{phone-number-id}/messages`
  (v26.0 latest as of Oct 2026; v21.0 retires 21 Jan 2027): theautomate.ai;
  leadnotifi.com "How to Send a WhatsApp Template Message via API".
- Pricing S$0.0205/utility message to Singapore numbers (Meta rate card
  effective 1 Oct 2026): established in prior research, to be re-confirmed on
  Meta's rate card at setup time.
- Repo facts: `src/app/api/checkout/route.ts`, `src/app/order/success/page.tsx`,
  `src/lib/orders.ts`, `src/lib/telegram.ts`, `src/lib/stripe.ts` (read 9 Dec 2026).
