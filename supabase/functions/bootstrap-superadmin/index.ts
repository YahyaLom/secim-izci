// Creates the initial superadmin if not present. Public endpoint, idempotent.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPER_EMAIL = "superadmin@app.local";
const SUPER_USERNAME = "superadmin";
const SUPER_PASSWORD = "superadmin123";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Check existing
    const { data: existing } = await admin
      .from("profiles")
      .select("id, user_id")
      .eq("username", SUPER_USERNAME)
      .maybeSingle();

    if (existing) {
      return new Response(JSON.stringify({ ok: true, created: false }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: SUPER_EMAIL,
      password: SUPER_PASSWORD,
      email_confirm: true,
    });
    if (createErr) throw createErr;

    const uid = created.user!.id;

    const { error: pErr } = await admin.from("profiles").insert({
      user_id: uid,
      username: SUPER_USERNAME,
      full_name: "Süper Yönetici",
      plain_password: SUPER_PASSWORD,
    });
    if (pErr) throw pErr;

    const { error: rErr } = await admin.from("user_roles").insert({
      user_id: uid,
      role: "superadmin",
    });
    if (rErr) throw rErr;

    return new Response(JSON.stringify({ ok: true, created: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String((e as any)?.message ?? e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
