// Checkout stays on the server. Provider secret keys are read from env only.
// Fee math matches src/domain/fees.ts (7% rounded, or flat ₱15 when FEE_MODE=flat).
import { createClient } from "jsr:@supabase/supabase-js@2";

function quote(subtotal: number) {
  const amount = Math.max(0, Math.round(subtotal));
  if (amount === 0) return { subtotal: 0, fee: 0, total: 0 };
  const mode = Deno.env.get("FEE_MODE") === "flat" ? "flat" : "percent";
  const fee = mode === "flat" ? 15 : Math.round(amount * 0.07);
  return { subtotal: amount, fee, total: amount + fee };
}

const PLUS_MONTHLY_PHP = 99; // matches moneyConfig.plusMonthlyPhp in src/data/moneyDemo.ts

// Same rule as src/domain/pricing.ts pricedSubtotal.
function pricedSubtotal(amount: number | null | undefined, type: string, quantity: number) {
  if (type === "free" || amount == null || amount <= 0) return 0;
  return Math.round(amount) * Math.max(1, Math.round(quantity) || 1);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Checkout is missing server env." }, 500);
  const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: userData, error } = await userClient.auth.getUser();
  if (error || !userData.user) return json({ error: "Sign in required." }, 401);
  const body = await req.json().catch(() => ({} as Record<string, string>));
  const admin = createClient(url, service);
  const paymongo = Deno.env.get("PAYMONGO_SECRET_KEY");
  const xendit = Deno.env.get("XENDIT_SECRET_KEY");
  const provider = Deno.env.get("PAYMENTS_PROVIDER") === "xendit" ? "xendit" : "paymongo";

  if (body.confirmDemo === "true" || body.confirmDemo === true) {
    if (paymongo || xendit) return json({ error: "Demo confirm is only available when provider keys are absent." }, 400);
    // A simulated payment books real courts and seats, so it must be switched on on purpose
    // (for a test project only). Without this flag, any signed-in user could mark their own
    // payment paid on a live project that has no provider keys yet.
    if (Deno.env.get("ALLOW_SIMULATED_PAYMENTS") !== "true") {
      return json({ error: "Payments are not set up yet." }, 403);
    }
    const { data: payment } = await admin.from("payments").select("*").eq("id", body.paymentId).eq("user_id", userData.user.id).maybeSingle();
    if (!payment) return json({ error: "Checkout not found." }, 404);
    if (payment.status === "paid") return json({ payment, duplicate: true });
    if (payment.kind === "venue") {
      // The court hour is taken in one transaction before the payment is marked paid.
      const booked = await admin.rpc("confirm_court_booking", { p_payment_id: payment.id });
      if (booked.error) return json({ error: booked.error.message }, 409);
    }
    await admin.from("payment_events").insert({ provider_event_id: `demo:${payment.id}`, payment_id: payment.id, status: "paid" });
    await admin.from("payments").update({ status: "paid", channel: body.channel, simulated: true }).eq("id", payment.id);
    if (payment.kind === "session") {
      // A priced session only seats players with a paid payment; take the seat now.
      const seated = await admin.rpc("confirm_session_payment", { p_payment_id: payment.id });
      if (seated.error) return json({ error: seated.error.message }, 409);
    }
    return json({ payment: { ...payment, status: "paid" }, duplicate: false });
  }

  // Every price is read from the database (or a server constant). The client never sends an amount.
  let subtotal = 0;
  const quantity = Math.min(50, Math.max(1, Math.round(Number(body.quantity ?? 1)) || 1));
  let slotDay: string | null = null;
  let slotHour: number | null = null;
  if (body.kind === "venue") {
    // Court prices and availability come from the database, never from the client.
    const { data: venue } = await admin.from("venues").select("id, price_per_hour, pricing_type").eq("id", body.refId).maybeSingle();
    if (!venue) return json({ error: "That court is gone." }, 404);
    subtotal = venue.pricing_type === "free" ? 0 : Number(venue.price_per_hour) * quantity;
    slotDay = typeof body.slot?.day === "string" ? body.slot.day : null;
    slotHour = Number.isInteger(body.slot?.hour) ? body.slot.hour : null;
    if (body.quoteOnly !== true && body.quoteOnly !== "true") {
      if (!slotDay || slotHour === null) return json({ error: "Pick a day and a start time first." }, 400);
      const hours = venue.pricing_type === "per_hour" ? quantity : 1;
      const problem = await admin.rpc("court_slot_problem", { p_venue_id: venue.id, p_day: slotDay, p_hour: slotHour, p_hours: hours });
      if (problem.error) return json({ error: problem.error.message }, 400);
      if (problem.data) return json({ error: problem.data }, 409);
    }
  } else if (body.kind === "session") {
    const { data: event } = await admin.from("events").select("id, price_php, pricing_type").eq("id", body.refId).maybeSingle();
    if (!event) return json({ error: "That session is gone." }, 404);
    subtotal = pricedSubtotal(event.price_php, event.pricing_type ?? "free", quantity);
  } else if (body.kind === "ticket") {
    const { data: tier } = await admin.from("ticket_tiers").select("id, price_php").eq("id", body.refId).maybeSingle();
    if (!tier) return json({ error: "That ticket is gone." }, 404);
    subtotal = Number(tier.price_php) * quantity;
  } else if (body.kind === "plus") {
    subtotal = PLUS_MONTHLY_PHP;
  } else if (body.kind === "merch") {
    const { data: lines } = await admin.from("cart_items").select("slug, qty").eq("user_id", userData.user.id);
    const slugs = [...new Set((lines ?? []).map((line) => line.slug))];
    if (!slugs.length) return json({ error: "Your cart is empty." }, 400);
    const { data: products } = await admin.from("products").select("slug, price_php").in("slug", slugs);
    const prices = new Map((products ?? []).map((product) => [product.slug, Number(product.price_php)]));
    for (const line of lines ?? []) {
      const price = prices.get(line.slug);
      if (price === undefined) return json({ error: "Something in your cart is no longer sold." }, 409);
      subtotal += price * Number(line.qty);
    }
  } else {
    return json({ error: "Unknown checkout type." }, 400);
  }
  const priced = quote(subtotal);
  if (body.quoteOnly === true || body.quoteOnly === "true") {
    const free = body.kind === "plus" || body.kind === "merch";
    return json({ label: `MOVA ${body.kind}`, subtotal: priced.subtotal, fee: free ? 0 : priced.fee, total: free ? priced.subtotal : priced.total, simulated: true });
  }
  const inserted = await admin.from("payments").insert({
    user_id: userData.user.id,
    status: "pending",
    kind: body.kind,
    ref_id: body.refId,
    quantity,
    slot_day: slotDay,
    slot_hour: slotHour,
    subtotal: priced.subtotal,
    fee: body.kind === "plus" || body.kind === "merch" ? 0 : priced.fee,
    total: body.kind === "plus" || body.kind === "merch" ? priced.subtotal : priced.total,
    simulated: !paymongo && !xendit,
  }).select("*").single();
  if (inserted.error) return json({ error: inserted.error.message }, 400);
  if (!paymongo && !xendit) {
    return json({ ...inserted.data, label: body.kind, simulated: true });
  }
  const key = provider === "xendit" ? xendit : paymongo;
  if (!key) return json({ error: `Payments are set to ${provider}, but its secret key is missing.` }, 500);
  const payment = inserted.data;
  const charge = payment.total;
  const label = `MOVA ${body.kind}`;
  const returnUrl = Deno.env.get("PAYMENTS_RETURN_URL");
  // Each provider gets its own request shape, carrying the MOVA payment id so the webhook can match it.
  const response = provider === "xendit"
    ? await fetch("https://api.xendit.co/v2/invoices", {
      method: "POST",
      headers: { authorization: `Basic ${btoa(`${key}:`)}`, "content-type": "application/json" },
      body: JSON.stringify({
        external_id: payment.id,
        amount: charge,
        currency: "PHP",
        description: label,
        payment_methods: [body.channel === "maya" ? "PAYMAYA" : "GCASH"],
        ...(returnUrl ? { success_redirect_url: returnUrl, failure_redirect_url: returnUrl } : {}),
      }),
    })
    : await fetch("https://api.paymongo.com/v1/checkout_sessions", {
      method: "POST",
      headers: { authorization: `Basic ${btoa(`${key}:`)}`, "content-type": "application/json" },
      body: JSON.stringify({
        data: {
          attributes: {
            line_items: [{ amount: charge * 100, currency: "PHP", name: label, quantity: 1 }],
            payment_method_types: [body.channel === "maya" ? "paymaya" : "gcash"],
            description: label,
            reference_number: payment.id,
            metadata: { payment_id: payment.id },
            ...(returnUrl ? { success_url: returnUrl, cancel_url: returnUrl } : {}),
          },
        },
      }),
    });
  if (!response.ok) return json({ error: "The payment provider did not start a checkout. Try again." }, 502);
  const providerBody = await response.json().catch(() => ({}));
  return json({ ...inserted.data, provider: providerBody, simulated: false });
});
