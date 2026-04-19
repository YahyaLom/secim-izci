import { useEffect, useMemo, useState } from "react";
import { Routes, Route, Navigate, Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NumberInput } from "@/components/NumberInput";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { toast } from "sonner";
import { Pencil, Users, Vote as VoteIcon, AlertTriangle, CheckCircle2, ArrowLeft, ListChecks } from "lucide-react";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; logo_url?: string | null; }
interface Il { id: string; ad: string; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Okul { id: string; ad: string; ilce_id: string; }
interface Sandik { id: string; okul_id: string; sandik_no: string; toplam_secmen: number; }
interface Sonuc { id: string; sandik_id: string; kullanilan_oy: number; gecersiz_oy: number; giren_user_id: string | null; updated_at: string; }
interface Oy { id: string; sandik_id: string; parti_id: string; oy_sayisi: number; }

const useDataset = () => {
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [okullar, setOkullar] = useState<Okul[]>([]);
  const [sandiklar, setSandiklar] = useState<Sandik[]>([]);
  const [sonuclar, setSonuclar] = useState<Sonuc[]>([]);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [oylar, setOylar] = useState<Oy[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { username: string; full_name: string | null }>>({});

  const reload = async () => {
    const [il, ilc, ok, sa, so, pa, oy, pr] = await Promise.all([
      supabase.from("iller").select("*").order("plaka"),
      supabase.from("ilceler").select("*"),
      supabase.from("okullar").select("*"),
      supabase.from("sandiklar").select("*"),
      supabase.from("sandik_sonuclari").select("*"),
      supabase.from("partiler").select("*").order("sira"),
      supabase.from("parti_oylari").select("*"),
      supabase.from("profiles").select("user_id, username, full_name"),
    ]);
    setIller((il.data ?? []) as any); setIlceler((ilc.data ?? []) as any); setOkullar((ok.data ?? []) as any);
    setSandiklar((sa.data ?? []) as any); setSonuclar((so.data ?? []) as any);
    setPartiler((pa.data ?? []) as any); setOylar((oy.data ?? []) as any);
    const map: Record<string, any> = {};
    (pr.data ?? []).forEach((p: any) => { map[p.user_id] = { username: p.username, full_name: p.full_name }; });
    setProfiles(map);
  };
  useEffect(() => { reload(); }, []);

  return { iller, ilceler, okullar, sandiklar, sonuclar, partiler, oylar, profiles, reload };
};

// ========== ÖZET SAYFA ==========
const Ozet = () => {
  const ds = useDataset();
  const [filIl, setFilIl] = useState("all");
  const [filIlce, setFilIlce] = useState("all");
  const [filOkul, setFilOkul] = useState("all");

  const ilceFiltered = useMemo(() => filIl === "all" ? ds.ilceler : ds.ilceler.filter((i) => i.il_id === filIl), [ds.ilceler, filIl]);
  const okulFiltered = useMemo(() => {
    if (filIlce !== "all") return ds.okullar.filter((o) => o.ilce_id === filIlce);
    if (filIl !== "all") return ds.okullar.filter((o) => ds.ilceler.find((i) => i.id === o.ilce_id && i.il_id === filIl));
    return ds.okullar;
  }, [ds.okullar, ds.ilceler, filIl, filIlce]);

  const scopedSandiklar = useMemo(() => {
    if (filOkul !== "all") return ds.sandiklar.filter((s) => s.okul_id === filOkul);
    const okulIds = new Set(okulFiltered.map((o) => o.id));
    return ds.sandiklar.filter((s) => okulIds.has(s.okul_id));
  }, [ds.sandiklar, okulFiltered, filOkul]);

  const sandikIds = useMemo(() => new Set(scopedSandiklar.map((s) => s.id)), [scopedSandiklar]);
  const scopedSonuclar = useMemo(() => ds.sonuclar.filter((s) => sandikIds.has(s.sandik_id)), [ds.sonuclar, sandikIds]);
  const scopedOylar = useMemo(() => ds.oylar.filter((o) => sandikIds.has(o.sandik_id)), [ds.oylar, sandikIds]);

  const totals = useMemo(() => {
    const tSecmen = scopedSandiklar.reduce((a, s) => a + (s.toplam_secmen || 0), 0);
    const tKullanilan = scopedSonuclar.reduce((a, s) => a + (s.kullanilan_oy || 0), 0);
    const tGecersiz = scopedSonuclar.reduce((a, s) => a + (s.gecersiz_oy || 0), 0);
    const tGecerli = scopedOylar.reduce((a, o) => a + (o.oy_sayisi || 0), 0);
    return { tSecmen, tKullanilan, tGecersiz, tGecerli };
  }, [scopedSandiklar, scopedSonuclar, scopedOylar]);

  const partiData = useMemo(() => {
    const sums: Record<string, number> = {};
    scopedOylar.forEach((o) => { sums[o.parti_id] = (sums[o.parti_id] || 0) + (o.oy_sayisi || 0); });
    const total = Object.values(sums).reduce((a, b) => a + b, 0);
    return ds.partiler.map((p) => {
      const v = sums[p.id] || 0;
      return { id: p.id, name: p.kisaltma || p.ad, ad: p.ad, oy: v, renk: p.renk || "#3b82f6", oran: total > 0 ? (v / total) * 100 : 0 };
    }).sort((a, b) => b.oy - a.oy);
  }, [ds.partiler, scopedOylar]);

  const katilim = totals.tSecmen > 0 ? (totals.tKullanilan / totals.tSecmen) * 100 : 0;
  const giriliSandik = scopedSonuclar.length;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="pt-6 grid gap-3 md:grid-cols-3">
          <div>
            <Label>İl</Label>
            <Select value={filIl} onValueChange={(v) => { setFilIl(v); setFilIlce("all"); setFilOkul("all"); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value="all">Türkiye Geneli</SelectItem>
                {ds.iller.map((i) => <SelectItem key={i.id} value={i.id}>{i.ad}</SelectItem>)}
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
            <Label>Okul</Label>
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

      <p className="text-sm text-muted-foreground">Girilen sandık: <strong>{giriliSandik}</strong> / {scopedSandiklar.length}</p>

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
                  <Pie data={partiData.filter((p) => p.oy > 0)} dataKey="oy" nameKey="name" outerRadius="70%" label={(e: any) => `${e.name} %${(e.oran ?? 0).toFixed(1)}`}>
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

      <Card>
        <CardHeader><CardTitle className="text-base">Parti Sıralaması</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {partiData.map((p, idx) => (
              <div key={p.id} className="flex items-center gap-3">
                <span className="w-6 text-sm font-medium text-muted-foreground">{idx + 1}.</span>
                <span className="w-3 h-3 rounded shrink-0" style={{ backgroundColor: p.renk }} />
                <span className="font-medium flex-1 truncate">{p.ad}</span>
                <span className="text-sm tabular-nums">{p.oy.toLocaleString("tr")}</span>
                <Badge variant="secondary" className="tabular-nums">%{p.oran.toFixed(2)}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button asChild variant="outline"><Link to="/admin/sandiklar"><ListChecks className="w-4 h-4 mr-2" /> Sandık Verilerini Düzenle</Link></Button>
      </div>
    </div>
  );
};

// ========== SANDIK LİSTESİ ==========
const SandikListesi = () => {
  const ds = useDataset();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const okulMap = useMemo(() => Object.fromEntries(ds.okullar.map((o) => [o.id, o])), [ds.okullar]);
  const ilceMap = useMemo(() => Object.fromEntries(ds.ilceler.map((i) => [i.id, i])), [ds.ilceler]);
  const ilMap = useMemo(() => Object.fromEntries(ds.iller.map((i) => [i.id, i])), [ds.iller]);
  const sonucBySandik = useMemo(() => Object.fromEntries(ds.sonuclar.map((s) => [s.sandik_id, s])), [ds.sonuclar]);

  const filtered = useMemo(() => {
    const q = search.toLocaleLowerCase("tr");
    const list = ds.sandiklar.filter((s) => {
      const o = okulMap[s.okul_id];
      const i = o ? ilceMap[o.ilce_id] : undefined;
      const il = i ? ilMap[i.il_id] : undefined;
      const text = `${s.sandik_no} ${o?.ad ?? ""} ${i?.ad ?? ""} ${il?.ad ?? ""}`.toLocaleLowerCase("tr");
      return q ? text.includes(q) : true;
    });
    return list.slice(0, 200);
  }, [ds.sandiklar, okulMap, ilceMap, ilMap, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin")}><ArrowLeft className="w-4 h-4 mr-1" /> Özet</Button>
        <input
          className="px-3 py-2 border rounded-lg bg-background text-sm w-full sm:w-80"
          placeholder="Sandık no, okul, ilçe veya il ara..."
          value={search} onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <h2 className="text-xl font-semibold">Sandık Verileri ({filtered.length})</h2>
      <div className="grid gap-2">
        {filtered.map((s) => {
          const o = okulMap[s.okul_id]; const i = o ? ilceMap[o.ilce_id] : undefined; const il = i ? ilMap[i.il_id] : undefined;
          const son = sonucBySandik[s.id];
          const giren = son?.giren_user_id ? ds.profiles[son.giren_user_id] : null;
          return (
            <Card key={s.id}>
              <CardContent className="py-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm truncate">{il?.ad} / {i?.ad} / {o?.ad}</p>
                  <p className="text-xs text-muted-foreground break-words">
                    Sandık #{s.sandik_no} · Seçmen: {s.toplam_secmen}
                    {son ? <> · Kullanılan: {son.kullanilan_oy} · Geçersiz: {son.gecersiz_oy}{giren && <> · Giren: {giren.full_name || giren.username}</>}</> : <> · <span className="text-warning">Veri girilmedi</span></>}
                  </p>
                </div>
                <Button size="sm" variant="outline" className="shrink-0" onClick={() => navigate(`/admin/sandiklar/${s.id}`)}>
                  <Pencil className="w-3 h-3 sm:mr-1" /><span className="hidden sm:inline">Düzenle</span>
                </Button>
              </CardContent>
            </Card>
          );
        })}
        {filtered.length === 0 && <p className="text-sm text-muted-foreground">Sandık bulunamadı.</p>}
      </div>
    </div>
  );
};

// ========== SANDIK DÜZENLEME ==========
const SandikDuzenle = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sandik, setSandik] = useState<Sandik | null>(null);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [sonucId, setSonucId] = useState<string | null>(null);
  const [form, setForm] = useState({ kullanilan_oy: 0, gecersiz_oy: 0, oylar: {} as Record<string, number> });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const [{ data: s }, { data: pa }] = await Promise.all([
        supabase.from("sandiklar").select("*").eq("id", id).maybeSingle(),
        supabase.from("partiler").select("*").order("sira"),
      ]);
      setSandik((s as any) ?? null);
      setPartiler((pa ?? []) as any);
      const oylarMap: Record<string, number> = {};
      (pa ?? []).forEach((p: any) => { oylarMap[p.id] = 0; });
      const { data: son } = await supabase.from("sandik_sonuclari").select("*").eq("sandik_id", id).maybeSingle();
      if (son) {
        setSonucId(son.id);
        const { data: ov } = await supabase.from("parti_oylari").select("*").eq("sandik_id", id);
        (ov ?? []).forEach((x: any) => { oylarMap[x.parti_id] = x.oy_sayisi; });
        setForm({ kullanilan_oy: son.kullanilan_oy, gecersiz_oy: son.gecersiz_oy, oylar: oylarMap });
      } else {
        setForm({ kullanilan_oy: 0, gecersiz_oy: 0, oylar: oylarMap });
      }
    })();
  }, [id]);

  const tParti = useMemo(() => Object.values(form.oylar).reduce((a, b) => a + b, 0), [form.oylar]);
  const hata = tParti + form.gecersiz_oy > form.kullanilan_oy;
  const tsHata = !!sandik && sandik.toplam_secmen > 0 && form.kullanilan_oy > sandik.toplam_secmen;

  const save = async () => {
    if (!sandik) return;
    if (hata) return toast.error("Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz.");
    if (tsHata) return toast.error(`Kullanılan oy, toplam seçmen sayısını (${sandik.toplam_secmen}) geçemez.`);
    setBusy(true);
    let sId = sonucId;
    if (!sId) {
      const { data, error } = await supabase.from("sandik_sonuclari").insert({
        sandik_id: sandik.id, kullanilan_oy: form.kullanilan_oy, gecersiz_oy: form.gecersiz_oy,
      }).select().single();
      if (error || !data) { setBusy(false); return toast.error(error?.message || "Hata"); }
      sId = data.id; setSonucId(data.id);
    } else {
      const { error } = await supabase.from("sandik_sonuclari").update({
        kullanilan_oy: form.kullanilan_oy, gecersiz_oy: form.gecersiz_oy,
      }).eq("id", sId);
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    for (const p of partiler) {
      const v = form.oylar[p.id] ?? 0;
      const { data: existing } = await supabase.from("parti_oylari").select("id").eq("sandik_id", sandik.id).eq("parti_id", p.id).maybeSingle();
      if (existing) await supabase.from("parti_oylari").update({ oy_sayisi: v }).eq("id", existing.id);
      else await supabase.from("parti_oylari").insert({ sandik_id: sandik.id, parti_id: p.id, oy_sayisi: v });
    }
    setBusy(false);
    toast.success("Güncellendi");
    navigate("/admin/sandiklar");
  };

  if (!sandik) return <p className="text-muted-foreground">Yükleniyor...</p>;

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <Button variant="ghost" size="sm" onClick={() => navigate("/admin/sandiklar")}><ArrowLeft className="w-4 h-4 mr-1" /> Sandık Listesi</Button>
      <Card>
        <CardHeader><CardTitle className="text-base">Sandık #{sandik.sandik_no}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Toplam Seçmen</Label><NumberInput value={sandik.toplam_secmen} onChange={() => {}} disabled /></div>
            <div><Label>Kullanılan Oy</Label><NumberInput value={form.kullanilan_oy} onChange={(v) => setForm({ ...form, kullanilan_oy: v })} /></div>
          </div>
          <div><Label>Geçersiz Oy</Label><NumberInput value={form.gecersiz_oy} onChange={(v) => setForm({ ...form, gecersiz_oy: v })} /></div>
          <div className="space-y-2">
            <Label>Parti Oyları</Label>
            {partiler.map((p) => (
              <div key={p.id} className="flex items-center gap-2">
                <span className="w-9 h-9 rounded flex items-center justify-center text-xs font-bold text-white overflow-hidden shrink-0" style={{ backgroundColor: p.logo_url ? "hsl(var(--muted))" : (p.renk || "#3b82f6") }}>
                  {p.logo_url ? <img src={p.logo_url} alt={p.ad} className="w-full h-full object-contain" /> : (p.kisaltma || p.ad).slice(0, 3).toUpperCase()}
                </span>
                <span className="flex-1 text-sm truncate">{p.ad}</span>
                <NumberInput className="w-28" value={form.oylar[p.id] ?? 0} onChange={(v) => setForm({ ...form, oylar: { ...form.oylar, [p.id]: v } })} />
              </div>
            ))}
          </div>
          {(hata || tsHata) && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              {hata && <p>⚠ Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz!</p>}
              {tsHata && <p>⚠ Kullanılan oy toplam seçmeni geçemez!</p>}
            </div>
          )}
          <Button onClick={save} disabled={busy || hata || tsHata} className="w-full">Kaydet</Button>
        </CardContent>
      </Card>
    </div>
  );
};

const KpiCard = ({ icon, label, value, extra }: { icon: React.ReactNode; label: string; value: string; extra?: string }) => (
  <Card>
    <CardContent className="p-3 sm:p-6 sm:pt-6">
      <div className="flex items-center gap-1.5 text-muted-foreground text-[11px] sm:text-xs mb-1">{icon} <span className="truncate">{label}</span></div>
      <p className="text-lg sm:text-2xl font-bold tabular-nums break-all">{value}</p>
      {extra && <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">{extra}</p>}
    </CardContent>
  </Card>
);

const AdminDashboard = () => {
  const nav = [
    { to: "/admin", label: "Özet" },
    { to: "/admin/sandiklar", label: "Sandık Verileri" },
  ];
  return (
    <AppShell title="Yönetici Paneli" nav={nav}>
      <Routes>
        <Route index element={<Ozet />} />
        <Route path="sandiklar" element={<SandikListesi />} />
        <Route path="sandiklar/:id" element={<SandikDuzenle />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AppShell>
  );
};

export default AdminDashboard;
