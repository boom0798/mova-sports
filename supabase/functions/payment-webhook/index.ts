// Confirms a paid PayMongo checkout session or Xendit invoice.
// The request is accepted only with the provider's own proof:
//   PayMongo: the Paymongo-Signature header, an HMAC-SHA256 of "<t>.<raw body>" with PAYMONGO_WEBHOOK_SECRET.
//   Xendit:   the x-callback-token header, equal to XENDIT_CALLBACK_TOKEN.
// The amount and currency must match the payment. Marking it paid and taking the court hour or
// session seat happen in one database transaction (public.apply_provider_payment), and a repeated
// provider event changes nothing.
import { createClient } from "jsr:@supabase/supabase-js@2";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function sameText(a: string, b: string) {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

type Paid = { paymentId: string; eventId: string; amountPhp: number; currency: string };

// deno-lint-ignore no-explicit-any
async function paymongo(req: Request, raw: string, body: any): Promise<Paid | Response | null> {
  const secret = Deno.env.get("PAYMONGO_WEBHOOK_SECRET");
  if (!secret) return json({ error: "Webhook is missing PAYMONGO_WEBHOOK_SECRET." }, 500);
  const parts = Object.fromEntries(
    (req.headers.get("paymongo-signature") ?? "").split(",").map((part) => {
      const [key, ...rest] = part.trim().split("=");
      return [key, rest.join("=")];
    }),
  );
  if (!parts.t) return json({ error: "Unauthorized webhook." }, 401);
  const expected = await hmacHex(secret, `${parts.t}.${raw}`);
  const live = body?.data?.attributes?.livemode === true;
  const given = (live ? parts.li : parts.te) ?? "";
  if (!given || !sameText(expected, given)) return json({ error: "Unauthorized webhook." }, 401);

  if (body?.data?.attributes?.type !== "checkout_session.payment.paid") return null;
  const session = body.data.attributes.data?.attributes ?? {};
  const paymentId = String(session.metadata?.payment_id ?? session.reference_number ?? "");
  const firstPayment = Array.isArray(session.payments) ? session.payments[0]?.attributes : null;
  const centavos = Number(firstPayment?.amount ?? NaN);
  return {
    paymentId,
    eventId: `paymongo:${String(body.data.id ?? "")}`,
    amountPhp: centavos / 100,
    currency: String(firstPayment?.currency ?? ""),
  };
}

// deno-lint-ignore no-explicit-any
function xendit(req: Request, body: any): Paid | Response | null {
  const token = Deno.env.get("XENDIT_CALLBACK_TOKEN");
  if (!token) return json({ error: "Webhook is missing XENDIT_CALLBACK_TOKEN." }, 500);
  if (!sameText(req.headers.get("x-callback-token") ?? "", token)) return json({ error: "Unauthorized webhook." }, 401);
  const status = String(body?.status ?? "").toUpperCase();
  if (status !== "PAID" && status !== "SETTLED") return null;
  return {
    paymentId: String(body?.external_id ?? ""),
    // PAID and SETTLED callbacks for one invoice are the same payment, so they share one event id.
    eventId: `xendit:${String(body?.id ?? "")}`,
    amountPhp: Number(body?.paid_amount ?? body?.amount ?? NaN),
    currency: String(body?.currency ?? ""),
  };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return json({ error: "Webhook is missing server env." }, 500);

  const raw = await req.text();
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Not JSON." }, 400);
  }
  const provider = Deno.env.get("PAYMENTS_PROVIDER") === "xendit" ? "xendit" : "paymongo";
  const result = provider === "xendit" ? xendit(req, body) : await paymongo(req, raw, body);
  if (result instanceof Response) return result;
  if (result === null) return json({ ignored: true }); // A verified event we don't act on.
  if (!/^[0-9a-f-]{36}$/i.test(result.paymentId) || result.eventId.endsWith(":")) {
    return json({ error: "Event does not name a MOVA payment." }, 400);
  }

  const admin = createClient(url, service);
  const applied = await admin.rpc("apply_provider_payment", {
    p_payment_id: result.paymentId,
    p_provider_event_id: result.eventId,
    p_amount_php: result.amountPhp,
    p_currency: result.currency,
  });
  // An error makes the provider retry, which is right for a database hiccup. An amount mismatch
  // keeps failing and shows up in the provider's webhook log for a person to check.
  if (applied.error) return json({ error: applied.error.message }, 400);
  return json(applied.data);
});
