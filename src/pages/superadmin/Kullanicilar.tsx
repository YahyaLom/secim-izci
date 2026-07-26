import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Eye, EyeOff, Lock, Plus, RotateCcw, Trash2, Search, Building2, MapPin } from "lucide-react";
import { InfoPanel } from "@/components/InfoPanel";

type AppRoleClient = "superadmin" | "admin" | "il_admin" | "musahit" | "musahit_yonetici";

interface Profile {
  id: string; user_id: string; username: string; full_name: string | null;
  login_count: number; is_locked: boolean; plain_password: string | null;
}
interface RoleRow { user_id: string; role: AppRoleClient; }
interface SandikFlat {
  id: string; sandik_no: string; okul_ad: string; ilce_ad: string; il_ad: string; il_id: string; ilce_id: string; okul_id: string;
}
interface OkulFlat {
  id: string; ad: string; ilce_id: string; ilce_ad: string; il_id: string; il_ad: string;
}
interface IlRow { id: string; ad: string; }

const Kullanicilar = () => {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [roles, setRoles] = useState<Record<string, AppRoleClient>>({});
  const [sandiklar, setSandiklar] = useState<SandikFlat[]>([]);
  const [okullar, setOkullar] = useState<OkulFlat[]>([]);
  const [musahitSandik, setMusahitSandik] = useState<Record<string, string[]>>({});
  const [yoneticiOkul, setYoneticiOkul] = useState<Record<string, string[]>>({});
  const [iller, setIller] = useState<IlRow[]>([]);
  const [ilAdminIller, setIlAdminIller] = useState<Record<string, string[]>>({});
  const [showPwd, setShowPwd] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"musahit" | "yonetici" | "admin" | "il_admin" | "atamalar">("musahit");
  const [form, setForm] = useState({
    username: "", password: "", full_name: "",
    role: "musahit" as Exclude<AppRoleClient, "superadmin">,
    sandik_ids: [] as string[],
    okul_ids: [] as string[],
    il_ids: [] as string[],
    fIl: "", fIlce: "", fOkul: "",
    sandikSearch: "",
    okulSearch: "",
    ilSearch: "",
  });
  const [pwdOpen, setPwdOpen] = useState<string | null>(null);
  const [newPwd, setNewPwd] = useState("");

  const load = async () => {
    const [{ data: p }, { data: r }, { data: s }, { data: o }, { data: ms }, { data: myo }, { data: il }, { data: iai }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("sandiklar").select("id, sandik_no, okul_id, okullar(id, ad, ilce_id, ilceler(id, ad, il_id, iller(id, ad)))").order("sandik_no"),
      supabase.from("okullar").select("id, ad, ilce_id, ilceler(id, ad, il_id, iller(id, ad))"),
      supabase.from("musahit_sandik").select("user_id, sandik_id"),
      supabase.from("musahit_yonetici_okul").select("user_id, okul_id"),
      supabase.from("iller").select("id, ad").order("ad"),
      supabase.from("il_admin_iller").select("user_id, il_id"),
    ]);
    setProfiles((p ?? []) as any);
    const map: Record<string, AppRoleClient> = {};
    (r as RoleRow[] | null)?.forEach((row) => { map[row.user_id] = row.role; });
    setRoles(map);
    const flat: SandikFlat[] = (s as any[] | null)?.map((x) => ({
      id: x.id, sandik_no: x.sandik_no, okul_id: x.okul_id,
      okul_ad: x.okullar?.ad ?? "",
      ilce_id: x.okullar?.ilce_id ?? "", ilce_ad: x.okullar?.ilceler?.ad ?? "",
      il_id: x.okullar?.ilceler?.il_id ?? "", il_ad: x.okullar?.ilceler?.iller?.ad ?? "",
    })) ?? [];
    setSandiklar(flat);
    const okFlat: OkulFlat[] = (o as any[] | null)?.map((x) => ({
      id: x.id, ad: x.ad,
      ilce_id: x.ilce_id, ilce_ad: x.ilceler?.ad ?? "",
      il_id: x.ilceler?.il_id ?? "", il_ad: x.ilceler?.iller?.ad ?? "",
    })) ?? [];
    okFlat.sort((a, b) => `${a.il_ad}${a.ilce_ad}${a.ad}`.localeCompare(`${b.il_ad}${b.ilce_ad}${b.ad}`, "tr"));
    setOkullar(okFlat);
    const msMap: Record<string, string[]> = {};
    (ms ?? []).forEach((row: any) => { (msMap[row.user_id] = msMap[row.user_id] || []).push(row.sandik_id); });
    setMusahitSandik(msMap);
    const myoMap: Record<string, string[]> = {};
    (myo ?? []).forEach((row: any) => { (myoMap[row.user_id] = myoMap[row.user_id] || []).push(row.okul_id); });
    setYoneticiOkul(myoMap);
    setIller((il ?? []) as any);
    const iaiMap: Record<string, string[]> = {};
    (iai ?? []).forEach((row: any) => { (iaiMap[row.user_id] = iaiMap[row.user_id] || []).push(row.il_id); });
    setIlAdminIller(iaiMap);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.username || !form.password) return toast.error("Kullanıcı adı ve şifre zorunlu");
    if (form.role === "musahit" && form.sandik_ids.length === 0) return toast.error("En az bir sandık seçilmeli");
    if (form.role === "musahit_yonetici" && form.okul_ids.length === 0) return toast.error("En az bir okul seçilmeli");
    if (form.role === "il_admin" && form.il_ids.length === 0) return toast.error("En az bir il seçilmeli");
    const { data, error } = await supabase.functions.invoke("create-user", {
      body: {
        username: form.username, password: form.password, full_name: form.full_name,
        role: form.role,
        sandik_ids: form.role === "musahit" ? form.sandik_ids : [],
        okul_ids: form.role === "musahit_yonetici" ? form.okul_ids : [],
        il_ids: form.role === "il_admin" ? form.il_ids : [],
      },
    });
    if (error || !data?.ok) return toast.error(data?.error || error?.message || "Hata");
    toast.success("Kullanıcı oluşturuldu");
    setOpen(false);
    resetForm();
    load();
  };

  const resetForm = () => setForm({
    username: "", password: "", full_name: "",
    role: tab === "admin" ? "admin" : tab === "il_admin" ? "il_admin" : tab === "yonetici" ? "musahit_yonetici" : "musahit",
    sandik_ids: [], okul_ids: [], il_ids: [],
    fIl: "", fIlce: "", fOkul: "", sandikSearch: "", okulSearch: "", ilSearch: "",
  });

  const remove = async (uid: string) => {
    if (!confirm("Kullanıcı silinsin mi?")) return;
    const { data, error } = await supabase.functions.invoke("delete-user", { body: { target_user_id: uid } });
    if (error || !data?.ok) return toast.error(data?.error || error?.message || "Hata");
    toast.success("Silindi"); load();
  };

  const resetLogin = async (uid: string) => {
    const { data, error } = await supabase.functions.invoke("reset-login-count", { body: { target_user_id: uid } });
    if (error || !data?.ok) return toast.error(data?.error || error?.message || "Hata");
    toast.success("Giriş sayacı sıfırlandı"); load();
  };

  const saveNewPwd = async () => {
    if (!newPwd || newPwd.length < 6) return toast.error("Şifre en az 6 karakter");
    const { data, error } = await supabase.functions.invoke("update-user-password", {
      body: { target_user_id: pwdOpen, new_password: newPwd },
    });
    if (error || !data?.ok) return toast.error(data?.error || error?.message || "Hata");
    toast.success("Şifre güncellendi");
    setPwdOpen(null); setNewPwd(""); load();
  };

  // Müşahit sandık atamaları (otomatik devralma YOK)
  const updateSandikAssignments = async (uid: string, newIds: string[]) => {
    const current = new Set(musahitSandik[uid] ?? []);
    const next = new Set(newIds);
    const toAdd = [...next].filter((x) => !current.has(x));
    const toRemove = [...current].filter((x) => !next.has(x));
    if (toAdd.length) {
      const conflicts = toAdd.filter((sid) => {
        for (const [otherUid, list] of Object.entries(musahitSandik)) {
          if (otherUid !== uid && list.includes(sid)) return true;
        }
        return false;
      });
      if (conflicts.length) {
        const nos = conflicts.map((sid) => sandiklar.find((x) => x.id === sid))
          .map((s) => s ? `#${s.sandik_no}` : "?").join(", ");
        return toast.error(`Şu sandık(lar) zaten başka bir müşahite atanmış: ${nos}.`);
      }
      const { error } = await supabase.from("musahit_sandik").insert(toAdd.map((sid) => ({ user_id: uid, sandik_id: sid })));
      if (error) return toast.error(error.message);
    }
    if (toRemove.length) {
      const { error } = await supabase.from("musahit_sandik").delete().eq("user_id", uid).in("sandik_id", toRemove);
      if (error) return toast.error(error.message);
    }
    toast.success("Sandık atamaları güncellendi");
    load();
  };

  // Yönetici okul atamaları (aynı okul birden fazla yöneticide olabilir)
  const updateOkulAssignments = async (uid: string, newIds: string[]) => {
    const current = new Set(yoneticiOkul[uid] ?? []);
    const next = new Set(newIds);
    const toAdd = [...next].filter((x) => !current.has(x));
    const toRemove = [...current].filter((x) => !next.has(x));
    if (toAdd.length) {
      const { error } = await supabase.from("musahit_yonetici_okul").insert(toAdd.map((oid) => ({ user_id: uid, okul_id: oid })));
      if (error) return toast.error(error.message);
    }
    if (toRemove.length) {
      const { error } = await supabase.from("musahit_yonetici_okul").delete().eq("user_id", uid).in("okul_id", toRemove);
      if (error) return toast.error(error.message);
    }
    toast.success("Okul atamaları güncellendi");
    load();
  };

  // İl admini il atamaları (aynı il birden fazla il_admin'e atanabilir)
  const updateIlAdminAssignments = async (uid: string, newIds: string[]) => {
    const current = new Set(ilAdminIller[uid] ?? []);
    const next = new Set(newIds);
    const toAdd = [...next].filter((x) => !current.has(x));
    const toRemove = [...current].filter((x) => !next.has(x));
    if (toAdd.length) {
      const { error } = await supabase.from("il_admin_iller").insert(toAdd.map((iid) => ({ user_id: uid, il_id: iid })));
      if (error) return toast.error(error.message);
    }
    if (toRemove.length) {
      const { error } = await supabase.from("il_admin_iller").delete().eq("user_id", uid).in("il_id", toRemove);
      if (error) return toast.error(error.message);
    }
    toast.success("İl atamaları güncellendi");
    load();
  };

  // ===== Filtreler (sandık seçimi için) =====
  const ilOptions = useMemo(() => {
    const m = new Map<string, string>();
    sandiklar.forEach((s) => m.set(s.il_id, s.il_ad));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], "tr"));
  }, [sandiklar]);
  const ilceOptions = useMemo(() => {
    const m = new Map<string, string>();
    sandiklar.filter((s) => !form.fIl || s.il_id === form.fIl).forEach((s) => m.set(s.ilce_id, s.ilce_ad));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], "tr"));
  }, [sandiklar, form.fIl]);
  const okulFilterOptions = useMemo(() => {
    const m = new Map<string, string>();
    sandiklar.filter((s) => (!form.fIl || s.il_id === form.fIl) && (!form.fIlce || s.ilce_id === form.fIlce)).forEach((s) => m.set(s.okul_id, s.okul_ad));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], "tr"));
  }, [sandiklar, form.fIl, form.fIlce]);

  const sandikOptions = useMemo(() => {
    return sandiklar.filter((s) => {
      if (form.fIl && s.il_id !== form.fIl) return false;
      if (form.fIlce && s.ilce_id !== form.fIlce) return false;
      if (form.fOkul && s.okul_id !== form.fOkul) return false;
      if (form.sandikSearch) {
        const q = form.sandikSearch.toLocaleLowerCase("tr");
        return s.sandik_no.toLocaleLowerCase("tr").includes(q) || s.okul_ad.toLocaleLowerCase("tr").includes(q);
      }
      return true;
    }).slice(0, 200);
  }, [sandiklar, form.fIl, form.fIlce, form.fOkul, form.sandikSearch]);

  // Okul listesi (yönetici ataması için)
  const okulOptionsForCreate = useMemo(() => {
    return okullar.filter((o) => {
      if (form.fIl && o.il_id !== form.fIl) return false;
      if (form.fIlce && o.ilce_id !== form.fIlce) return false;
      if (form.okulSearch) {
        const q = form.okulSearch.toLocaleLowerCase("tr");
        return o.ad.toLocaleLowerCase("tr").includes(q) || o.ilce_ad.toLocaleLowerCase("tr").includes(q) || o.il_ad.toLocaleLowerCase("tr").includes(q);
      }
      return true;
    }).slice(0, 300);
  }, [okullar, form.fIl, form.fIlce, form.okulSearch]);

  const visibleProfiles = profiles.filter((p) => roles[p.user_id] !== "superadmin");
  const adminList = visibleProfiles.filter((p) => roles[p.user_id] === "admin");
  const musahitList = visibleProfiles.filter((p) => roles[p.user_id] === "musahit");
  const yoneticiList = visibleProfiles.filter((p) => roles[p.user_id] === "musahit_yonetici");
  const ilAdminList = visibleProfiles.filter((p) => roles[p.user_id] === "il_admin");

  const sandikLabel = (id: string) => {
    const s = sandiklar.find((x) => x.id === id);
    return s ? `${s.il_ad}/${s.ilce_ad}/${s.okul_ad} • #${s.sandik_no}` : id;
  };
  const okulLabel = (id: string) => {
    const o = okullar.find((x) => x.id === id);
    return o ? `${o.il_ad}/${o.ilce_ad}/${o.ad}` : id;
  };
  const ilLabel = (id: string) => iller.find((x) => x.id === id)?.ad ?? id;

  const renderUserCard = (p: Profile) => {
    const r = roles[p.user_id];
    const assignedSandiklar = musahitSandik[p.user_id] ?? [];
    const assignedOkullar = yoneticiOkul[p.user_id] ?? [];
    const assignedIller = ilAdminIller[p.user_id] ?? [];
    const sandikCountForYonetici = assignedOkullar.reduce((sum, oid) => sum + sandiklar.filter((s) => s.okul_id === oid).length, 0);
    const roleLabel = r === "admin" ? "Admin" : r === "il_admin" ? "İl Admini" : r === "musahit_yonetici" ? "Müşahit Yöneticisi" : "Müşahit";
    const roleVariant = r === "admin" ? "default" : r === "il_admin" ? "default" : r === "musahit_yonetici" ? "default" : "secondary";

    return (
      <Card key={p.id}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                <span className="truncate">{p.full_name || p.username}</span>
                <Badge variant={roleVariant as any}>{roleLabel}</Badge>
                {p.is_locked && <Badge variant="destructive"><Lock className="w-3 h-3 mr-1" /> Kilitli</Badge>}
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">@{p.username}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0 space-y-2 text-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-muted-foreground">Şifre:</span>
            <code className="bg-muted px-2 py-0.5 rounded font-mono break-all">{showPwd[p.user_id] ? (p.plain_password ?? "—") : "••••••"}</code>
            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setShowPwd((s) => ({ ...s, [p.user_id]: !s[p.user_id] }))}>
              {showPwd[p.user_id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            </Button>
          </div>
          {r === "musahit" && (
            <>
              <p><span className="text-muted-foreground">Atanan Sandık ({assignedSandiklar.length}): </span></p>
              {assignedSandiklar.length > 0 ? (
                <ul className="text-xs space-y-1 max-h-32 overflow-auto bg-muted/50 rounded p-2">
                  {assignedSandiklar.map((sid) => <li key={sid}>{sandikLabel(sid)}</li>)}
                </ul>
              ) : <p className="text-xs text-muted-foreground">Atanmış sandık yok.</p>}
              <p><span className="text-muted-foreground">Giriş Sayısı: </span>{p.login_count}</p>
            </>
          )}
          {r === "musahit_yonetici" && (
            <>
              <p><span className="text-muted-foreground">Sorumlu Okul ({assignedOkullar.length}) — toplam {sandikCountForYonetici} sandık: </span></p>
              {assignedOkullar.length > 0 ? (
                <ul className="text-xs space-y-1 max-h-32 overflow-auto bg-muted/50 rounded p-2">
                  {assignedOkullar.map((oid) => {
                    const cnt = sandiklar.filter((s) => s.okul_id === oid).length;
                    return <li key={oid}>{okulLabel(oid)} <span className="text-muted-foreground">({cnt} sandık)</span></li>;
                  })}
                </ul>
              ) : <p className="text-xs text-muted-foreground">Atanmış okul yok.</p>}
              <p><span className="text-muted-foreground">Giriş Sayısı: </span>{p.login_count}</p>
            </>
          )}
          {r === "il_admin" && (
            <>
              <p><span className="text-muted-foreground">Atanmış İller ({assignedIller.length}): </span></p>
              {assignedIller.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {assignedIller.map((iid) => <Badge key={iid} variant="outline" className="text-xs">{ilLabel(iid)}</Badge>)}
                </div>
              ) : <p className="text-xs text-muted-foreground">Atanmış il yok.</p>}
              <p><span className="text-muted-foreground">Giriş Sayısı: </span>{p.login_count}</p>
            </>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <Button size="sm" variant="outline" onClick={() => { setPwdOpen(p.user_id); setNewPwd(""); }}>Şifre Değiştir</Button>
            {(r === "musahit" || r === "musahit_yonetici" || r === "il_admin") && (
              <Button size="sm" variant="outline" onClick={() => resetLogin(p.user_id)}><RotateCcw className="w-3 h-3 mr-1" /> Sayacı Sıfırla</Button>
            )}
            {r === "musahit" && (
              <SandikAssignDialog uid={p.user_id} current={assignedSandiklar} sandiklar={sandiklar} onSave={(ids) => updateSandikAssignments(p.user_id, ids)} />
            )}
            {r === "musahit_yonetici" && (
              <OkulAssignDialog uid={p.user_id} current={assignedOkullar} okullar={okullar} onSave={(ids) => updateOkulAssignments(p.user_id, ids)} />
            )}
            {r === "il_admin" && (
              <IlAssignDialog uid={p.user_id} current={assignedIller} iller={iller} onSave={(ids) => updateIlAdminAssignments(p.user_id, ids)} />
            )}
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(p.user_id)}><Trash2 className="w-3 h-3 mr-1" /> Sil</Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      <InfoPanel title="Kullanıcılar sayfası — roller ve alanlar">
        <p>Sistemde 4 kullanıcı rolü vardır:</p>
        <ul>
          <li><strong>Admin:</strong> Salt görüntüleme. Tüm illerin sonuçlarını, haritaları ve kıyaslama panelini görür; veri değiştiremez.</li>
          <li><strong>İl Admini:</strong> Yalnızca kendisine atanmış <strong>il/iller</strong> için detaylı sonuçları görür. Türkiye geneli özeti ve harita renklerini görür, ama atanmadığı illerin detayına giremez.</li>
          <li><strong>Müşahit:</strong> Kendisine atanan bir veya daha fazla <strong>sandığa</strong> oy girişi yapar. Aynı sandığa iki müşahit atanabilir (çapraz doğrulama).</li>
          <li><strong>Müşahit Yöneticisi:</strong> Kendisine atanan <strong>okul(lar)</strong>daki tüm sandıklara oy girip düzenleyebilir.</li>
        </ul>
        <p>
          <strong>Kullanıcı adı</strong> giriş için kullanılır (küçük harf).
          <strong>Şifre</strong> en az 6 karakterdir. <strong>Ad Soyad</strong> arayüzde görünen isimdir.
          Kullanıcıyı silmek, ona ait rol ve atamaları da kaldırır (girdiği oylar sandıkta kalır).
        </p>
      </InfoPanel>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl sm:text-2xl font-semibold">Kullanıcılar</h2>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
          <DialogTrigger asChild>
            <Button onClick={() => setForm((f) => ({ ...f, role: tab === "admin" ? "admin" : tab === "yonetici" ? "musahit_yonetici" : "musahit" }))}>
              <Plus className="w-4 h-4 mr-1" /> Yeni Kullanıcı
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Yeni Kullanıcı</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Rol</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as any, sandik_ids: [], okul_ids: [] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin (Salt Görüntüleme)</SelectItem>
                    <SelectItem value="il_admin">İl Admini (Belirli İller)</SelectItem>
                    <SelectItem value="musahit">Müşahit (Tek Sandık)</SelectItem>
                    <SelectItem value="musahit_yonetici">Müşahit Yöneticisi (Okul)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div><Label>Kullanıcı Adı</Label><Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} /></div>
                <div><Label>Şifre</Label><Input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="En az 6 karakter" /></div>
              </div>
              <div><Label>Ad Soyad</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>

              {form.role === "musahit" && (
                <div className="space-y-2 border-t pt-3">
                  <Label className="text-sm font-semibold">Atanacak Sandık(lar)</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Select value={form.fIl || "_"} onValueChange={(v) => setForm({ ...form, fIl: v === "_" ? "" : v, fIlce: "", fOkul: "" })}>
                      <SelectTrigger><SelectValue placeholder="İl" /></SelectTrigger>
                      <SelectContent className="max-h-60"><SelectItem value="_">Tüm İller</SelectItem>
                        {ilOptions.map(([id, ad]) => <SelectItem key={id} value={id}>{ad}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={form.fIlce || "_"} onValueChange={(v) => setForm({ ...form, fIlce: v === "_" ? "" : v, fOkul: "" })} disabled={!form.fIl}>
                      <SelectTrigger><SelectValue placeholder="İlçe" /></SelectTrigger>
                      <SelectContent className="max-h-60"><SelectItem value="_">Tüm İlçeler</SelectItem>
                        {ilceOptions.map(([id, ad]) => <SelectItem key={id} value={id}>{ad}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={form.fOkul || "_"} onValueChange={(v) => setForm({ ...form, fOkul: v === "_" ? "" : v })} disabled={!form.fIlce}>
                      <SelectTrigger><SelectValue placeholder="Okul" /></SelectTrigger>
                      <SelectContent className="max-h-60"><SelectItem value="_">Tüm Okullar</SelectItem>
                        {okulFilterOptions.map(([id, ad]) => <SelectItem key={id} value={id}>{ad}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input className="pl-8" placeholder="Sandık no veya okul ara..." value={form.sandikSearch} onChange={(e) => setForm({ ...form, sandikSearch: e.target.value })} />
                  </div>
                  <div className="border rounded-lg max-h-56 overflow-y-auto divide-y">
                    {sandikOptions.length === 0 ? (
                      <p className="p-3 text-xs text-muted-foreground">Eşleşen sandık yok.</p>
                    ) : sandikOptions.map((s) => {
                      const checked = form.sandik_ids.includes(s.id);
                      return (
                        <label key={s.id} className="flex items-center gap-2 p-2 cursor-pointer hover:bg-muted text-sm">
                          <Checkbox checked={checked} onCheckedChange={(v) => {
                            const ids = v ? [...form.sandik_ids, s.id] : form.sandik_ids.filter((x) => x !== s.id);
                            setForm({ ...form, sandik_ids: ids });
                          }} />
                          <span className="flex-1 truncate">{s.il_ad}/{s.ilce_ad}/{s.okul_ad}</span>
                          <span className="font-mono text-xs">#{s.sandik_no}</span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">{form.sandik_ids.length} sandık seçildi.</p>
                </div>
              )}

              {form.role === "musahit_yonetici" && (
                <div className="space-y-2 border-t pt-3">
                  <Label className="text-sm font-semibold">Sorumlu Olunacak Okul(lar)</Label>
                  <p className="text-xs text-muted-foreground">Yönetici, atanan okullardaki <b>tüm sandıkların</b> oylarını görüntüleyip düzenleyebilir.</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Select value={form.fIl || "_"} onValueChange={(v) => setForm({ ...form, fIl: v === "_" ? "" : v, fIlce: "" })}>
                      <SelectTrigger><SelectValue placeholder="İl" /></SelectTrigger>
                      <SelectContent className="max-h-60"><SelectItem value="_">Tüm İller</SelectItem>
                        {ilOptions.map(([id, ad]) => <SelectItem key={id} value={id}>{ad}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Select value={form.fIlce || "_"} onValueChange={(v) => setForm({ ...form, fIlce: v === "_" ? "" : v })} disabled={!form.fIl}>
                      <SelectTrigger><SelectValue placeholder="İlçe" /></SelectTrigger>
                      <SelectContent className="max-h-60"><SelectItem value="_">Tüm İlçeler</SelectItem>
                        {ilceOptions.map(([id, ad]) => <SelectItem key={id} value={id}>{ad}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input className="pl-8" placeholder="Okul, ilçe veya il ara..." value={form.okulSearch} onChange={(e) => setForm({ ...form, okulSearch: e.target.value })} />
                  </div>
                  <div className="border rounded-lg max-h-56 overflow-y-auto divide-y">
                    {okulOptionsForCreate.length === 0 ? (
                      <p className="p-3 text-xs text-muted-foreground">Eşleşen okul yok.</p>
                    ) : okulOptionsForCreate.map((o) => {
                      const checked = form.okul_ids.includes(o.id);
                      const sandikCnt = sandiklar.filter((s) => s.okul_id === o.id).length;
                      return (
                        <label key={o.id} className="flex items-center gap-2 p-2 cursor-pointer hover:bg-muted text-sm">
                          <Checkbox checked={checked} onCheckedChange={(v) => {
                            const ids = v ? [...form.okul_ids, o.id] : form.okul_ids.filter((x) => x !== o.id);
                            setForm({ ...form, okul_ids: ids });
                          }} />
                          <span className="flex-1 truncate">{o.il_ad}/{o.ilce_ad}/{o.ad}</span>
                          <Badge variant="outline" className="text-[10px]">{sandikCnt} sandık</Badge>
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">{form.okul_ids.length} okul seçildi.</p>
                </div>
              )}

              {form.role === "il_admin" && (
                <div className="space-y-2 border-t pt-3">
                  <Label className="text-sm font-semibold">Atanacak İl(ler)</Label>
                  <p className="text-xs text-muted-foreground">İl admini, Türkiye geneli özet ve haritayı görür; ancak sadece atanan illerin detaylarına erişebilir.</p>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input className="pl-8" placeholder="İl ara..." value={form.ilSearch} onChange={(e) => setForm({ ...form, ilSearch: e.target.value })} />
                  </div>
                  <div className="border rounded-lg max-h-56 overflow-y-auto divide-y">
                    {iller.filter((i) => !form.ilSearch || i.ad.toLocaleLowerCase("tr").includes(form.ilSearch.toLocaleLowerCase("tr"))).map((i) => {
                      const checked = form.il_ids.includes(i.id);
                      return (
                        <label key={i.id} className="flex items-center gap-2 p-2 cursor-pointer hover:bg-muted text-sm">
                          <Checkbox checked={checked} onCheckedChange={(v) => {
                            const ids = v ? [...form.il_ids, i.id] : form.il_ids.filter((x) => x !== i.id);
                            setForm({ ...form, il_ids: ids });
                          }} />
                          <span className="flex-1 truncate">{i.ad}</span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">{form.il_ids.length} il seçildi.</p>
                </div>
              )}
            </div>
            <DialogFooter><Button onClick={create}>Oluştur</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 max-w-4xl h-auto">
          <TabsTrigger value="musahit" className="text-xs sm:text-sm py-2">Müşahitler ({musahitList.length})</TabsTrigger>
          <TabsTrigger value="yonetici" className="text-xs sm:text-sm py-2">Yöneticiler ({yoneticiList.length})</TabsTrigger>
          <TabsTrigger value="admin" className="text-xs sm:text-sm py-2">Adminler ({adminList.length})</TabsTrigger>
          <TabsTrigger value="il_admin" className="text-xs sm:text-sm py-2">İl Adminleri ({ilAdminList.length})</TabsTrigger>
          <TabsTrigger value="atamalar" className="text-xs sm:text-sm py-2">Atamalar</TabsTrigger>
        </TabsList>
        <TabsContent value="musahit" className="space-y-3 mt-4">
          {musahitList.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz müşahit yok.</CardContent></Card>
          ) : musahitList.map(renderUserCard)}
        </TabsContent>
        <TabsContent value="yonetici" className="space-y-3 mt-4">
          {yoneticiList.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz müşahit yöneticisi yok.</CardContent></Card>
          ) : yoneticiList.map(renderUserCard)}
        </TabsContent>
        <TabsContent value="admin" className="space-y-3 mt-4">
          {adminList.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz admin yok.</CardContent></Card>
          ) : adminList.map(renderUserCard)}
        </TabsContent>
        <TabsContent value="il_admin" className="space-y-3 mt-4">
          {ilAdminList.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz il admini yok.</CardContent></Card>
          ) : ilAdminList.map(renderUserCard)}
        </TabsContent>
        <TabsContent value="atamalar" className="mt-4 space-y-4">
          <SandikAtamalarView
            sandiklar={sandiklar} musahitSandik={musahitSandik} profiles={profiles}
            onUnassign={async (uid, sid) => {
              if (!confirm("Bu sandık ataması kaldırılsın mı?")) return;
              const { error } = await supabase.from("musahit_sandik").delete().eq("user_id", uid).eq("sandik_id", sid);
              if (error) return toast.error(error.message);
              toast.success("Atama kaldırıldı"); load();
            }}
          />
          <OkulAtamalarView
            okullar={okullar} sandiklar={sandiklar} yoneticiOkul={yoneticiOkul} profiles={profiles}
            onUnassign={async (uid, oid) => {
              if (!confirm("Bu okul ataması kaldırılsın mı?")) return;
              const { error } = await supabase.from("musahit_yonetici_okul").delete().eq("user_id", uid).eq("okul_id", oid);
              if (error) return toast.error(error.message);
              toast.success("Atama kaldırıldı"); load();
            }}
          />
        </TabsContent>
      </Tabs>

      <Dialog open={!!pwdOpen} onOpenChange={(v) => !v && setPwdOpen(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Yeni Şifre</DialogTitle></DialogHeader>
          <Input type="text" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="En az 6 karakter" />
          <DialogFooter><Button onClick={saveNewPwd}>Kaydet</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// ============= Sandık Atama Dialog (Müşahit) =============
const SandikAssignDialog = ({ uid, current, sandiklar, onSave }: {
  uid: string; current: string[]; sandiklar: SandikFlat[]; onSave: (ids: string[]) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>(current);
  const [search, setSearch] = useState("");
  useEffect(() => { if (open) setIds(current); }, [open, current]);
  const filtered = useMemo(() => {
    if (!search) return sandiklar.slice(0, 300);
    const q = search.toLocaleLowerCase("tr");
    return sandiklar.filter((s) =>
      [s.sandik_no, s.okul_ad, s.ilce_ad, s.il_ad].some((x) => x.toLocaleLowerCase("tr").includes(q))
    ).slice(0, 300);
  }, [sandiklar, search]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">Sandık Ata</Button></DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Sandık Atamaları</DialogTitle></DialogHeader>
        <Input placeholder="Ara..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="border rounded max-h-72 overflow-y-auto divide-y">
          {filtered.map((s) => {
            const checked = ids.includes(s.id);
            return (
              <label key={s.id} className="flex items-center gap-2 p-2 text-sm cursor-pointer hover:bg-muted">
                <Checkbox checked={checked} onCheckedChange={(v) => setIds(v ? [...ids, s.id] : ids.filter((x) => x !== s.id))} />
                <span className="flex-1 truncate">{s.il_ad}/{s.ilce_ad}/{s.okul_ad}</span>
                <span className="font-mono text-xs">#{s.sandik_no}</span>
              </label>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">{ids.length} sandık seçili.</p>
        <DialogFooter><Button onClick={() => { onSave(ids); setOpen(false); }}>Kaydet</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ============= Okul Atama Dialog (Yönetici) =============
const OkulAssignDialog = ({ uid, current, okullar, onSave }: {
  uid: string; current: string[]; okullar: OkulFlat[]; onSave: (ids: string[]) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>(current);
  const [search, setSearch] = useState("");
  useEffect(() => { if (open) setIds(current); }, [open, current]);
  const filtered = useMemo(() => {
    if (!search) return okullar.slice(0, 300);
    const q = search.toLocaleLowerCase("tr");
    return okullar.filter((o) =>
      [o.ad, o.ilce_ad, o.il_ad].some((x) => x.toLocaleLowerCase("tr").includes(q))
    ).slice(0, 300);
  }, [okullar, search]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><Building2 className="w-3 h-3 mr-1" /> Okul Ata</Button></DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Sorumlu Olduğu Okullar</DialogTitle></DialogHeader>
        <Input placeholder="Okul, ilçe veya il ara..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="border rounded max-h-72 overflow-y-auto divide-y">
          {filtered.map((o) => {
            const checked = ids.includes(o.id);
            return (
              <label key={o.id} className="flex items-center gap-2 p-2 text-sm cursor-pointer hover:bg-muted">
                <Checkbox checked={checked} onCheckedChange={(v) => setIds(v ? [...ids, o.id] : ids.filter((x) => x !== o.id))} />
                <span className="flex-1 truncate">{o.il_ad}/{o.ilce_ad}/{o.ad}</span>
              </label>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">{ids.length} okul seçili.</p>
        <DialogFooter><Button onClick={() => { onSave(ids); setOpen(false); }}>Kaydet</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ============= İl Atama Dialog (İl Admini) =============
const IlAssignDialog = ({ uid, current, iller, onSave }: {
  uid: string; current: string[]; iller: IlRow[]; onSave: (ids: string[]) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>(current);
  const [search, setSearch] = useState("");
  useEffect(() => { if (open) setIds(current); }, [open, current]);
  const filtered = useMemo(() => {
    if (!search) return iller;
    const q = search.toLocaleLowerCase("tr");
    return iller.filter((i) => i.ad.toLocaleLowerCase("tr").includes(q));
  }, [iller, search]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><MapPin className="w-3 h-3 mr-1" /> İl Ata</Button></DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Atanmış İller</DialogTitle></DialogHeader>
        <Input placeholder="İl ara..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="border rounded max-h-72 overflow-y-auto divide-y">
          {filtered.map((i) => {
            const checked = ids.includes(i.id);
            return (
              <label key={i.id} className="flex items-center gap-2 p-2 text-sm cursor-pointer hover:bg-muted">
                <Checkbox checked={checked} onCheckedChange={(v) => setIds(v ? [...ids, i.id] : ids.filter((x) => x !== i.id))} />
                <span className="flex-1 truncate">{i.ad}</span>
              </label>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">{ids.length} il seçili.</p>
        <DialogFooter><Button onClick={() => { onSave(ids); setOpen(false); }}>Kaydet</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// ============= Sandık Atamaları Listesi (Müşahit) =============
const SandikAtamalarView = ({ sandiklar, musahitSandik, profiles, onUnassign }: {
  sandiklar: SandikFlat[]; musahitSandik: Record<string, string[]>; profiles: Profile[];
  onUnassign: (uid: string, sid: string) => void;
}) => {
  const [search, setSearch] = useState("");
  const reverse = useMemo(() => {
    const m = new Map<string, string>();
    Object.entries(musahitSandik).forEach(([uid, list]) => list.forEach((sid) => m.set(sid, uid)));
    return m;
  }, [musahitSandik]);
  const profileById = useMemo(() => {
    const m = new Map<string, Profile>();
    profiles.forEach((p) => m.set(p.user_id, p));
    return m;
  }, [profiles]);
  const filtered = useMemo(() => {
    const q = search.toLocaleLowerCase("tr");
    return sandiklar.filter((s) => {
      const uid = reverse.get(s.id);
      if (!uid) return false;
      if (!q) return true;
      const prof = profileById.get(uid);
      return [s.sandik_no, s.okul_ad, s.ilce_ad, s.il_ad, prof?.username, prof?.full_name].some((x) => x?.toLocaleLowerCase("tr").includes(q));
    });
  }, [sandiklar, reverse, profileById, search]);

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Müşahit → Sandık Atamaları ({reverse.size})</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Ara..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="divide-y border rounded max-h-[40vh] overflow-y-auto">
          {filtered.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Atama yok.</p>}
          {filtered.slice(0, 500).map((s) => {
            const uid = reverse.get(s.id)!;
            const prof = profileById.get(uid);
            return (
              <div key={s.id} className="flex items-center gap-2 p-2 text-sm flex-wrap">
                <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded">#{s.sandik_no}</span>
                <span className="flex-1 min-w-0 truncate">{s.il_ad}/{s.ilce_ad}/{s.okul_ad}</span>
                <Badge variant="default" className="truncate max-w-[200px]">{prof?.full_name || prof?.username}</Badge>
                <Button size="sm" variant="ghost" className="text-destructive h-7" onClick={() => onUnassign(uid, s.id)}>
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

// ============= Okul Atamaları Listesi (Yönetici) =============
const OkulAtamalarView = ({ okullar, sandiklar, yoneticiOkul, profiles, onUnassign }: {
  okullar: OkulFlat[]; sandiklar: SandikFlat[]; yoneticiOkul: Record<string, string[]>; profiles: Profile[];
  onUnassign: (uid: string, oid: string) => void;
}) => {
  const [search, setSearch] = useState("");
  const profileById = useMemo(() => {
    const m = new Map<string, Profile>();
    profiles.forEach((p) => m.set(p.user_id, p));
    return m;
  }, [profiles]);
  // okul -> [{uid, prof}]
  const okulToYoneticiler = useMemo(() => {
    const m = new Map<string, string[]>();
    Object.entries(yoneticiOkul).forEach(([uid, list]) => list.forEach((oid) => {
      m.set(oid, [...(m.get(oid) ?? []), uid]);
    }));
    return m;
  }, [yoneticiOkul]);

  const filtered = useMemo(() => {
    const q = search.toLocaleLowerCase("tr");
    return okullar.filter((o) => {
      const uids = okulToYoneticiler.get(o.id) ?? [];
      if (uids.length === 0) return false;
      if (!q) return true;
      const profs = uids.map((u) => profileById.get(u));
      return [o.ad, o.ilce_ad, o.il_ad, ...profs.flatMap((p) => [p?.username, p?.full_name])].some((x) => x?.toLocaleLowerCase("tr").includes(q));
    });
  }, [okullar, okulToYoneticiler, profileById, search]);

  const totalAssignments = Array.from(okulToYoneticiler.values()).reduce((a, b) => a + b.length, 0);

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Yönetici → Okul Atamaları ({totalAssignments})</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Okul veya yönetici ara..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="divide-y border rounded max-h-[40vh] overflow-y-auto">
          {filtered.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Atama yok.</p>}
          {filtered.slice(0, 500).map((o) => {
            const uids = okulToYoneticiler.get(o.id) ?? [];
            const cnt = sandiklar.filter((s) => s.okul_id === o.id).length;
            return (
              <div key={o.id} className="p-2 text-sm space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                  <span className="flex-1 min-w-0 truncate font-medium">{o.il_ad}/{o.ilce_ad}/{o.ad}</span>
                  <Badge variant="outline" className="text-[10px]">{cnt} sandık</Badge>
                </div>
                <div className="flex flex-wrap gap-1 pl-6">
                  {uids.map((uid) => {
                    const p = profileById.get(uid);
                    return (
                      <span key={uid} className="inline-flex items-center gap-1 bg-muted rounded px-2 py-0.5 text-xs">
                        {p?.full_name || p?.username || uid}
                        <button onClick={() => onUnassign(uid, o.id)} className="text-destructive hover:opacity-80">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export default Kullanicilar;
