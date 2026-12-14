// Deletes the signed-in user. The service-role key stays in the function env.
import { createClient } from "jsr:@supabase/supabase-js@2";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Delete function is missing server env." }, 500);

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return json({ error: "Sign in required." }, 401);

  const admin = createClient(url, service);
  const purged = await admin.rpc("delete_user_data", { p_user: data.user.id });
  if (purged.error) return json({ error: purged.error.message }, 400);
  const removed = await admin.auth.admin.deleteUser(data.user.id);
  if (removed.error) return json({ error: removed.error.message }, 400);
  return json({ deleted: true });
});
