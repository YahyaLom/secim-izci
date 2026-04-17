import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Eye, EyeOff, Lock, Plus, RotateCcw, Trash2 } from "lucide-react";

interface Profile {
  id: string; user_id: string; username: string; full_name: string | null;
  login_count: number; is_locked: boolean; assigned_school_id: string | null;
  plain_password: string | null;
}
interface RoleRow { user_id: string; role: "superadmin" | "admin" | "musahit"; }
interface OkulFlat { id: string; ad: string; ilce_ad: string; il_ad: string; }

const Kullanicilar = () => {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [okullar, setOkullar] = useState<OkulFlat[]>([]);
  const [showPwd, setShowPwd] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ username: "", password: "", full_name: "", role: "musahit" as "admin" | "musahit", assigned_school_id: "" });
  const [pwdOpen, setPwdOpen] = useState<string | null>(null);
  const [newPwd, setNewPwd] = useState("");

  const load = async () => {
    const [{ data: p }, { data: r }, { data: o }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("okullar").select("id, ad, ilceler(ad, iller(ad))").order("ad"),
    ]);
    setProfiles(p ?? []);
    const map: Record<string, string> = {};
    (r as RoleRow[] | null)?.forEach((row) => { map[row.user_id] = row.role; });
    setRoles(map);
    const flat: OkulFlat[] = (o as any[] | null)?.map((x) => ({
      id: x.id, ad: x.ad,
      ilce_ad: x.ilceler?.ad ?? "",
      il_ad: x.ilceler?.iller?.ad ?? "",
    })) ?? [];
    setOkullar(flat);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.username || !form.password) { toast.error("Kullanıcı adı ve şifre zorunlu"); return; }
    if (form.role === "musahit" && !form.assigned_school_id) { toast.error("Müşahit için okul atanmalı"); return; }
    const { data, error } = await supabase.functions.invoke("create-user", {
      body: {
        username: form.username, password: form.password, full_name: form.full_name,
        role: form.role,
        assigned_school_id: form.role === "musahit" ? form.assigned_school_id : null,
      },
    });
    if (error || !data?.ok) { toast.error(data?.error || error?.message || "Hata"); return; }
    toast.success("Kullanıcı oluşturuldu");
    setOpen(false);
    setForm({ username: "", password: "", full_name: "", role: "musahit", assigned_school_id: "" });
    load();
  };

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
    if (!newPwd || newPwd.length < 6) { toast.error("Şifre en az 6 karakter"); return; }
    const { data, error } = await supabase.functions.invoke("update-user-password", {
      body: { target_user_id: pwdOpen, new_password: newPwd },
    });
    if (error || !data?.ok) return toast.error(data?.error || error?.message || "Hata");
    toast.success("Şifre güncellendi");
    setPwdOpen(null); setNewPwd(""); load();
  };

  const visible = profiles.filter((p) => roles[p.user_id] !== "superadmin");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Kullanıcılar</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus className="w-4 h-4 mr-1" /> Yeni Kullanıcı</Button></DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Yeni Kullanıcı</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Rol</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as "admin" | "musahit" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin (Yönetici)</SelectItem>
                    <SelectItem value="musahit">Müşahit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Kullanıcı Adı</Label><Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} /></div>
              <div><Label>Ad Soyad</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
              <div><Label>Şifre</Label><Input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={form.role === "admin" ? "admin123" : "uye123"} /></div>
              {form.role === "musahit" && (
                <div><Label>Atanacak Okul</Label>
                  <Select value={form.assigned_school_id} onValueChange={(v) => setForm({ ...form, assigned_school_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Okul seçin" /></SelectTrigger>
                    <SelectContent className="max-h-60">
                      {okullar.map((o) => (
                        <SelectItem key={o.id} value={o.id}>{o.il_ad} / {o.ilce_ad} / {o.ad}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {okullar.length === 0 && <p className="text-xs text-warning mt-1">Önce Coğrafya bölümünden okul ekleyin.</p>}
                </div>
              )}
            </div>
            <DialogFooter><Button onClick={create}>Oluştur</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {visible.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz kullanıcı yok.</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {visible.map((p) => {
            const r = roles[p.user_id];
            const okul = okullar.find((o) => o.id === p.assigned_school_id);
            return (
              <Card key={p.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        {p.full_name || p.username}
                        <Badge variant={r === "admin" ? "default" : "secondary"}>{r === "admin" ? "Admin" : "Müşahit"}</Badge>
                        {p.is_locked && <Badge variant="destructive"><Lock className="w-3 h-3 mr-1" /> Kilitli</Badge>}
                      </CardTitle>
                      <p className="text-xs text-muted-foreground mt-1">@{p.username}</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0 space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">Şifre:</span>
                    <code className="bg-muted px-2 py-0.5 rounded">{showPwd[p.user_id] ? (p.plain_password ?? "—") : "••••••"}</code>
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setShowPwd((s) => ({ ...s, [p.user_id]: !s[p.user_id] }))}>
                      {showPwd[p.user_id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </Button>
                  </div>
                  {r === "musahit" && (
                    <>
                      <p><span className="text-muted-foreground">Atanan Okul: </span>{okul ? `${okul.il_ad} / ${okul.ilce_ad} / ${okul.ad}` : "—"}</p>
                      <p><span className="text-muted-foreground">Giriş Sayısı: </span>{p.login_count}/3</p>
                    </>
                  )}
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button size="sm" variant="outline" onClick={() => { setPwdOpen(p.user_id); setNewPwd(""); }}>Şifre Değiştir</Button>
                    {r === "musahit" && (
                      <Button size="sm" variant="outline" onClick={() => resetLogin(p.user_id)}><RotateCcw className="w-3 h-3 mr-1" /> Sayacı Sıfırla</Button>
                    )}
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(p.user_id)}><Trash2 className="w-3 h-3 mr-1" /> Sil</Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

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
export default Kullanicilar;
