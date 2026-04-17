// Superadmin creates admin or musahit users
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Yetkisiz");

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) throw new Error("Yetkisiz");

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Verify caller is superadmin
    const { data: roleRow } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id)
      .single();
    if (roleRow?.role !== "superadmin") throw new Error("Sadece Superadmin");

    const body = await req.json();
    const { username, password, full_name, role, assigned_school_id } = body as {
      username: string; password: string; full_name?: string;
      role: "admin" | "musahit"; assigned_school_id?: string | null;
    };

    if (!username || !password || !role) throw new Error("Eksik alan");
    if (!["admin", "musahit"].includes(role)) throw new Error("Geçersiz rol");

    const email = `${username.toLowerCase().trim()}@app.local`;

    const { data: created, error: cErr } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
    });
    if (cErr) throw cErr;
    const uid = created.user!.id;

    const { error: pErr } = await admin.from("profiles").insert({
      user_id: uid,
      username: username.toLowerCase().trim(),
      full_name: full_name ?? null,
      plain_password: password,
      assigned_school_id: assigned_school_id ?? null,
    });
    if (pErr) {
      await admin.auth.admin.deleteUser(uid);
      throw pErr;
    }

    const { error: rErr } = await admin.from("user_roles").insert({
      user_id: uid, role,
    });
    if (rErr) throw rErr;

    return new Response(JSON.stringify({ ok: true, user_id: uid }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e?.message ?? e) }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
