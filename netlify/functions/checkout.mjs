import { randomUUID } from "node:crypto";
import { isConfigured, listMugs, locationId, square } from "../lib/square.mjs";

const fail = (status, error, extra) => Response.json({ error, ...extra }, { status });

export default async (req, context) => {
  if (req.method !== "POST") return fail(405, "Use the cart to check out.");
  const shipping = (process.env.SHIPPING || "").trim().toLowerCase();
  const flat = Math.round(Number(shipping) * 100);
  // Refuse to sell until shipping is decided, so nothing ships free by accident.
  if (!isConfigured() || !shipping || (shipping !== "square" && !(flat >= 0))) {
    console.error("Checkout is off: check SQUARE_ACCESS_TOKEN, SQUARE_LOCATION_ID and SHIPPING in Netlify.");
    return fail(503, "Checkout isn't open yet. Message @muddymarshpottery on Instagram to buy a mug.");
  }

  const body = await req.json().catch(() => null);
  const wanted = new Map();
  for (const l of Array.isArray(body?.lines) ? body.lines.slice(0, 50) : []) {
    if (typeof l?.id !== "string" || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > 20) return fail(400, "Something in the cart didn't look right. Refresh the page and try again.");
    wanted.set(l.id, (wanted.get(l.id) || 0) + l.qty);
  }
  if (!wanted.size) return fail(400, "Your cart is empty.");

  try {
    // Prices and stock always come from Square, never from the visitor's browser.
    const options = new Map((await listMugs()).flatMap((m) => m.options.map((v) => [v.id, { ...v, mug: m.name }])));
    const short = [];
    for (const [id, qty] of wanted) {
      const v = options.get(id);
      if (!v || (v.stock !== null && v.stock < qty)) short.push({ id, left: v?.stock ?? 0 });
    }
    if (short.length) return fail(409, "Someone got there first. We've updated your cart with what's left.", { short });

    const checkout_options = {
      ask_for_shipping_address: true,
      redirect_url: `${context?.site?.url || new URL(req.url).origin}/thanks.html`,
    };
    if (shipping !== "square" && flat > 0) {
      const currency = options.get([...wanted.keys()][0]).currency;
      checkout_options.shipping_fee = { name: "Shipping", charge: { amount: flat, currency } };
    }
    const { payment_link } = await square("/v2/online-checkout/payment-links", {
      idempotency_key: randomUUID(),
      order: {
        location_id: locationId(),
        line_items: [...wanted].map(([id, qty]) => ({ catalog_object_id: id, quantity: String(qty) })),
        pricing_options: { auto_apply_taxes: true },
      },
      checkout_options,
    });
    return Response.json({ url: payment_link.url });
  } catch (err) {
    console.error(err.message);
    return fail(502, "Square didn't answer. Wait a minute and try again.");
  }
};

export const config = { path: "/api/checkout" };
