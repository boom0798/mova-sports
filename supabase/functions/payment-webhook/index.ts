// Confirms a PayMongo or Xendit event once. The same provider event id is a no-op.
import { createClient } from "jsr:@supabase/supabase-js@2";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only." }, 405);
  const token = Deno.env.get("PAYMENTS_WEBHOOK_TOKEN");
  if (!token || req.headers.get("x-mova-webhook-token") !== token) return json({ error: "Unauthorized webhook." }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return json({ error: "Webhook is missing server env." }, 500);
  const body = await req.json().catch(() => ({} as Record<string, string>));
  const providerEventId = String(body.id ?? body.providerEventId ?? "");
  const paymentId = String(body.paymentId ?? "");
  const status = body.status === "refunded" ? "refunded" : "paid";
  if (!providerEventId || !paymentId) return json({ error: "Missing event." }, 400);
  const admin = createClient(url, service);
  const inserted = await admin.from("payment_events").insert({
    provider_event_id: providerEventId,
    payment_id: paymentId,
    status,
  });
  if (inserted.error) return json({ duplicate: true, applied: false });
  const { data: existing } = await admin.from("payments").select("status, kind").eq("id", paymentId).maybeSingle();
  if (!existing || existing.status === status || existing.status === "refunded") {
    return json({ duplicate: true, applied: false });
  }
  await admin.from("payments").update({ status }).eq("id", paymentId);
  if (status === "paid" && existing.kind === "venue") {
    // If the hour was taken while the player was paying, the booking is not made and the payment needs a refund.
    const booked = await admin.rpc("confirm_court_booking", { p_payment_id: paymentId });
    if (booked.error) return json({ duplicate: false, applied: true, booking: "failed", reason: booked.error.message });
  }
  return json({ duplicate: false, applied: true });
});
