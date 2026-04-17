// Superadmin: any user. Self: own password.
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

    const { target_user_id, new_password } = await req.json();
    if (!new_password || new_password.length < 6) throw new Error("Şifre en az 6 karakter");

    const { data: roleRow } = await admin
      .from("user_roles").select("role").eq("user_id", userData.user.id).single();

    const targetId = target_user_id ?? userData.user.id;
    if (targetId !== userData.user.id && roleRow?.role !== "superadmin") {
      throw new Error("Yetkisiz");
    }

    const { error: uErr } = await admin.auth.admin.updateUserById(targetId, {
      password: new_password,
    });
    if (uErr) throw uErr;

    await admin.from("profiles").update({ plain_password: new_password }).eq("user_id", targetId);

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e?.message ?? e) }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
