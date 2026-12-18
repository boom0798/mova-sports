// Trusted Expo push sender. The service-role key is read from the function
// environment only. Duplicate idempotency keys do not send twice.
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";

type Delivery = "absent" | "pending" | "sent" | "failed";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function decide(optIn: boolean, token: string | null, delivery: Delivery, replay: boolean) {
  if (!optIn) return { action: "skip" as const, reason: "opted_out" };
  if (!token) return { action: "skip" as const, reason: "no_token" };
  if (delivery === "sent") return { action: "skip" as const, reason: "duplicate" };
  if (delivery === "pending") return { action: "skip" as const, reason: "inflight" };
  if (delivery === "failed" && !replay) return { action: "skip" as const, reason: "duplicate" };
  return { action: "send" as const, to: token };
}

async function sendOnce(
  admin: SupabaseClient,
  key: string,
  userId: string,
  notificationId: string | null,
  token: string,
  title: string,
  body: string,
) {
  const inserted = await admin.from("push_deliveries").insert({
    idempotency_key: key,
    user_id: userId,
    notification_id: notificationId,
    status: "pending",
  }).select("idempotency_key");
  if (inserted.error) {
    const existing = await admin.from("push_deliveries").select("status").eq("idempotency_key", key).maybeSingle();
    const status = existing.data?.status ?? "pending";
    if (status === "sent") return { action: "skip", reason: "duplicate" };
    return { action: "skip", reason: "inflight" };
  }

  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({ to: token, title, body, sound: "default", data: { idempotencyKey: key } }),
  });
  const ticket = await response.json().catch(() => ({}));
  const ok = response.ok;
  await admin.from("push_deliveries").update({
    status: ok ? "sent" : "failed",
    expo_ticket: ticket,
    updated_at: new Date().toISOString(),
  }).eq("idempotency_key", key);
  return ok ? { action: "send", to: token } : { action: "skip", reason: "failed" };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Push function is missing server env." }, 500);

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "Sign in required." }, 401);

  const body = await req.json().catch(() => ({} as { kind?: string; notificationId?: string; replay?: boolean }));
  const admin = createClient(url, service);
  const userId = userData.user.id;

  if (body.kind === "test") {
    const profile = await admin.from("profile_private").select("push_opt_in, expo_push_token").eq("user_id", userId).maybeSingle();
    const key = `test:${userId}:${new Date().toISOString().slice(0, 16)}`;
    const existing = await admin.from("notifications").select("id").eq("idempotency_key", key).maybeSingle();
    let notificationId = existing.data?.id ?? null;
    if (!notificationId) {
      const inserted = await admin.from("notifications").insert({
        user_id: userId,
        type: "test",
        title: "Test notification",
        body: "This is an in-app test from MOVA.",
        idempotency_key: key,
      }).select("id").single();
      if (inserted.error) return json({ error: inserted.error.message }, 400);
      notificationId = inserted.data.id;
    }
    const prior = await admin.from("push_deliveries").select("status").eq("idempotency_key", key).maybeSingle();
    const decision = decide(
      profile.data?.push_opt_in === true,
      profile.data?.expo_push_token ?? null,
      (prior.data?.status as Delivery | undefined) ?? "absent",
      body.replay === true,
    );
    if (decision.action !== "send") return json({ inApp: true, push: decision });
    const push = await sendOnce(admin, key, userId, notificationId, decision.to, "Test notification", "MOVA push test");
    return json({ inApp: true, push });
  }

  if (body.notificationId) {
    const note = await admin.from("notifications").select("*").eq("id", body.notificationId).maybeSingle();
    if (!note.data || note.data.user_id !== userId) return json({ error: "Not found." }, 404);
    const profile = await admin.from("profile_private").select("push_opt_in, expo_push_token").eq("user_id", userId).maybeSingle();
    const prior = await admin.from("push_deliveries").select("status").eq("idempotency_key", note.data.idempotency_key).maybeSingle();
    const decision = decide(
      profile.data?.push_opt_in === true,
      profile.data?.expo_push_token ?? null,
      (prior.data?.status as Delivery | undefined) ?? "absent",
      body.replay === true,
    );
    if (decision.action !== "send") return json({ push: decision });
    const push = await sendOnce(
      admin,
      note.data.idempotency_key,
      userId,
      note.data.id,
      decision.to,
      note.data.title,
      note.data.body,
    );
    return json({ push });
  }

  return json({ error: "Nothing to deliver." }, 400);
});
