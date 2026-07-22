import { useEffect, useMemo, useState } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { Users, Vote as VoteIcon, AlertTriangle, CheckCircle2, ArrowLeft } from "lucide-react";
import { SECIM_TURLERI, SecimTuru, secimKisa, turleriForMode, modeLabel, AppMode } from "@/lib/secim";
import { useAppMode } from "@/hooks/useAppMode";
import { useIlAdminIller } from "@/hooks/useIlAdminIller";
import { groupByIttifak, IttifakPartiLink, decoratePartilerWithIttifak, ittifaklarForSecim } from "@/lib/secimVeri";
import DetayliGorunum from "@/pages/admin/DetayliGorunum";
import Kiyaslama from "@/pages/admin/Kiyaslama";
import { fetchAllRows } from "@/lib/supabaseFetch";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; logo_url?: string | null; }
interface PartiWithIttifak extends Parti { ittifak_id?: string | null; }
interface Aday { id: string; ad: string; foto_url: string | null; ittifak_id: string | null; bagimsiz: boolean; sira: number | null; secim_turu: string; renk?: string | null; }
interface Ittifak { id: string; ad: string; kisaltma: string | null; renk: string | null; }
interface AdayOy { id: string; sandik_id: string; aday_id: string; oy_sayisi: number; secim_turu: SecimTuru; }
interface Il { id: string; ad: string; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Okul { id: string; ad: string; ilce_id: string; }
interface Sandik { id: string; okul_id: string; sandik_no: string; toplam_secmen: number; }
interface Sonuc { id: string; sandik_id: string; kullanilan_oy: number; gecersiz_oy: number; giren_user_id: string | null; secim_turu: SecimTuru; }
interface Oy { id: string; sandik_id: string; parti_id: string; oy_sayisi: number; secim_turu: SecimTuru; }

const useDataset = () => {
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [okullar, setOkullar] = useState<Okul[]>([]);
  const [sandiklar, setSandiklar] = useState<Sandik[]>([]);
  const [sonuclar, setSonuclar] = useState<Sonuc[]>([]);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [oylar, setOylar] = useState<Oy[]>([]);
  const [adaylar, setAdaylar] = useState<Aday[]>([]);
  const [ittifaklar, setIttifaklar] = useState<Ittifak[]>([]);
  const [adayOylari, setAdayOylari] = useState<AdayOy[]>([]);
  const [ittifakPartileri, setIttifakPartileri] = useState<IttifakPartiLink[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { username: string; full_name: string | null }>>({});

  const reload = async () => {
    const [il, ilc, ok, sa, so, pa, oy, pr, ad, it, ao, ip] = await Promise.all([
      supabase.from("iller").select("*").order("plaka"),
      supabase.from("ilceler").select("*"),
      fetchAllRows<Okul>((from, to) => supabase.from("okullar").select("*").range(from, to) as any),
      fetchAllRows<Sandik>((from, to) => supabase.from("sandiklar").select("*").range(from, to) as any),
      fetchAllRows<Sonuc>((from, to) => supabase.from("sandik_sonuclari").select("*").range(from, to) as any),
      supabase.from("partiler").select("id, ad, kisaltma, renk, sira, logo_url, ittifak_id").order("sira"),
      fetchAllRows<Oy>((from, to) => supabase.from("parti_oylari").select("*").range(from, to) as any),
      fetchAllRows<{ user_id: string; username: string; full_name: string | null }>((from, to) => supabase.from("profiles").select("user_id, username, full_name").range(from, to) as any),
      supabase.from("adaylar").select("*").order("sira"),
      supabase.from("ittifaklar").select("*"),
      fetchAllRows<AdayOy>((from, to) => supabase.from("aday_oylari").select("*").range(from, to) as any),
      supabase.from("ittifak_partileri" as any).select("*"),
    ]);
    setIller((il.data ?? []) as any); setIlceler((ilc.data ?? []) as any); setOkullar(ok as any);
    setSandiklar(sa as any); setSonuclar(so as any);
    setPartiler((pa.data ?? []) as any); setOylar(oy as any);
    setAdaylar((ad.data ?? []) as any); setIttifaklar((it.data ?? []) as any); setAdayOylari(ao as any);
    setIttifakPartileri((ip.data ?? []) as any);
    const map: Record<string, any> = {};
    pr.forEach((p: any) => { map[p.user_id] = { username: p.username, full_name: p.full_name }; });
    setProfiles(map);
  };
  useEffect(() => { reload(); }, []);

  return { iller, ilceler, okullar, sandiklar, sonuclar, partiler, oylar, adaylar, ittifaklar, adayOylari, ittifakPartileri, profiles, reload };
};

const Ozet = ({ viewMode }: { viewMode: AppMode }) => {
  const ds = useDataset();
  const { ilIds: allowedIlIds, isIlAdmin } = useIlAdminIller();
  const turler = useMemo(() => turleriForMode(viewMode), [viewMode]);
  const [secim, setSecim] = useState<SecimTuru>(turler[0]);
  useEffect(() => { setSecim(turler[0]); }, [turler]);
  const [filIl, setFilIl] = useState("all");
  const [filIlce, setFilIlce] = useState("all");
  const [filOkul, setFilOkul] = useState("all");

  // İl admini için: dropdown'da sadece atanmış iller görünür.
  const allowedIller = useMemo(
    () => isIlAdmin ? ds.iller.filter((i) => allowedIlIds.has(i.id)) : ds.iller,
    [ds.iller, isIlAdmin, allowedIlIds],
  );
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
  const scopedSonuclar = useMemo(() => ds.sonuclar.filter((s) => sandikIds.has(s.sandik_id) && s.secim_turu === secim), [ds.sonuclar, sandikIds, secim]);
  const scopedOylar = useMemo(() => ds.oylar.filter((o) => sandikIds.has(o.sandik_id) && o.secim_turu === secim), [ds.oylar, sandikIds, secim]);
  const scopedAdayOylari = useMemo(() => ds.adayOylari.filter((o) => sandikIds.has(o.sandik_id) && o.secim_turu === secim), [ds.adayOylari, sandikIds, secim]);
  const isGenel = secim === "cumhurbaskanligi";
  const isMilletvekili = secim === "milletvekili";

  const totals = useMemo(() => {
    const tSecmen = scopedSandiklar.reduce((a, s) => a + (s.toplam_secmen || 0), 0);
    const tKullanilan = scopedSonuclar.reduce((a, s) => a + (s.kullanilan_oy || 0), 0);
    const tGecersiz = scopedSonuclar.reduce((a, s) => a + (s.gecersiz_oy || 0), 0);
    const tGecerli = isGenel
      ? scopedAdayOylari.reduce((a, o) => a + (o.oy_sayisi || 0), 0)
      : scopedOylar.reduce((a, o) => a + (o.oy_sayisi || 0), 0);
    return { tSecmen, tKullanilan, tGecersiz, tGecerli };
  }, [scopedSandiklar, scopedSonuclar, scopedOylar, scopedAdayOylari, isGenel]);

  const partiData = useMemo(() => {
    if (isGenel) {
      const sums: Record<string, number> = {};
      scopedAdayOylari.forEach((o) => { sums[o.aday_id] = (sums[o.aday_id] || 0) + (o.oy_sayisi || 0); });
      const total = Object.values(sums).reduce((a, b) => a + b, 0);
      return ds.adaylar
        .filter((a) => a.secim_turu === "cumhurbaskanligi")
        .map((a) => {
          const v = sums[a.id] || 0;
          const it = a.ittifak_id ? ds.ittifaklar.find((x) => x.id === a.ittifak_id) : null;
          return {
            id: a.id,
            name: it?.kisaltma || a.ad,
            ad: a.ad,
            oy: v,
            renk: a.renk || it?.renk || "#3b82f6",
            oran: total > 0 ? (v / total) * 100 : 0,
            foto_url: a.foto_url,
          };
        }).filter((p) => p.oy > 0).sort((a, b) => b.oy - a.oy);
    }
    const sums: Record<string, number> = {};
    scopedOylar.forEach((o) => { sums[o.parti_id] = (sums[o.parti_id] || 0) + (o.oy_sayisi || 0); });
    // Milletvekili modunda ittifaklara grupla → ittifak satırı tek olarak görünsün
    if (isMilletvekili) {
      const decoratedPartiler = decoratePartilerWithIttifak(ds.partiler as any, ds.ittifakPartileri, secim);
      const ittifaklarForType = ittifaklarForSecim(ds.ittifaklar as any[], secim);
      const groups = groupByIttifak(decoratedPartiler as any, ittifaklarForType as any, sums);
      return groups.map((g) => ({
        id: g.id,
        name: g.kisaltma || g.ad,
        ad: g.ad,
        oy: g.oy,
        renk: g.renk,
        oran: g.oran,
        foto_url: null as string | null,
        alt: g.alt,
      }));
    }
    const total = Object.values(sums).reduce((a, b) => a + b, 0);
    return ds.partiler.map((p) => {
      const v = sums[p.id] || 0;
      return { id: p.id, name: p.kisaltma || p.ad, ad: p.ad, oy: v, renk: p.renk || "#3b82f6", oran: total > 0 ? (v / total) * 100 : 0, foto_url: null as string | null, alt: [] as any[] };
    }).filter((p) => p.oy > 0).sort((a, b) => b.oy - a.oy);
  }, [ds.partiler, ds.adaylar, ds.ittifaklar, scopedOylar, scopedAdayOylari, isGenel, isMilletvekili]);

  const katilim = totals.tSecmen > 0 ? (totals.tKullanilan / totals.tSecmen) * 100 : 0;
  const giriliSandik = scopedSonuclar.length;

  return (
    <div className="space-y-4">
      <Tabs value={secim} onValueChange={(v) => setSecim(v as SecimTuru)}>
        <TabsList className="grid w-full h-auto" style={{ gridTemplateColumns: `repeat(${turler.length}, minmax(0, 1fr))` }}>
          {SECIM_TURLERI.filter((t) => turler.includes(t.value)).map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs sm:text-sm py-2">{t.kisa}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Card>
        <CardContent className="pt-6 grid gap-3 md:grid-cols-3">
          <div>
            <Label>İl</Label>
            <Select value={filIl} onValueChange={(v) => { setFilIl(v); setFilIlce("all"); setFilOkul("all"); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value="all">Türkiye Geneli</SelectItem>
                {allowedIller.map((i) => <SelectItem key={i.id} value={i.id}>{i.ad}</SelectItem>)}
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

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <KpiCard icon={<Users className="w-4 h-4" />} label="Toplam Seçmen" value={totals.tSecmen.toLocaleString("tr")} />
        <KpiCard icon={<VoteIcon className="w-4 h-4" />} label="Kullanılan Oy" value={totals.tKullanilan.toLocaleString("tr")} extra={`%${katilim.toFixed(1)} katılım`} />
        <KpiCard icon={<CheckCircle2 className="w-4 h-4 text-success" />} label="Geçerli Oy" value={totals.tGecerli.toLocaleString("tr")} />
        <KpiCard icon={<AlertTriangle className="w-4 h-4 text-warning" />} label="Geçersiz Oy" value={totals.tGecersiz.toLocaleString("tr")} />
      </div>

      <p className="text-sm text-muted-foreground">Girilen sandık ({secimKisa(secim)}): <strong>{giriliSandik}</strong> / {scopedSandiklar.length}</p>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Parti Oy Dağılımı (%)</CardTitle></CardHeader>
          <CardContent className="h-72">
            {partiData.length === 0 ? (
              <p className="text-center text-muted-foreground pt-20">Henüz oy verisi yok.</p>
            ) : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={partiData} dataKey="oy" nameKey="name" outerRadius="70%" label={(e: any) => `${e.name} %${(e.oran ?? 0).toFixed(1)}`}>
                    {partiData.map((p) => <Cell key={p.id} fill={p.renk} />)}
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
            {partiData.length === 0 ? (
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
        <CardHeader><CardTitle className="text-base">{isGenel ? "Aday" : isMilletvekili ? "İttifak / Parti" : "Parti"} Sıralaması — {secimKisa(secim)}</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {partiData.map((p: any, idx) => (
              <div key={p.id} className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="w-6 text-sm font-medium text-muted-foreground">{idx + 1}.</span>
                  {isGenel && p.foto_url ? (
                    <img src={p.foto_url} alt={p.ad} className="w-8 h-8 rounded-full object-cover shrink-0 border" style={{ borderColor: p.renk }} />
                  ) : (
                    <span className="w-3 h-3 rounded shrink-0" style={{ backgroundColor: p.renk }} />
                  )}
                  <span className="font-medium flex-1 truncate">{p.ad}</span>
                  <span className="text-sm tabular-nums">{p.oy.toLocaleString("tr")}</span>
                  <Badge variant="secondary" className="tabular-nums">%{p.oran.toFixed(2)}</Badge>
                </div>
                {isMilletvekili && Array.isArray(p.alt) && p.alt.length > 0 && (
                  <div className="ml-12 pl-3 border-l space-y-0.5">
                    {p.alt.map((s: any) => (
                      <div key={s.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="w-2 h-2 rounded shrink-0" style={{ backgroundColor: s.renk }} />
                        <span className="flex-1 truncate">{s.ad}</span>
                        <span className="tabular-nums">{s.oy.toLocaleString("tr")}</span>
                        <span className="tabular-nums">%{s.oran.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {partiData.length === 0 && <p className="text-sm text-muted-foreground">Veri yok.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const SandikListesi = ({ viewMode }: { viewMode: AppMode }) => {
  const ds = useDataset();
  const { ilIds: allowedIlIds, isIlAdmin } = useIlAdminIller();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const turler = useMemo(() => turleriForMode(viewMode), [viewMode]);
  const [secim, setSecim] = useState<SecimTuru>(turler[0]);
  useEffect(() => { setSecim(turler[0]); }, [turler]);
  const okulMap = useMemo(() => Object.fromEntries(ds.okullar.map((o) => [o.id, o])), [ds.okullar]);
  const ilceMap = useMemo(() => Object.fromEntries(ds.ilceler.map((i) => [i.id, i])), [ds.ilceler]);
  const ilMap = useMemo(() => Object.fromEntries(ds.iller.map((i) => [i.id, i])), [ds.iller]);
  const sonucByKey = useMemo(() => {
    const m: Record<string, Sonuc> = {};
    ds.sonuclar.forEach((s) => { m[`${s.sandik_id}|${s.secim_turu}`] = s; });
    return m;
  }, [ds.sonuclar]);

  const filtered = useMemo(() => {
    const q = search.toLocaleLowerCase("tr");
    const list = ds.sandiklar.filter((s) => {
      const o = okulMap[s.okul_id];
      const i = o ? ilceMap[o.ilce_id] : undefined;
      const il = i ? ilMap[i.il_id] : undefined;
      if (isIlAdmin && (!il || !allowedIlIds.has(il.id))) return false;
      const text = `${s.sandik_no} ${o?.ad ?? ""} ${i?.ad ?? ""} ${il?.ad ?? ""}`.toLocaleLowerCase("tr");
      return q ? text.includes(q) : true;
    });
    return list.slice(0, 200);
  }, [ds.sandiklar, okulMap, ilceMap, ilMap, search, isIlAdmin, allowedIlIds]);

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
      <Tabs value={secim} onValueChange={(v) => setSecim(v as SecimTuru)}>
        <TabsList className="grid w-full h-auto" style={{ gridTemplateColumns: `repeat(${turler.length}, minmax(0, 1fr))` }}>
          {SECIM_TURLERI.filter((t) => turler.includes(t.value)).map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs sm:text-sm py-2">{t.kisa}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <h2 className="text-xl font-semibold">Sandık Verileri ({filtered.length}) — {secimKisa(secim)}</h2>
      <p className="text-xs text-muted-foreground">Görüntüleme modu — değişiklik yapma yetkisi yalnızca süperadminde.</p>
      <div className="grid gap-2">
        {filtered.map((s) => {
          const o = okulMap[s.okul_id]; const i = o ? ilceMap[o.ilce_id] : undefined; const il = i ? ilMap[i.il_id] : undefined;
          const son = sonucByKey[`${s.id}|${secim}`];
          const giren = son?.giren_user_id ? ds.profiles[son.giren_user_id] : null;
          return (
            <Card key={s.id}>
              <CardContent className="py-3">
                <p className="font-medium text-sm truncate">{il?.ad} / {i?.ad} / {o?.ad}</p>
                <p className="text-xs text-muted-foreground break-words">
                  Sandık #{s.sandik_no} · Seçmen: {s.toplam_secmen}
                  {son ? <> · Kullanılan: {son.kullanilan_oy} · Geçersiz: {son.gecersiz_oy}{giren && <> · Giren: {giren.full_name || giren.username}</>}</> : <> · <span className="text-warning">Veri girilmedi</span></>}
                </p>
              </CardContent>
            </Card>
          );
        })}
        {filtered.length === 0 && <p className="text-sm text-muted-foreground">Sandık bulunamadı.</p>}
      </div>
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
  const { mode: activeMode, yerelEnabled, genelEnabled } = useAppMode();
  const [viewMode, setViewMode] = useState<AppMode>(activeMode);
  useEffect(() => { setViewMode(activeMode); }, [activeMode]);
  // Sadece "açık" olan modlar arasında geçiş yapılabilir.
  // Aktif olmayan diğer mod kapalıysa, viewMode toggle'ı gizlenir.
  const otherMode: AppMode = activeMode === "yerel" ? "genel" : "yerel";
  const otherEnabled = otherMode === "yerel" ? yerelEnabled : genelEnabled;
  // Diğer mod kapatıldıysa görünüm aktif moda geri dönsün
  useEffect(() => {
    if (!otherEnabled && viewMode !== activeMode) setViewMode(activeMode);
  }, [otherEnabled, viewMode, activeMode]);
  const nav = [
    { to: "/admin", label: "Detaylı Görünüm" },
    { to: "/admin/ozet", label: "Özet" },
    { to: "/admin/sandiklar", label: "Sandık Verileri" },
    { to: "/admin/kiyaslama", label: "Kıyaslama" },
  ];
  return (
    <AppShell title="Yönetici Paneli" nav={nav}>
      {otherEnabled ? (
        <div className="mb-4 flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground">Görüntüleme modu:</span>
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as AppMode)}>
            <TabsList className="h-8">
              <TabsTrigger value="yerel" className="text-xs px-3">Yerel Seçim</TabsTrigger>
              <TabsTrigger value="genel" className="text-xs px-3">Genel Seçim</TabsTrigger>
            </TabsList>
          </Tabs>
          <Badge variant={viewMode === activeMode ? "secondary" : "outline"} className="text-[10px]">
            {viewMode === activeMode ? `Aktif mod: ${modeLabel(activeMode)}` : `Geçmiş mod görüntüleniyor (aktif: ${modeLabel(activeMode)})`}
          </Badge>
        </div>
      ) : (
        <div className="mb-4">
          <Badge variant="secondary" className="text-[10px]">Aktif mod: {modeLabel(activeMode)}</Badge>
        </div>
      )}
      <Routes>
        <Route index element={<DetayliGorunum viewMode={viewMode} />} />
        <Route path="ozet" element={<Ozet viewMode={viewMode} />} />
        <Route path="sandiklar" element={<SandikListesi viewMode={viewMode} />} />
        <Route path="detayli" element={<Navigate to="/admin" replace />} />
        <Route path="kiyaslama" element={<Kiyaslama viewMode={viewMode} />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AppShell>
  );
};

export default AdminDashboard;
