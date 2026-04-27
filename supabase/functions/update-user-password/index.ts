// Superadmin: any user. Self: own password.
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

    const { target_user_id, new_password } = await req.json();
    if (!new_password || new_password.length < 6) throw new Error("Şifre en az 6 karakter");

    const { data: roleRow } = await admin
      .from("user_roles").select("role").eq("user_id", callerId).single();

    const targetId = target_user_id ?? callerId;
    if (targetId !== callerId && roleRow?.role !== "superadmin") {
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
    return new Response(JSON.stringify({ ok: false, error: String((e as any)?.message ?? e) }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
