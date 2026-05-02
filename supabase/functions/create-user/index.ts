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
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId)
      .single();
    if (roleRow?.role !== "superadmin") throw new Error("Sadece Superadmin");

    const body = await req.json();
    const { username, password, full_name, role, sandik_ids, okul_ids, il_ids } = body as {
      username: string; password: string; full_name?: string;
      role: "admin" | "il_admin" | "musahit" | "musahit_yonetici";
      sandik_ids?: string[];
      okul_ids?: string[];
      il_ids?: string[];
    };

    if (!username || !password || !role) throw new Error("Eksik alan");
    if (!["admin", "il_admin", "musahit", "musahit_yonetici"].includes(role)) throw new Error("Geçersiz rol");
    if (role === "musahit" && (!sandik_ids || sandik_ids.length === 0)) {
      throw new Error("Müşahit için en az bir sandık seçilmeli");
    }
    if (role === "musahit_yonetici" && (!okul_ids || okul_ids.length === 0)) {
      throw new Error("Müşahit yöneticisi için en az bir okul seçilmeli");
    }
    if (role === "il_admin" && (!il_ids || il_ids.length === 0)) {
      throw new Error("İl admini için en az bir il seçilmeli");
    }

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
    });
    if (pErr) {
      await admin.auth.admin.deleteUser(uid);
      throw pErr;
    }

    const { error: rErr } = await admin.from("user_roles").insert({
      user_id: uid, role,
    });
    if (rErr) throw rErr;

    if (role === "musahit" && sandik_ids && sandik_ids.length > 0) {
      // Bir sandık yalnızca tek müşahite atanabilir; otomatik devralma YOK.
      const { data: existing, error: chkErr } = await admin
        .from("musahit_sandik")
        .select("sandik_id, user_id, sandiklar(sandik_no)")
        .in("sandik_id", sandik_ids);
      if (chkErr) throw chkErr;
      if (existing && existing.length > 0) {
        // Kullanıcı oluşturuldu ama atama yapılamadı; oluşturulanı geri al.
        await admin.from("user_roles").delete().eq("user_id", uid);
        await admin.from("profiles").delete().eq("user_id", uid);
        await admin.auth.admin.deleteUser(uid);
        const nos = existing.map((r: any) => `#${r.sandiklar?.sandik_no ?? r.sandik_id}`).join(", ");
        throw new Error(`Şu sandık(lar) zaten başka bir müşahite atanmış: ${nos}. Önce mevcut atamayı kaldırın.`);
      }
      const rows = sandik_ids.map((sid) => ({ user_id: uid, sandik_id: sid }));
      const { error: aErr } = await admin.from("musahit_sandik").insert(rows);
      if (aErr) throw aErr;
    }

    if (role === "musahit_yonetici" && okul_ids && okul_ids.length > 0) {
      const rows = okul_ids.map((oid) => ({ user_id: uid, okul_id: oid }));
      const { error: aErr } = await admin.from("musahit_yonetici_okul").insert(rows);
      if (aErr) {
        await admin.from("user_roles").delete().eq("user_id", uid);
        await admin.from("profiles").delete().eq("user_id", uid);
        await admin.auth.admin.deleteUser(uid);
        throw aErr;
      }
    }

    if (role === "il_admin" && il_ids && il_ids.length > 0) {
      const rows = il_ids.map((iid) => ({ user_id: uid, il_id: iid }));
      const { error: aErr } = await admin.from("il_admin_iller").insert(rows);
      if (aErr) {
        await admin.from("user_roles").delete().eq("user_id", uid);
        await admin.from("profiles").delete().eq("user_id", uid);
        await admin.auth.admin.deleteUser(uid);
        throw aErr;
      }
    }

    return new Response(JSON.stringify({ ok: true, user_id: uid }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String((e as any)?.message ?? e) }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
