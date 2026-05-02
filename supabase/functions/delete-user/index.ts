import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Yetkisiz");

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsErr } = await admin.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims) throw new Error("Yetkisiz");
    const callerId = claimsData.claims.sub as string;

    const { data: roleRow } = await admin
      .from("user_roles").select("role").eq("user_id", callerId).single();
    if (roleRow?.role !== "superadmin") throw new Error("Sadece Superadmin");

    const { target_user_id } = await req.json();
    if (!target_user_id) throw new Error("Eksik kullanıcı");

    // Pre-clean assignment tables (no FK cascade)
    await admin.from("il_admin_iller").delete().eq("user_id", target_user_id);
    await admin.from("musahit_sandik").delete().eq("user_id", target_user_id);
    await admin.from("musahit_yonetici_okul").delete().eq("user_id", target_user_id);
    await admin.from("user_roles").delete().eq("user_id", target_user_id);
    await admin.from("profiles").delete().eq("user_id", target_user_id);

    const { error } = await admin.auth.admin.deleteUser(target_user_id);
    if (error) throw error;

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String((e as any)?.message ?? e) }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
