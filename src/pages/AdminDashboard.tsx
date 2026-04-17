import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { toast } from "sonner";
import { Pencil, Users, Vote as VoteIcon, AlertTriangle, CheckCircle2 } from "lucide-react";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; }
interface Il { id: string; ad: string; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Okul { id: string; ad: string; ilce_id: string; toplam_secmen: number | null; }
interface Sandik {
  id: string; okul_id: string; toplam_secmen: number; kullanilan_oy: number; gecersiz_oy: number;
  giren_user_id: string | null; updated_at: string;
}
interface Oy { id: string; sandik_id: string; parti_id: string; oy_sayisi: number; }

const AdminDashboard = () => {
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [okullar, setOkullar] = useState<Okul[]>([]);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [sandiklar, setSandiklar] = useState<Sandik[]>([]);
  const [oylar, setOylar] = useState<Oy[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { username: string; full_name: string | null }>>({});
  const [filIl, setFilIl] = useState<string>("all");
  const [filIlce, setFilIlce] = useState<string>("all");
  const [filOkul, setFilOkul] = useState<string>("all");
  const [editing, setEditing] = useState<Sandik | null>(null);
  const [editForm, setEditForm] = useState<{ kullanilan_oy: number; gecersiz_oy: number; oylar: Record<string, number> }>({ kullanilan_oy: 0, gecersiz_oy: 0, oylar: {} });

  const loadAll = async () => {
    const [{ data: il }, { data: ilc }, { data: ok }, { data: pa }, { data: sa }, { data: oy }, { data: pr }] = await Promise.all([
      supabase.from("iller").select("*").order("plaka"),
      supabase.from("ilceler").select("*"),
      supabase.from("okullar").select("*"),
      supabase.from("partiler").select("*").order("sira"),
      supabase.from("sandik_sonuclari").select("*"),
      supabase.from("parti_oylari").select("*"),
      supabase.from("profiles").select("user_id, username, full_name"),
    ]);
    setIller(il ?? []); setIlceler(ilc ?? []); setOkullar(ok ?? []);
    setPartiler(pa ?? []); setSandiklar(sa ?? []); setOylar(oy ?? []);
    const map: Record<string, any> = {};
    (pr ?? []).forEach((p: any) => { map[p.user_id] = { username: p.username, full_name: p.full_name }; });
    setProfiles(map);
  };
  useEffect(() => { loadAll(); }, []);

  const ilceFiltered = useMemo(() => filIl === "all" ? ilceler : ilceler.filter((i) => i.il_id === filIl), [ilceler, filIl]);
  const okulFiltered = useMemo(() => filIlce === "all" ? okullar.filter((o) => filIl === "all" || ilceler.find((i) => i.id === o.ilce_id && i.il_id === filIl)) : okullar.filter((o) => o.ilce_id === filIlce), [okullar, ilceler, filIl, filIlce]);

  const scopedSandiklar = useMemo(() => {
    let target = sandiklar;
    if (filOkul !== "all") return target.filter((s) => s.okul_id === filOkul);
    const okulIds = new Set(okulFiltered.map((o) => o.id));
    return target.filter((s) => okulIds.has(s.okul_id));
  }, [sandiklar, okulFiltered, filOkul]);

  const scopedSandikIds = useMemo(() => new Set(scopedSandiklar.map((s) => s.id)), [scopedSandiklar]);
  const scopedOylar = useMemo(() => oylar.filter((o) => scopedSandikIds.has(o.sandik_id)), [oylar, scopedSandikIds]);

  const totals = useMemo(() => {
    const tSecmen = scopedSandiklar.reduce((a, s) => a + (s.toplam_secmen || 0), 0);
    const tKullanilan = scopedSandiklar.reduce((a, s) => a + (s.kullanilan_oy || 0), 0);
    const tGecersiz = scopedSandiklar.reduce((a, s) => a + (s.gecersiz_oy || 0), 0);
    const tGecerli = scopedOylar.reduce((a, o) => a + (o.oy_sayisi || 0), 0);
    return { tSecmen, tKullanilan, tGecersiz, tGecerli };
  }, [scopedSandiklar, scopedOylar]);

  const partiData = useMemo(() => {
    const sums: Record<string, number> = {};
    scopedOylar.forEach((o) => { sums[o.parti_id] = (sums[o.parti_id] || 0) + (o.oy_sayisi || 0); });
    const total = Object.values(sums).reduce((a, b) => a + b, 0);
    return partiler.map((p) => {
      const v = sums[p.id] || 0;
      return { id: p.id, name: p.kisaltma || p.ad, ad: p.ad, oy: v, renk: p.renk || "#3b82f6", oran: total > 0 ? (v / total) * 100 : 0 };
    }).sort((a, b) => b.oy - a.oy);
  }, [partiler, scopedOylar]);

  const katilim = totals.tSecmen > 0 ? (totals.tKullanilan / totals.tSecmen) * 100 : 0;

  const openEdit = (s: Sandik) => {
    setEditing(s);
    const o: Record<string, number> = {};
    partiler.forEach((p) => {
      const x = oylar.find((y) => y.sandik_id === s.id && y.parti_id === p.id);
      o[p.id] = x?.oy_sayisi || 0;
    });
    setEditForm({ kullanilan_oy: s.kullanilan_oy, gecersiz_oy: s.gecersiz_oy, oylar: o });
  };

  const saveEdit = async () => {
    if (!editing) return;
    const tParti = Object.values(editForm.oylar).reduce((a, b) => a + b, 0);
    if (tParti + editForm.gecersiz_oy > editForm.kullanilan_oy) {
      toast.error("Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz."); return;
    }
    const { error: e1 } = await supabase.from("sandik_sonuclari").update({
      kullanilan_oy: editForm.kullanilan_oy, gecersiz_oy: editForm.gecersiz_oy,
    }).eq("id", editing.id);
    if (e1) return toast.error(e1.message);

    for (const p of partiler) {
      const existing = oylar.find((o) => o.sandik_id === editing.id && o.parti_id === p.id);
      const yeni = editForm.oylar[p.id] ?? 0;
      if (existing) {
        await supabase.from("parti_oylari").update({ oy_sayisi: yeni }).eq("id", existing.id);
      } else {
        await supabase.from("parti_oylari").insert({ sandik_id: editing.id, parti_id: p.id, oy_sayisi: yeni });
      }
    }
    toast.success("Güncellendi");
    setEditing(null);
    loadAll();
  };

  const okulMap = useMemo(() => Object.fromEntries(okullar.map((o) => [o.id, o])), [okullar]);
  const ilceMap = useMemo(() => Object.fromEntries(ilceler.map((i) => [i.id, i])), [ilceler]);
  const ilMap = useMemo(() => Object.fromEntries(iller.map((i) => [i.id, i])), [iller]);

  return (
    <AppShell title="Yönetici Paneli" nav={[]}>
      <div className="space-y-6">
        {/* Filters */}
        <Card>
          <CardContent className="pt-6 grid gap-3 md:grid-cols-3">
            <div>
              <Label>İl</Label>
              <Select value={filIl} onValueChange={(v) => { setFilIl(v); setFilIlce("all"); setFilOkul("all"); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="all">Türkiye Geneli</SelectItem>
                  {iller.map((i) => <SelectItem key={i.id} value={i.id}>{i.ad}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>İlçe</Label>
              <Select value={filIlce} onValueChange={(v) => { setFilIlce(v); setFilOkul("all"); }} disabled={filIl === "all"}>
                <SelectTrigger><SelectValue placeholder="Tümü" /></SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="all">Tüm İlçeler</SelectItem>
                  {ilceFiltered.map((i) => <SelectItem key={i.id} value={i.id}>{i.ad}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Okul / Sandık</Label>
              <Select value={filOkul} onValueChange={setFilOkul} disabled={filIlce === "all"}>
                <SelectTrigger><SelectValue placeholder="Tümü" /></SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="all">Tüm Okullar</SelectItem>
                  {okulFiltered.map((o) => <SelectItem key={o.id} value={o.id}>{o.ad}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* KPIs */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <KpiCard icon={<Users className="w-4 h-4" />} label="Toplam Seçmen" value={totals.tSecmen.toLocaleString("tr")} />
          <KpiCard icon={<VoteIcon className="w-4 h-4" />} label="Kullanılan Oy" value={totals.tKullanilan.toLocaleString("tr")} extra={`%${katilim.toFixed(1)} katılım`} />
          <KpiCard icon={<CheckCircle2 className="w-4 h-4 text-success" />} label="Geçerli Oy" value={totals.tGecerli.toLocaleString("tr")} />
          <KpiCard icon={<AlertTriangle className="w-4 h-4 text-warning" />} label="Geçersiz Oy" value={totals.tGecersiz.toLocaleString("tr")} />
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Parti Oy Dağılımı (%)</CardTitle></CardHeader>
            <CardContent className="h-72">
              {partiData.every((p) => p.oy === 0) ? (
                <p className="text-center text-muted-foreground pt-20">Henüz oy verisi yok.</p>
              ) : (
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={partiData.filter((p) => p.oy > 0)} dataKey="oy" nameKey="name" outerRadius={90} label={(e: any) => `${e.name} %${(e.oran ?? 0).toFixed(1)}`}>
                      {partiData.filter((p) => p.oy > 0).map((p) => <Cell key={p.id} fill={p.renk} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => v.toLocaleString("tr")} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Parti Toplam Oyları</CardTitle></CardHeader>
            <CardContent className="h-72">
              {partiData.every((p) => p.oy === 0) ? (
                <p className="text-center text-muted-foreground pt-20">Henüz oy verisi yok.</p>
              ) : (
                <ResponsiveContainer>
                  <BarChart data={partiData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(v: number) => v.toLocaleString("tr")} />
                    <Bar dataKey="oy">
                      {partiData.map((p) => <Cell key={p.id} fill={p.renk} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Parti tablosu */}
        <Card>
          <CardHeader><CardTitle className="text-base">Parti Sıralaması</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {partiData.map((p, idx) => (
                <div key={p.id} className="flex items-center gap-3">
                  <span className="w-6 text-sm font-medium text-muted-foreground">{idx + 1}.</span>
                  <span className="w-3 h-3 rounded" style={{ backgroundColor: p.renk }} />
                  <span className="font-medium flex-1 truncate">{p.ad}</span>
                  <span className="text-sm tabular-nums">{p.oy.toLocaleString("tr")}</span>
                  <Badge variant="secondary" className="tabular-nums">%{p.oran.toFixed(2)}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Girilen sandıklar */}
        <Card>
          <CardHeader><CardTitle className="text-base">Girilen Sandık Verileri ({scopedSandiklar.length})</CardTitle></CardHeader>
          <CardContent>
            {scopedSandiklar.length === 0 ? (
              <p className="text-muted-foreground text-sm">Bu kapsamda henüz sandık verisi girilmedi.</p>
            ) : (
              <div className="space-y-2">
                {scopedSandiklar.map((s) => {
                  const okul = okulMap[s.okul_id];
                  const ilce = okul ? ilceMap[okul.ilce_id] : undefined;
                  const il = ilce ? ilMap[ilce.il_id] : undefined;
                  const giren = s.giren_user_id ? profiles[s.giren_user_id] : null;
                  return (
                    <div key={s.id} className="flex items-center justify-between gap-2 p-3 border rounded-lg flex-wrap">
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{il?.ad} / {ilce?.ad} / {okul?.ad}</p>
                        <p className="text-xs text-muted-foreground">
                          Kullanılan: {s.kullanilan_oy} · Geçersiz: {s.gecersiz_oy}
                          {giren && <> · Giren: {giren.full_name || giren.username}</>}
                        </p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => openEdit(s)}><Pencil className="w-3 h-3 mr-1" /> Düzenle</Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Sandık Verisini Düzenle</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Kullanılan Oy</Label><Input type="number" value={editForm.kullanilan_oy} onChange={(e) => setEditForm({ ...editForm, kullanilan_oy: parseInt(e.target.value) || 0 })} /></div>
              <div><Label>Geçersiz Oy</Label><Input type="number" value={editForm.gecersiz_oy} onChange={(e) => setEditForm({ ...editForm, gecersiz_oy: parseInt(e.target.value) || 0 })} /></div>
            </div>
            <div className="space-y-2">
              <Label>Parti Oyları</Label>
              {partiler.map((p) => (
                <div key={p.id} className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded" style={{ backgroundColor: p.renk || "#3b82f6" }} />
                  <span className="flex-1 text-sm">{p.kisaltma || p.ad}</span>
                  <Input className="w-28" type="number" value={editForm.oylar[p.id] ?? 0} onChange={(e) => setEditForm({ ...editForm, oylar: { ...editForm.oylar, [p.id]: parseInt(e.target.value) || 0 } })} />
                </div>
              ))}
            </div>
          </div>
          <DialogFooter><Button onClick={saveEdit}>Kaydet</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
};

const KpiCard = ({ icon, label, value, extra }: { icon: React.ReactNode; label: string; value: string; extra?: string }) => (
  <Card>
    <CardContent className="pt-6">
      <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">{icon} {label}</div>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      {extra && <p className="text-xs text-muted-foreground mt-1">{extra}</p>}
    </CardContent>
  </Card>
);

export default AdminDashboard;
