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
import { Eye, EyeOff, Lock, Plus, RotateCcw, Trash2, Search } from "lucide-react";

interface Profile {
  id: string; user_id: string; username: string; full_name: string | null;
  login_count: number; is_locked: boolean; plain_password: string | null;
}
interface RoleRow { user_id: string; role: "superadmin" | "admin" | "musahit"; }
interface SandikFlat {
  id: string; sandik_no: string; okul_ad: string; ilce_ad: string; il_ad: string; il_id: string; ilce_id: string; okul_id: string;
}

const Kullanicilar = () => {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [sandiklar, setSandiklar] = useState<SandikFlat[]>([]);
  const [musahitSandik, setMusahitSandik] = useState<Record<string, string[]>>({}); // user_id -> sandik_id[]
  const [showPwd, setShowPwd] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"musahit" | "admin" | "atamalar">("musahit");
  const [form, setForm] = useState({
    username: "", password: "", full_name: "",
    role: "musahit" as "admin" | "musahit",
    sandik_ids: [] as string[],
    fIl: "", fIlce: "", fOkul: "",
    sandikSearch: "",
  });
  const [pwdOpen, setPwdOpen] = useState<string | null>(null);
  const [newPwd, setNewPwd] = useState("");

  const load = async () => {
    const [{ data: p }, { data: r }, { data: s }, { data: ms }] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("sandiklar").select("id, sandik_no, okul_id, okullar(id, ad, ilce_id, ilceler(id, ad, il_id, iller(id, ad)))").order("sandik_no"),
      supabase.from("musahit_sandik").select("user_id, sandik_id"),
    ]);
    setProfiles((p ?? []) as any);
    const map: Record<string, string> = {};
    (r as RoleRow[] | null)?.forEach((row) => { map[row.user_id] = row.role; });
    setRoles(map);
    const flat: SandikFlat[] = (s as any[] | null)?.map((x) => ({
      id: x.id,
      sandik_no: x.sandik_no,
      okul_id: x.okul_id,
      okul_ad: x.okullar?.ad ?? "",
      ilce_id: x.okullar?.ilce_id ?? "",
      ilce_ad: x.okullar?.ilceler?.ad ?? "",
      il_id: x.okullar?.ilceler?.il_id ?? "",
      il_ad: x.okullar?.ilceler?.iller?.ad ?? "",
    })) ?? [];
    setSandiklar(flat);
    const msMap: Record<string, string[]> = {};
    (ms ?? []).forEach((row: any) => {
      msMap[row.user_id] = msMap[row.user_id] || [];
      msMap[row.user_id].push(row.sandik_id);
    });
    setMusahitSandik(msMap);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!form.username || !form.password) { toast.error("Kullanıcı adı ve şifre zorunlu"); return; }
    if (form.role === "musahit" && form.sandik_ids.length === 0) { toast.error("En az bir sandık seçilmeli"); return; }
    const { data, error } = await supabase.functions.invoke("create-user", {
      body: {
        username: form.username, password: form.password, full_name: form.full_name,
        role: form.role,
        sandik_ids: form.role === "musahit" ? form.sandik_ids : [],
      },
    });
    if (error || !data?.ok) { toast.error(data?.error || error?.message || "Hata"); return; }
    toast.success("Kullanıcı oluşturuldu");
    setOpen(false);
    setForm({ username: "", password: "", full_name: "", role: tab === "admin" ? "admin" : "musahit", sandik_ids: [], fIl: "", fIlce: "", fOkul: "", sandikSearch: "" });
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

  // Mevcut müşahitin sandık atamalarını güncelle (otomatik devralma YOK)
  const updateAssignments = async (uid: string, newIds: string[]) => {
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
        const nos = conflicts.map((sid) => {
          const s = sandiklar.find((x) => x.id === sid);
          return s ? `#${s.sandik_no}` : sid;
        }).join(", ");
        toast.error(`Şu sandık(lar) zaten başka bir müşahite atanmış: ${nos}. Önce diğer kullanıcıdan kaldırın.`);
        return;
      }
      const { error } = await supabase.from("musahit_sandik").insert(toAdd.map((sid) => ({ user_id: uid, sandik_id: sid })));
      if (error) return toast.error(error.message);
    }
    if (toRemove.length) {
      const { error } = await supabase.from("musahit_sandik").delete().eq("user_id", uid).in("sandik_id", toRemove);
      if (error) return toast.error(error.message);
    }
    toast.success("Atamalar güncellendi");
    load();
  };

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
  const okulOptions = useMemo(() => {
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
    }).slice(0, 200); // perf
  }, [sandiklar, form.fIl, form.fIlce, form.fOkul, form.sandikSearch]);

  const visibleProfiles = profiles.filter((p) => roles[p.user_id] !== "superadmin");
  const adminList = visibleProfiles.filter((p) => roles[p.user_id] === "admin");
  const musahitList = visibleProfiles.filter((p) => roles[p.user_id] === "musahit");

  const sandikLabel = (id: string) => {
    const s = sandiklar.find((x) => x.id === id);
    return s ? `${s.il_ad}/${s.ilce_ad}/${s.okul_ad} • #${s.sandik_no}` : id;
  };

  const renderUserCard = (p: Profile) => {
    const r = roles[p.user_id];
    const assigned = musahitSandik[p.user_id] ?? [];
    return (
      <Card key={p.id}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                <span className="truncate">{p.full_name || p.username}</span>
                <Badge variant={r === "admin" ? "default" : "secondary"}>{r === "admin" ? "Admin" : "Müşahit"}</Badge>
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
              <p><span className="text-muted-foreground">Atanan Sandık ({assigned.length}): </span></p>
              {assigned.length > 0 ? (
                <ul className="text-xs space-y-1 max-h-32 overflow-auto bg-muted/50 rounded p-2">
                  {assigned.map((sid) => <li key={sid}>{sandikLabel(sid)}</li>)}
                </ul>
              ) : <p className="text-xs text-muted-foreground">Atanmış sandık yok.</p>}
              <p><span className="text-muted-foreground">Giriş Sayısı: </span>{p.login_count}</p>
            </>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <Button size="sm" variant="outline" onClick={() => { setPwdOpen(p.user_id); setNewPwd(""); }}>Şifre Değiştir</Button>
            {r === "musahit" && (
              <>
                <Button size="sm" variant="outline" onClick={() => resetLogin(p.user_id)}><RotateCcw className="w-3 h-3 mr-1" /> Sayacı Sıfırla</Button>
                <AssignDialog
                  uid={p.user_id}
                  current={assigned}
                  sandiklar={sandiklar}
                  onSave={(ids) => updateAssignments(p.user_id, ids)}
                />
              </>
            )}
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(p.user_id)}><Trash2 className="w-3 h-3 mr-1" /> Sil</Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-2xl font-semibold">Kullanıcılar</h2>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm({ username: "", password: "", full_name: "", role: tab === "admin" ? "admin" : "musahit", sandik_ids: [], fIl: "", fIlce: "", fOkul: "", sandikSearch: "" }); }}>
          <DialogTrigger asChild>
            <Button onClick={() => setForm((f) => ({ ...f, role: tab === "admin" ? "admin" : "musahit" }))}><Plus className="w-4 h-4 mr-1" /> Yeni Kullanıcı</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Yeni Kullanıcı</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Rol</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as "admin" | "musahit", sandik_ids: [] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin (Yönetici)</SelectItem>
                    <SelectItem value="musahit">Müşahit</SelectItem>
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
                        {okulOptions.map(([id, ad]) => <SelectItem key={id} value={id}>{ad}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input className="pl-8" placeholder="Sandık no veya okul ara..." value={form.sandikSearch} onChange={(e) => setForm({ ...form, sandikSearch: e.target.value })} />
                  </div>
                  <div className="border rounded-lg max-h-56 overflow-y-auto divide-y">
                    {sandikOptions.length === 0 ? (
                      <p className="p-3 text-xs text-muted-foreground">Eşleşen sandık yok. Önce Coğrafya'dan sandık ekleyin.</p>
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
            </div>
            <DialogFooter><Button onClick={create}>Oluştur</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList className="grid w-full grid-cols-3 max-w-xl">
          <TabsTrigger value="musahit">Müşahitler ({musahitList.length})</TabsTrigger>
          <TabsTrigger value="admin">Adminler ({adminList.length})</TabsTrigger>
          <TabsTrigger value="atamalar">Sandık Atamaları</TabsTrigger>
        </TabsList>
        <TabsContent value="musahit" className="space-y-3 mt-4">
          {musahitList.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz müşahit yok.</CardContent></Card>
          ) : musahitList.map(renderUserCard)}
        </TabsContent>
        <TabsContent value="admin" className="space-y-3 mt-4">
          {adminList.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz admin yok.</CardContent></Card>
          ) : adminList.map(renderUserCard)}
        </TabsContent>
        <TabsContent value="atamalar" className="mt-4">
          <AtamalarView
            sandiklar={sandiklar}
            musahitSandik={musahitSandik}
            profiles={profiles}
            onUnassign={async (uid, sid) => {
              if (!confirm("Bu atama kaldırılsın mı?")) return;
              const { error } = await supabase.from("musahit_sandik").delete().eq("user_id", uid).eq("sandik_id", sid);
              if (error) return toast.error(error.message);
              toast.success("Atama kaldırıldı");
              load();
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

const AssignDialog = ({ uid, current, sandiklar, onSave }: {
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
      s.sandik_no.toLocaleLowerCase("tr").includes(q) ||
      s.okul_ad.toLocaleLowerCase("tr").includes(q) ||
      s.ilce_ad.toLocaleLowerCase("tr").includes(q) ||
      s.il_ad.toLocaleLowerCase("tr").includes(q)
    ).slice(0, 300);
  }, [sandiklar, search]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">Sandık Ata</Button></DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Sandık Atamaları</DialogTitle></DialogHeader>
        <Input placeholder="Ara: sandık no, okul, ilçe, il..." value={search} onChange={(e) => setSearch(e.target.value)} />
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

const AtamalarView = ({ sandiklar, musahitSandik, profiles, onUnassign }: {
  sandiklar: SandikFlat[];
  musahitSandik: Record<string, string[]>;
  profiles: Profile[];
  onUnassign: (uid: string, sid: string) => void;
}) => {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "assigned" | "unassigned">("all");
  // sandik_id -> user_id ters lookup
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
      if (filter === "assigned" && !uid) return false;
      if (filter === "unassigned" && uid) return false;
      if (!q) return true;
      const prof = uid ? profileById.get(uid) : null;
      return (
        s.sandik_no.toLocaleLowerCase("tr").includes(q) ||
        s.okul_ad.toLocaleLowerCase("tr").includes(q) ||
        s.ilce_ad.toLocaleLowerCase("tr").includes(q) ||
        s.il_ad.toLocaleLowerCase("tr").includes(q) ||
        (prof?.username?.toLocaleLowerCase("tr").includes(q) ?? false) ||
        (prof?.full_name?.toLocaleLowerCase("tr").includes(q) ?? false)
      );
    });
  }, [sandiklar, reverse, profileById, search, filter]);

  const assignedCount = sandiklar.filter((s) => reverse.has(s.id)).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Ara: sandık, okul, ilçe, il, müşahit..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filter} onValueChange={(v) => setFilter(v as any)}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tümü ({sandiklar.length})</SelectItem>
            <SelectItem value="assigned">Atanmış ({assignedCount})</SelectItem>
            <SelectItem value="unassigned">Atanmamış ({sandiklar.length - assignedCount})</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Card>
        <CardContent className="p-0">
          <div className="divide-y max-h-[60vh] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">Kayıt yok.</p>
            ) : filtered.slice(0, 500).map((s) => {
              const uid = reverse.get(s.id);
              const prof = uid ? profileById.get(uid) : null;
              return (
                <div key={s.id} className="flex items-center gap-2 p-2 text-sm flex-wrap">
                  <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded">#{s.sandik_no}</span>
                  <span className="flex-1 min-w-0 truncate">{s.il_ad}/{s.ilce_ad}/{s.okul_ad}</span>
                  {prof ? (
                    <>
                      <Badge variant="default" className="truncate max-w-[200px]">{prof.full_name || prof.username}</Badge>
                      <Button size="sm" variant="ghost" className="text-destructive h-7" onClick={() => onUnassign(uid!, s.id)}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </>
                  ) : (
                    <Badge variant="outline">Atanmamış</Badge>
                  )}
                </div>
              );
            })}
          </div>
          {filtered.length > 500 && <p className="p-2 text-xs text-muted-foreground text-center">İlk 500 sonuç gösteriliyor. Daraltmak için arayın.</p>}
        </CardContent>
      </Card>
    </div>
  );
};

export default Kullanicilar;
