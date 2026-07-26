import { useEffect, useMemo, useState } from "react";
import { Routes, Route, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NumberInput } from "@/components/NumberInput";
import { toast } from "sonner";
import { Pencil, ArrowLeft, RotateCcw, Trash2 } from "lucide-react";
import { InfoPanel } from "@/components/InfoPanel";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { SECIM_TURLERI, SecimTuru, secimLabel, secimKisa, partilerForSandik, KapsamRow, turleriForMode } from "@/lib/secim";
import { useAppMode } from "@/hooks/useAppMode";
import { loadAdayDataset, votablesForSandik, fetchOylarMap, upsertOy, VotableItem } from "@/lib/secimVeri";
import { fetchAllRows } from "@/lib/supabaseFetch";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; logo_url?: string | null; }
interface Il { id: string; ad: string; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Okul { id: string; ad: string; ilce_id: string; }
interface Sandik { id: string; okul_id: string; sandik_no: string; toplam_secmen: number; }
interface Sonuc { id: string; sandik_id: string; kullanilan_oy: number; gecersiz_oy: number; giren_user_id: string | null; secim_turu: SecimTuru; }

const SandikListesi = () => {
  const navigate = useNavigate();
  const { mode } = useAppMode();
  const turler = useMemo(() => turleriForMode(mode), [mode]);
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [okullar, setOkullar] = useState<Okul[]>([]);
  const [sandiklar, setSandiklar] = useState<Sandik[]>([]);
  const [sonuclar, setSonuclar] = useState<Sonuc[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { username: string; full_name: string | null }>>({});
  const [search, setSearch] = useState("");
  const [secim, setSecim] = useState<SecimTuru>(turler[0]);
  useEffect(() => { setSecim(turler[0]); }, [turler]);
  const [busy, setBusy] = useState<null | "reset" | "delete">(null);

  const reload = async () => {
    const [sa, so] = await Promise.all([
      fetchAllRows<Sandik>((from, to) => supabase.from("sandiklar").select("*").range(from, to) as any),
      fetchAllRows<Sonuc>((from, to) => supabase.from("sandik_sonuclari").select("*").range(from, to) as any),
    ]);
    setSandiklar(sa as any);
    setSonuclar(so as any);
  };

  const handleReset = async () => {
    setBusy("reset");
    // Önce parti oyları, sonra sandık sonuçları
    const { error: e1 } = await supabase.from("parti_oylari").delete().not("id", "is", null);
    if (e1) { setBusy(null); return toast.error("Parti oyları silinemedi: " + e1.message); }
    const { error: e2 } = await supabase.from("sandik_sonuclari").delete().not("id", "is", null);
    if (e2) { setBusy(null); return toast.error("Sandık sonuçları silinemedi: " + e2.message); }
    await reload();
    setBusy(null);
    toast.success("Tüm sandık verileri sıfırlandı");
  };

  const handleDeleteAll = async () => {
    setBusy("delete");
    // Bağımlılık sırası: parti_oylari → sandik_sonuclari → musahit_sandik → sandiklar
    const tables: ("parti_oylari" | "sandik_sonuclari" | "musahit_sandik" | "sandiklar")[] =
      ["parti_oylari", "sandik_sonuclari", "musahit_sandik", "sandiklar"];
    for (const t of tables) {
      const { error } = await supabase.from(t).delete().not("id", "is", null);
      if (error) { setBusy(null); return toast.error(`${t} silinemedi: ${error.message}`); }
    }
    await reload();
    setBusy(null);
    toast.success("Tüm sandıklar silindi");
  };

  useEffect(() => {
    (async () => {
      const [il, ilc, ok, sa, so, pr] = await Promise.all([
        supabase.from("iller").select("*").order("plaka"),
        supabase.from("ilceler").select("*"),
        fetchAllRows<Okul>((from, to) => supabase.from("okullar").select("*").range(from, to) as any),
        fetchAllRows<Sandik>((from, to) => supabase.from("sandiklar").select("*").range(from, to) as any),
        fetchAllRows<Sonuc>((from, to) => supabase.from("sandik_sonuclari").select("*").range(from, to) as any),
        fetchAllRows<{ user_id: string; username: string; full_name: string | null }>((from, to) => supabase.from("profiles").select("user_id, username, full_name").range(from, to) as any),
      ]);
      setIller((il.data ?? []) as any); setIlceler((ilc.data ?? []) as any); setOkullar(ok as any);
      setSandiklar(sa as any); setSonuclar(so as any);
      const map: Record<string, any> = {};
      pr.forEach((p: any) => { map[p.user_id] = { username: p.username, full_name: p.full_name }; });
      setProfiles(map);
    })();
  }, []);

  const okulMap = useMemo(() => Object.fromEntries(okullar.map((o) => [o.id, o])), [okullar]);
  const ilceMap = useMemo(() => Object.fromEntries(ilceler.map((i) => [i.id, i])), [ilceler]);
  const ilMap = useMemo(() => Object.fromEntries(iller.map((i) => [i.id, i])), [iller]);
  const sonucByKey = useMemo(() => {
    const m: Record<string, Sonuc> = {};
    sonuclar.forEach((s) => { m[`${s.sandik_id}|${s.secim_turu}`] = s; });
    return m;
  }, [sonuclar]);

  const filtered = useMemo(() => {
    const q = search.toLocaleLowerCase("tr");
    const list = sandiklar.filter((s) => {
      const o = okulMap[s.okul_id];
      const i = o ? ilceMap[o.ilce_id] : undefined;
      const il = i ? ilMap[i.il_id] : undefined;
      const text = `${s.sandik_no} ${o?.ad ?? ""} ${i?.ad ?? ""} ${il?.ad ?? ""}`.toLocaleLowerCase("tr");
      return q ? text.includes(q) : true;
    });
    return list.slice(0, 200);
  }, [sandiklar, okulMap, ilceMap, ilMap, search]);

  return (
    <div className="space-y-4">
      <InfoPanel title="Sonuçlar sayfası — ne yapabilirsiniz?">
        <p>
          Bütün sandıkların listesi. Bir sandığa tıklayarak <strong>süperadmin yetkisiyle</strong>
          oyları düzeltebilir, geçersiz oy ve kullanılan oy sayılarını değiştirebilirsiniz.
        </p>
        <ul>
          <li><strong>Sandık no:</strong> Okul içindeki sandık numarası.</li>
          <li><strong>Toplam Seçmen:</strong> Sandık defterindeki seçmen sayısı. Kullanılan oy bu değeri aşamaz.</li>
          <li><strong>Kullanılan Oy:</strong> Sandıktan çıkan toplam oy pusulası. Parti oyları + geçersiz bu değeri aşamaz.</li>
          <li><strong>Geçersiz Oy:</strong> Her seçim türü için ayrı girilir (yerelde 3-4 kalem, genelde 2 kalem).</li>
          <li><strong>Verileri Sıfırla:</strong> Aktif moddaki tüm sandık sonuçlarını temizler; sandık ve okul tanımlarına dokunmaz.</li>
        </ul>
      </InfoPanel>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-semibold">Sandık Sonuçları ({filtered.length})</h2>
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <input
            className="px-3 py-2 border rounded-lg bg-background text-sm flex-1 sm:w-80"
            placeholder="Sandık no, okul, ilçe veya il ara..."
            value={search} onChange={(e) => setSearch(e.target.value)}
          />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={!!busy}>
                <RotateCcw className="w-4 h-4 sm:mr-1" />
                <span className="hidden sm:inline">Verileri Sıfırla</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Tüm sandık verileri sıfırlansın mı?</AlertDialogTitle>
                <AlertDialogDescription>
                  Tüm sandıklardaki kullanılan oy, geçersiz oy ve parti oyları kalıcı olarak silinir.
                  Sandıklar, okullar ve atamalar korunur. Bu işlem geri alınamaz.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                <AlertDialogAction onClick={handleReset} disabled={busy === "reset"}>
                  {busy === "reset" ? "Sıfırlanıyor..." : "Evet, sıfırla"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" disabled={!!busy}>
                <Trash2 className="w-4 h-4 sm:mr-1" />
                <span className="hidden sm:inline">Tüm Sandıkları Sil</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Tüm sandıklar silinsin mi?</AlertDialogTitle>
                <AlertDialogDescription>
                  Tüm sandıklar, sandık sonuçları, parti oyları ve müşahit-sandık atamaları
                  kalıcı olarak silinir. Okullar, ilçeler ve iller korunur. Bu işlem geri alınamaz.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteAll}
                  disabled={busy === "delete"}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {busy === "delete" ? "Siliniyor..." : "Evet, hepsini sil"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      <Tabs value={secim} onValueChange={(v) => setSecim(v as SecimTuru)}>
        <TabsList className="grid w-full h-auto" style={{ gridTemplateColumns: `repeat(${turler.length}, minmax(0, 1fr))` }}>
          {SECIM_TURLERI.filter((t) => turler.includes(t.value)).map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs sm:text-sm py-2">{t.kisa}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <p className="text-xs text-muted-foreground">{secimLabel(secim)} sonuçları gösteriliyor. Düzenleme tüm seçim türlerini kapsar.</p>
      <div className="grid gap-2">
        {filtered.map((s) => {
          const o = okulMap[s.okul_id]; const i = o ? ilceMap[o.ilce_id] : undefined; const il = i ? ilMap[i.il_id] : undefined;
          const son = sonucByKey[`${s.id}|${secim}`];
          const giren = son?.giren_user_id ? profiles[son.giren_user_id] : null;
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
                <Button size="sm" variant="outline" className="shrink-0" onClick={() => navigate(`/superadmin/sonuclar/${s.id}`)}>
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

const SandikDuzenle = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { mode } = useAppMode();
  const turler = useMemo(() => turleriForMode(mode), [mode]);
  const [sandik, setSandik] = useState<Sandik | null>(null);
  const [il, setIl] = useState<Il | null>(null);
  const [ilce, setIlce] = useState<Ilce | null>(null);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [kapsam, setKapsam] = useState<KapsamRow[]>([]);
  const [adayDs, setAdayDs] = useState<{ adaylar: any[]; ittifaklar: any[]; adayPartileri: any[]; ittifakPartileri?: any[]; ilceBolgeler?: any[] }>({ adaylar: [], ittifaklar: [], adayPartileri: [], ittifakPartileri: [], ilceBolgeler: [] });
  const [step, setStep] = useState<SecimTuru>(turler[0]);
  useEffect(() => { setStep(turler[0]); }, [turler]);
  type FormState = { sonucId: string | null; kullanilan_oy: number; gecersiz_oy: number; oylar: Record<string, number> };
  const empty = (): FormState => ({ sonucId: null, kullanilan_oy: 0, gecersiz_oy: 0, oylar: {} });
  const [forms, setForms] = useState<Partial<Record<SecimTuru, FormState>>>({
    il_belediye: empty(), ilce_belediye: empty(), meclis: empty(), il_meclis: empty(),
    cumhurbaskanligi: empty(), milletvekili: empty(),
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data: s } = await supabase.from("sandiklar").select("*, okullar(ilce_id, ilceler(id, ad, il_id, iller(id, ad)))").eq("id", id).maybeSingle();
      const sandikRow = s as any;
      setSandik(sandikRow ? { id: sandikRow.id, okul_id: sandikRow.okul_id, sandik_no: sandikRow.sandik_no, toplam_secmen: sandikRow.toplam_secmen } : null);
      const ilceRow = sandikRow?.okullar?.ilceler;
      setIlce(ilceRow ? { id: ilceRow.id, ad: ilceRow.ad, il_id: ilceRow.il_id } : null);
      setIl(ilceRow?.iller ? { id: ilceRow.iller.id, ad: ilceRow.iller.ad } : null);

      const [{ data: pa }, { data: kp }, { data: sons }, { data: ovs }] = await Promise.all([
        supabase.from("partiler").select("*").order("sira"),
        supabase.from("parti_secim_kapsam").select("*"),
        supabase.from("sandik_sonuclari").select("*").eq("sandik_id", id),
        supabase.from("parti_oylari").select("*").eq("sandik_id", id),
      ]);
      const adayD = await loadAdayDataset();
      const { data: aoy } = await supabase.from("aday_oylari").select("*").eq("sandik_id", id);
      const { data: ioy } = await supabase.from("ittifak_oylari" as any).select("*").eq("sandik_id", id);
      setAdayDs(adayD);
      setPartiler((pa ?? []) as any);
      setKapsam((kp ?? []) as any);
      const next: Partial<Record<SecimTuru, FormState>> = {
        il_belediye: empty(), ilce_belediye: empty(), meclis: empty(), il_meclis: empty(),
        cumhurbaskanligi: empty(), milletvekili: empty(),
      };
      for (const t of SECIM_TURLERI) {
        const oy: Record<string, number> = {};
        if (t.value === "cumhurbaskanligi") {
          adayD.adaylar.filter((a) => a.secim_turu === "cumhurbaskanligi").forEach((a) => { oy[a.id] = 0; });
        } else {
          (pa ?? []).forEach((p: any) => { oy[p.id] = 0; });
          if (t.value === "milletvekili") {
            // Bağımsız milletvekili adayları: bu ile atanmış olanlar
            const ilId = ilceRow?.il_id ?? null;
            adayD.adaylar
              .filter((a: any) => a.secim_turu === "milletvekili" && a.bagimsiz && a.il_id === ilId)
              .forEach((a: any) => { oy[a.id] = 0; });
          }
        }
        const son = (sons ?? []).find((x: any) => x.secim_turu === t.value);
        if (son) { next[t.value].sonucId = son.id; next[t.value].kullanilan_oy = son.kullanilan_oy; next[t.value].gecersiz_oy = son.gecersiz_oy; }
        if (t.value === "cumhurbaskanligi") {
          (aoy ?? []).forEach((x: any) => { oy[x.aday_id] = x.oy_sayisi; });
        } else {
          (ovs ?? []).filter((x: any) => x.secim_turu === t.value).forEach((x: any) => { oy[x.parti_id] = x.oy_sayisi; });
          if (t.value === "milletvekili") {
            (aoy ?? []).filter((x: any) => x.secim_turu === "milletvekili").forEach((x: any) => { oy[x.aday_id] = x.oy_sayisi; });
            (ioy ?? []).filter((x: any) => x.secim_turu === "milletvekili").forEach((x: any) => { oy[`ittifak:${x.ittifak_id}`] = x.oy_sayisi; });
          }
        }
        next[t.value].oylar = oy;
      }
      setForms(next);
    })();
  }, [id]);

  const aktifVotables = useMemo<VotableItem[]>(() => {
    if (step === "cumhurbaskanligi" || step === "milletvekili") {
      const bolge_id = (adayDs.ilceBolgeler ?? []).find((r: any) => r.ilce_id === ilce?.id)?.bolge_id ?? null;
      return votablesForSandik(step, {
        partiler: partiler.map((p) => ({ ...p, logo_url: p.logo_url ?? null })),
        kapsam,
        adaylar: adayDs.adaylar, ittifaklar: adayDs.ittifaklar, adayPartileri: adayDs.adayPartileri,
        il_id: il?.id ?? null, ilce_id: ilce?.id ?? null,
        bolge_id,
        ittifakPartileri: adayDs.ittifakPartileri,
      });
    }
    if (!il || !ilce) return [];
    return partilerForSandik(partiler, kapsam, step, il.id, ilce.id).map((p: any) => ({
      id: p.id, kind: "parti", ad: p.ad, kisaltma: p.kisaltma, renk: p.renk, logo_url: p.logo_url,
    }));
  }, [partiler, kapsam, step, il, ilce, adayDs]);

  const f = forms[step] ?? empty();
  const setF = (patch: Partial<FormState>) => setForms((prev) => ({ ...prev, [step]: { ...prev[step], ...patch } }));

  const tParti = useMemo(() => aktifVotables.reduce((a, p) => a + (f.oylar[p.id] ?? 0), 0), [aktifVotables, f.oylar]);
  const hata = tParti + f.gecersiz_oy > f.kullanilan_oy;
  const tsHata = !!sandik && sandik.toplam_secmen > 0 && f.kullanilan_oy > sandik.toplam_secmen;

  const save = async () => {
    if (!sandik) return;
    if (hata) return toast.error("Oy toplamı + geçersiz oy, kullanılan oydan büyük olamaz.");
    if (tsHata) return toast.error(`Kullanılan oy, toplam seçmen sayısını (${sandik.toplam_secmen}) geçemez.`);
    setBusy(true);
    let sId = f.sonucId;
    if (!sId) {
      const { data, error } = await supabase.from("sandik_sonuclari").insert({
        sandik_id: sandik.id, secim_turu: step,
        kullanilan_oy: f.kullanilan_oy, gecersiz_oy: f.gecersiz_oy,
      }).select().single();
      if (error || !data) { setBusy(false); return toast.error(error?.message || "Hata"); }
      sId = data.id; setF({ sonucId: data.id });
    } else {
      const { error } = await supabase.from("sandik_sonuclari").update({
        kullanilan_oy: f.kullanilan_oy, gecersiz_oy: f.gecersiz_oy,
      }).eq("id", sId);
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    for (const p of aktifVotables) {
      const v = f.oylar[p.id] ?? 0;
      await upsertOy(sandik.id, step, p.id, v, p.kind);
    }
    setBusy(false);
    toast.success(`${secimKisa(step)} kaydedildi`);
  };

  if (!sandik) return <p className="text-muted-foreground">Yükleniyor...</p>;

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <Button variant="ghost" size="sm" onClick={() => navigate("/superadmin/sonuclar")}><ArrowLeft className="w-4 h-4 mr-1" /> Sonuçlar</Button>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sandık #{sandik.sandik_no}</CardTitle>
          {il && ilce && <p className="text-xs text-muted-foreground">{il.ad} / {ilce.ad}</p>}
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={step} onValueChange={(v) => setStep(v as SecimTuru)}>
            <TabsList className="grid w-full h-auto" style={{ gridTemplateColumns: `repeat(${turler.length}, minmax(0, 1fr))` }}>
              {SECIM_TURLERI.filter((t) => turler.includes(t.value)).map((t) => (
                <TabsTrigger key={t.value} value={t.value} className="text-xs sm:text-sm py-2">{t.kisa}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <div className="grid grid-cols-2 gap-3">
            <div><Label>Toplam Seçmen</Label><NumberInput value={sandik.toplam_secmen} onChange={() => {}} disabled /></div>
            <div><Label>Kullanılan Oy</Label><NumberInput value={f.kullanilan_oy} onChange={(v) => setF({ kullanilan_oy: v })} /></div>
          </div>
          <div><Label>Geçersiz Oy ({secimKisa(step)})</Label><NumberInput value={f.gecersiz_oy} onChange={(v) => setF({ gecersiz_oy: v })} /></div>
          <div className="space-y-2">
            <Label>Parti / Aday Oyları — {secimKisa(step)}</Label>
            {aktifVotables.length === 0 ? (
              <p className="text-sm text-muted-foreground">Bu seçim türü için bu bölgede tanımlı parti/aday yok.</p>
            ) : aktifVotables.map((p) => (
              <div key={p.id} className="flex items-center gap-2">
                <span className="w-9 h-9 rounded flex items-center justify-center text-xs font-bold text-white overflow-hidden shrink-0" style={{ backgroundColor: p.logo_url ? "hsl(var(--muted))" : (p.renk || "#3b82f6") }}>
                  {p.logo_url ? <img src={p.logo_url} alt={p.ad} className="w-full h-full object-contain" /> : (p.kisaltma || p.ad).slice(0, 3).toUpperCase()}
                </span>
                <span className="flex-1 text-sm truncate" title={p.ittifak_ad ? `${p.ad} · ${p.ittifak_ad}` : p.ad}>
                  {p.ad}
                  {p.ittifak_ad && (
                    <span className="text-xs text-muted-foreground ml-2">
                      · <span className="sm:hidden">{p.ittifak_kisaltma || p.ittifak_ad}</span>
                      <span className="hidden sm:inline">{p.ittifak_ad}</span>
                    </span>
                  )}
                </span>
                <NumberInput className="w-28" value={f.oylar[p.id] ?? 0} onChange={(v) => setF({ oylar: { ...f.oylar, [p.id]: v } })} />
              </div>
            ))}
          </div>
          {(hata || tsHata) && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              {hata && <p>⚠ Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz!</p>}
              {tsHata && <p>⚠ Kullanılan oy toplam seçmeni geçemez!</p>}
            </div>
          )}
          <Button onClick={save} disabled={busy || hata || tsHata} className="w-full">{secimKisa(step)} Kaydet</Button>
        </CardContent>
      </Card>
    </div>
  );
};

const Sonuclar = () => (
  <Routes>
    <Route index element={<SandikListesi />} />
    <Route path=":id" element={<SandikDuzenle />} />
  </Routes>
);

export default Sonuclar;
