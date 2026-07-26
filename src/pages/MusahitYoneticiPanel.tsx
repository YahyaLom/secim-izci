import { useEffect, useMemo, useState } from "react";
import { Routes, Route, Navigate, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { NumberInput } from "@/components/NumberInput";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, School, Search, Save, Building2 } from "lucide-react";
import { SECIM_TURLERI, SecimTuru, secimLabel, secimKisa, KapsamRow, turleriForMode, turleriForIl, modeLabel } from "@/lib/secim";
import { useAppMode } from "@/hooks/useAppMode";
import {
  Parti, Aday, Ittifak, AdayPartiLink, VotableItem,
  votablesForSandik, fetchOylarMap, upsertOy, loadAdayDataset, IttifakPartiLink,
} from "@/lib/secimVeri";

interface OkulBilgi { id: string; ad: string; ilce_id: string; ilce_ad: string; il_id: string; il_ad: string; buyuksehir: boolean; }
interface SandikRow {
  id: string; sandik_no: string; toplam_secmen: number; toplam_secmen_locked: boolean;
  okul_id: string; okul_ad: string; ilce_ad: string; il_ad: string; il_id: string; ilce_id: string;
  buyuksehir: boolean;
}
interface Sonuc { id: string; sandik_id: string; secim_turu: SecimTuru; kullanilan_oy: number; gecersiz_oy: number; giren_user_id: string | null; }

// ===================== Liste sayfası =====================
const SandikListesi = ({ okullar, sandiklar, sonuclar, profiles, aktifTurler }: {
  okullar: OkulBilgi[]; sandiklar: SandikRow[]; sonuclar: Sonuc[];
  profiles: Record<string, { username: string; full_name: string | null }>;
  aktifTurler: { value: SecimTuru; label: string; kisa: string }[];
}) => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [okulFil, setOkulFil] = useState<string>("all");
  const [secim, setSecim] = useState<SecimTuru>(aktifTurler[0]?.value ?? "il_belediye");
  useEffect(() => {
    if (!aktifTurler.find((t) => t.value === secim)) setSecim(aktifTurler[0]?.value ?? "il_belediye");
  }, [aktifTurler, secim]);

  const sonucByKey = useMemo(() => {
    const m: Record<string, Sonuc> = {};
    sonuclar.forEach((s) => { m[`${s.sandik_id}|${s.secim_turu}`] = s; });
    return m;
  }, [sonuclar]);

  const filtered = useMemo(() => {
    const q = search.toLocaleLowerCase("tr");
    return sandiklar.filter((s) => {
      if (okulFil !== "all" && s.okul_id !== okulFil) return false;
      if (!q) return true;
      return `${s.sandik_no} ${s.okul_ad} ${s.ilce_ad} ${s.il_ad}`.toLocaleLowerCase("tr").includes(q);
    });
  }, [sandiklar, search, okulFil]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="w-5 h-5 text-primary" /> Sorumlu Olduğum Okullar ({okullar.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setOkulFil("all")}
              className={`px-3 py-1 rounded-full text-xs border ${okulFil === "all" ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}
            >Tümü ({sandiklar.length})</button>
            {okullar.map((o) => {
              const cnt = sandiklar.filter((s) => s.okul_id === o.id).length;
              return (
                <button key={o.id} onClick={() => setOkulFil(o.id)}
                  className={`px-3 py-1 rounded-full text-xs border ${okulFil === o.id ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}
                  title={`${o.il_ad} / ${o.ilce_ad}`}
                >{o.ad} ({cnt})</button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Tabs value={secim} onValueChange={(v) => setSecim(v as SecimTuru)}>
        <TabsList className="grid w-full h-auto" style={{ gridTemplateColumns: `repeat(${aktifTurler.length}, minmax(0, 1fr))` }}>
          {aktifTurler.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs sm:text-sm py-2">{t.kisa}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="relative">
        <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-8" placeholder="Sandık no, okul, ilçe ara..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <p className="text-xs text-muted-foreground">{filtered.length} sandık · {secimLabel(secim)}</p>

      <div className="grid gap-2">
        {filtered.length === 0 && <p className="text-sm text-muted-foreground">Eşleşen sandık yok.</p>}
        {filtered.map((s) => {
          const son = sonucByKey[`${s.id}|${secim}`];
          const giren = son?.giren_user_id ? profiles[son.giren_user_id] : null;
          return (
            <Card key={s.id}>
              <CardContent className="py-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm truncate">{s.okul_ad} • #{s.sandik_no}</p>
                  <p className="text-xs text-muted-foreground break-words">
                    {s.il_ad} / {s.ilce_ad} · Seçmen: {s.toplam_secmen}
                    {son ? <> · Kul: {son.kullanilan_oy} · Geçersiz: {son.gecersiz_oy}{giren && <> · Giren: {giren.full_name || giren.username}</>}</> : <> · <span className="text-warning">Boş</span></>}
                  </p>
                </div>
                <Button size="sm" variant={son ? "outline" : "default"} className="shrink-0" onClick={() => navigate(`/yonetici/sandik/${s.id}`)}>
                  {son ? "Düzenle" : "Veri Gir"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

// ===================== Sandık düzenleme sayfası =====================
const SandikDuzenle = ({ sandiklar, partiler, kapsam, adaylar, ittifaklar, adayPartileri, ittifakPartileri, aktifTurler, reload, currentUserId, ilceBolgeMap }: {
  sandiklar: SandikRow[]; partiler: Parti[]; kapsam: KapsamRow[];
  adaylar: Aday[]; ittifaklar: Ittifak[]; adayPartileri: AdayPartiLink[];
  ittifakPartileri: IttifakPartiLink[];
  aktifTurler: { value: SecimTuru; label: string; kisa: string }[];
  reload: () => void; currentUserId: string;
  ilceBolgeMap?: Record<string, string>;
}) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const sandik = sandiklar.find((s) => s.id === id) ?? null;
  const effectiveTurler = useMemo(
    () => sandik
      ? turleriForIl((aktifTurler[0]?.value === "cumhurbaskanligi" || aktifTurler[0]?.value === "milletvekili") ? "genel" : "yerel", sandik.buyuksehir)
          .map((v) => SECIM_TURLERI.find((x) => x.value === v)!)
      : aktifTurler,
    [aktifTurler, sandik?.buyuksehir],
  );
  const [step, setStep] = useState<SecimTuru>(effectiveTurler[0]?.value ?? "il_belediye");
  useEffect(() => {
    if (!effectiveTurler.find((t) => t.value === step)) setStep(effectiveTurler[0]?.value ?? "il_belediye");
  }, [effectiveTurler, step]);
  type FormState = { sonucId: string | null; kullanilan_oy: number; gecersiz_oy: number; oylar: Record<string, number> };
  const empty = (): FormState => ({ sonucId: null, kullanilan_oy: 0, gecersiz_oy: 0, oylar: {} });
  const [forms, setForms] = useState<Partial<Record<SecimTuru, FormState>>>({});
  const [toplamSecmen, setToplamSecmen] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sandik) return;
    setToplamSecmen(sandik.toplam_secmen);
    (async () => {
      const { data: sons } = await supabase
        .from("sandik_sonuclari").select("*").eq("sandik_id", sandik.id);
      const next: Partial<Record<SecimTuru, FormState>> = {};
      for (const t of effectiveTurler) {
        const fState = empty();
        const son = (sons ?? []).find((x: any) => x.secim_turu === t.value);
        if (son) { fState.sonucId = son.id; fState.kullanilan_oy = son.kullanilan_oy; fState.gecersiz_oy = son.gecersiz_oy; }
        fState.oylar = await fetchOylarMap(sandik.id, t.value);
        next[t.value] = fState;
      }
      setForms(next);
    })();
  }, [sandik?.id, partiler.length, adaylar.length, effectiveTurler]);

  const votables = useMemo<VotableItem[]>(() => {
    if (!sandik) return [];
    return votablesForSandik(step, {
      partiler, kapsam, adaylar, ittifaklar, adayPartileri,
      il_id: sandik.il_id, ilce_id: sandik.ilce_id,
      bolge_id: (ilceBolgeMap && sandik.ilce_id) ? (ilceBolgeMap[sandik.ilce_id] ?? null) : null,
      ittifakPartileri,
    });
  }, [partiler, kapsam, adaylar, ittifaklar, adayPartileri, ittifakPartileri, step, sandik, ilceBolgeMap]);

  const f = forms[step] ?? empty();
  const setF = (patch: Partial<FormState>) => setForms((prev) => ({ ...prev, [step]: { ...(prev[step] ?? empty()), ...patch } }));
  const tOy = useMemo(() => votables.reduce((a, p) => a + (f.oylar[p.id] ?? 0), 0), [votables, f.oylar]);
  const fark = f.kullanilan_oy - (tOy + f.gecersiz_oy);
  const hata = tOy + f.gecersiz_oy > f.kullanilan_oy;
  const effectiveTS = sandik?.toplam_secmen_locked ? (sandik?.toplam_secmen ?? 0) : toplamSecmen;
  const tsHata = !!sandik && effectiveTS > 0 && f.kullanilan_oy > effectiveTS;

  if (!sandik) return <p className="text-muted-foreground">Sandık bulunamadı veya yetkiniz yok.</p>;

  const submit = async () => {
    if (hata) return toast.error("Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz.");
    if (tsHata) return toast.error(`Kullanılan oy, toplam seçmen sayısını (${effectiveTS}) geçemez.`);
    setBusy(true);
    if (!sandik.toplam_secmen_locked && toplamSecmen !== sandik.toplam_secmen) {
      const { error: tsErr } = await supabase.from("sandiklar").update({ toplam_secmen: toplamSecmen }).eq("id", sandik.id);
      if (tsErr) { setBusy(false); return toast.error(tsErr.message); }
    }
    let sId = f.sonucId;
    if (!sId) {
      const { data, error } = await supabase.from("sandik_sonuclari").insert({
        sandik_id: sandik.id, secim_turu: step,
        kullanilan_oy: f.kullanilan_oy, gecersiz_oy: f.gecersiz_oy,
        giren_user_id: currentUserId,
      }).select().single();
      if (error || !data) { setBusy(false); return toast.error(error?.message || "Hata"); }
      sId = data.id; setF({ sonucId: data.id });
    } else {
      const { error } = await supabase.from("sandik_sonuclari").update({
        kullanilan_oy: f.kullanilan_oy, gecersiz_oy: f.gecersiz_oy,
      }).eq("id", sId);
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    for (const p of votables) {
      const v = f.oylar[p.id] ?? 0;
      const { error } = await upsertOy(sandik.id, step, p.id, v, p.kind);
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    setBusy(false);
    toast.success(`${secimKisa(step)} kaydedildi`);
    reload();
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <Button variant="ghost" size="sm" onClick={() => navigate("/yonetici")}><ArrowLeft className="w-4 h-4 mr-1" /> Sandık Listesi</Button>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{sandik.okul_ad} • Sandık #{sandik.sandik_no}</CardTitle>
          <p className="text-xs text-muted-foreground">{sandik.il_ad} / {sandik.ilce_ad}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={step} onValueChange={(v) => setStep(v as SecimTuru)}>
            <TabsList className="grid w-full h-auto" style={{ gridTemplateColumns: `repeat(${effectiveTurler.length}, minmax(0, 1fr))` }}>
              {effectiveTurler.map((t) => {
                const done = !!forms[t.value]?.sonucId;
                return (
                  <TabsTrigger key={t.value} value={t.value} className="text-xs sm:text-sm py-2">
                    {t.kisa} {done && <CheckCircle2 className="w-3 h-3 ml-1 text-success" />}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Toplam Seçmen</Label>
              <NumberInput value={toplamSecmen} onChange={setToplamSecmen} disabled={sandik.toplam_secmen_locked} />
              <p className="text-[11px] text-muted-foreground mt-1">{sandik.toplam_secmen_locked ? "Kilitli." : "Sandığa ortak."}</p>
            </div>
            <div>
              <Label>Kullanılan Oy</Label>
              <NumberInput value={f.kullanilan_oy} onChange={(v) => setF({ kullanilan_oy: v })} />
            </div>
          </div>
          <div>
            <Label>Geçersiz Oy ({secimKisa(step)})</Label>
            <NumberInput value={f.gecersiz_oy} onChange={(v) => setF({ gecersiz_oy: v })} />
          </div>

          <div className="space-y-2">
            <Label>{step === "cumhurbaskanligi" ? "Aday" : "Parti"} Oyları — {secimKisa(step)}</Label>
            {votables.length === 0 ? (
              <p className="text-sm text-muted-foreground">Bu sandık/seçim türü için tanımlı seçenek yok.</p>
            ) : votables.map((p) => (
              <div key={p.id} className="flex items-center gap-2">
                {p.kind === "aday" ? (
                  <Avatar className="w-10 h-10 shrink-0">
                    {p.logo_url ? <AvatarImage src={p.logo_url} /> : null}
                    <AvatarFallback>{p.ad.split(" ").map((s) => s[0]).slice(0, 2).join("")}</AvatarFallback>
                  </Avatar>
                ) : (
                  <span className="w-9 h-9 rounded flex items-center justify-center text-xs font-bold text-white overflow-hidden shrink-0" style={{ backgroundColor: p.logo_url ? "hsl(var(--muted))" : (p.renk || "#3b82f6") }}>
                    {p.logo_url ? <img src={p.logo_url} alt={p.ad} className="w-full h-full object-contain" /> : (p.kisaltma || p.ad).slice(0, 3).toUpperCase()}
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{p.ad}</p>
                  {p.kind === "aday" && p.ittifak_ad && (
                    <p className="text-[10px] text-muted-foreground truncate" title={p.ittifak_ad}>
                      <span className="sm:hidden">{p.ittifak_kisaltma || p.ittifak_ad}</span>
                      <span className="hidden sm:inline">{p.ittifak_ad}</span>
                    </p>
                  )}
                </div>
                <NumberInput className="w-24" value={f.oylar[p.id] ?? 0} onChange={(v) => setF({ oylar: { ...f.oylar, [p.id]: v } })} />
              </div>
            ))}
          </div>

          <div className={`p-3 rounded-lg text-sm ${(hata || tsHata) ? "bg-destructive/10 text-destructive" : "bg-muted"}`}>
            <div className="flex justify-between"><span>{step === "cumhurbaskanligi" ? "Aday" : "Parti"} Oyları:</span><span className="font-medium">{tOy}</span></div>
            <div className="flex justify-between"><span>+ Geçersiz Oy:</span><span className="font-medium">{f.gecersiz_oy}</span></div>
            <div className="flex justify-between border-t pt-1 mt-1"><span>Toplam:</span><span className="font-medium">{tOy + f.gecersiz_oy}</span></div>
            <div className="flex justify-between"><span>Kullanılan Oy:</span><span className="font-medium">{f.kullanilan_oy}</span></div>
            <div className="flex justify-between font-semibold mt-1"><span>Fark:</span><span>{fark}</span></div>
            {hata && <p className="mt-2">⚠ Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz!</p>}
            {tsHata && <p className="mt-2">⚠ Kullanılan oy toplam seçmeni ({effectiveTS}) geçemez!</p>}
          </div>

          <Button onClick={submit} disabled={busy || hata || tsHata} className="w-full">
            <Save className="w-4 h-4 mr-2" /> {secimKisa(step)} Kaydet
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

// ===================== Konteyner =====================
const MusahitYoneticiPanel = () => {
  const { user } = useAuth();
  const { mode } = useAppMode();
  const aktifTurler = useMemo(() => turleriForMode(mode).map((v) => SECIM_TURLERI.find((x) => x.value === v)!), [mode]);
  const [okullar, setOkullar] = useState<OkulBilgi[]>([]);
  const [sandiklar, setSandiklar] = useState<SandikRow[]>([]);
  const [sonuclar, setSonuclar] = useState<Sonuc[]>([]);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [kapsam, setKapsam] = useState<KapsamRow[]>([]);
  const [adaylar, setAdaylar] = useState<Aday[]>([]);
  const [ittifaklar, setIttifaklar] = useState<Ittifak[]>([]);
  const [adayPartileri, setAdayPartileri] = useState<AdayPartiLink[]>([]);
  const [ittifakPartileri, setIttifakPartileri] = useState<IttifakPartiLink[]>([]);
  const [ilceBolgeMap, setIlceBolgeMap] = useState<Record<string, string>>({});
  const [profiles, setProfiles] = useState<Record<string, { username: string; full_name: string | null }>>({});

  const reload = async () => {
    if (!user) return;
    // 1) atanan okul id'leri (FK yok, manuel join)
    const { data: myo, error: myoErr } = await supabase
      .from("musahit_yonetici_okul")
      .select("okul_id")
      .eq("user_id", user.id);
    if (myoErr) { console.error("myo error", myoErr); }
    const assignedOkulIds = Array.from(new Set((myo ?? []).map((r: any) => r.okul_id)));
    let okulList: OkulBilgi[] = [];
    if (assignedOkulIds.length > 0) {
      const [{ data: okulRows }, { data: ilceRows }, { data: ilRows }] = await Promise.all([
        supabase.from("okullar").select("id, ad, ilce_id").in("id", assignedOkulIds),
        supabase.from("ilceler").select("id, ad, il_id"),
        supabase.from("iller").select("id, ad, buyuksehir"),
      ]);
      const ilceMap = Object.fromEntries((ilceRows ?? []).map((i: any) => [i.id, i]));
      const ilMap = Object.fromEntries((ilRows ?? []).map((i: any) => [i.id, i]));
      okulList = (okulRows ?? []).map((o: any) => {
        const ilce = ilceMap[o.ilce_id];
        const il = ilce ? ilMap[ilce.il_id] : null;
        return {
          id: o.id, ad: o.ad,
          ilce_id: o.ilce_id, ilce_ad: ilce?.ad ?? "",
          il_id: ilce?.il_id ?? "", il_ad: il?.ad ?? "",
          buyuksehir: !!il?.buyuksehir,
        };
      });
    }
    okulList.sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
    setOkullar(okulList);
    if (okulList.length === 0) { setSandiklar([]); setSonuclar([]); return; }

    const okulIds = okulList.map((o) => o.id);
    const okulMap = Object.fromEntries(okulList.map((o) => [o.id, o]));

    const [{ data: sa }, { data: pa }, { data: kp }, { data: pr }, adayDs] = await Promise.all([
      supabase.from("sandiklar").select("*").in("okul_id", okulIds).order("sandik_no"),
      supabase.from("partiler").select("*").order("sira"),
      supabase.from("parti_secim_kapsam").select("*"),
      supabase.from("profiles").select("user_id, username, full_name"),
      loadAdayDataset(),
    ]);
    const sandikList: SandikRow[] = (sa ?? []).map((s: any) => {
      const o = okulMap[s.okul_id];
      return {
        id: s.id, sandik_no: s.sandik_no, toplam_secmen: s.toplam_secmen ?? 0,
        toplam_secmen_locked: !!s.toplam_secmen_locked,
        okul_id: s.okul_id, okul_ad: o?.ad ?? "",
        ilce_id: o?.ilce_id ?? "", ilce_ad: o?.ilce_ad ?? "",
        il_id: o?.il_id ?? "", il_ad: o?.il_ad ?? "",
        buyuksehir: !!o?.buyuksehir,
      };
    });
    setSandiklar(sandikList);
    setPartiler((pa ?? []) as any);
    setKapsam((kp ?? []) as any);
    setAdaylar(adayDs.adaylar);
    setIttifaklar(adayDs.ittifaklar);
    setAdayPartileri(adayDs.adayPartileri);
    setIttifakPartileri(adayDs.ittifakPartileri);
    setIlceBolgeMap(Object.fromEntries((adayDs.ilceBolgeler ?? []).map((r) => [r.ilce_id, r.bolge_id])));

    const sandikIds = sandikList.map((s) => s.id);
    if (sandikIds.length > 0) {
      const { data: so } = await supabase.from("sandik_sonuclari").select("*").in("sandik_id", sandikIds);
      setSonuclar((so ?? []) as any);
    } else setSonuclar([]);

    const profMap: Record<string, any> = {};
    (pr ?? []).forEach((p: any) => { profMap[p.user_id] = { username: p.username, full_name: p.full_name }; });
    setProfiles(profMap);
  };

  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [user?.id]);

  if (!user) return null;

  if (okullar.length === 0) {
    return (
      <AppShell title="Müşahit Yöneticisi" nav={[]}>
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          <School className="w-10 h-10 mx-auto mb-3 opacity-50" />
          Size atanmış bir okul bulunmuyor. Süperadmin ile iletişime geçin.
        </CardContent></Card>
      </AppShell>
    );
  }

  return (
    <AppShell title="Müşahit Yöneticisi" nav={[]}>
      <div className="max-w-3xl mx-auto">
        <div className="mb-3 flex justify-end">
          <Badge variant="outline" className="text-[10px]">{modeLabel(mode)}</Badge>
        </div>
        <Routes>
          <Route index element={<SandikListesi okullar={okullar} sandiklar={sandiklar} sonuclar={sonuclar} profiles={profiles} aktifTurler={aktifTurler} />} />
          <Route path="sandik/:id" element={
            <SandikDuzenle
              sandiklar={sandiklar} partiler={partiler} kapsam={kapsam}
              adaylar={adaylar} ittifaklar={ittifaklar} adayPartileri={adayPartileri}
              ittifakPartileri={ittifakPartileri}
              aktifTurler={aktifTurler}
              reload={reload} currentUserId={user.id}
              ilceBolgeMap={ilceBolgeMap}
            />
          } />
          <Route path="*" element={<Navigate to="/yonetici" replace />} />
        </Routes>
      </div>
    </AppShell>
  );
};

export default MusahitYoneticiPanel;
