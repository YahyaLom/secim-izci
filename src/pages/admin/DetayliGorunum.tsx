import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, MapPin, Vote, Users, CheckCircle2, AlertTriangle, Activity, Trophy, LayoutPanelLeft, Maximize2 } from "lucide-react";
import { geoMercator, geoIdentity, geoPath } from "d3-geo";
import { SECIM_TURLERI, SecimTuru, secimKisa, turleriForMode, AppMode } from "@/lib/secim";
import { useIlAdminIller } from "@/hooks/useIlAdminIller";
import { groupByIttifak, IttifakGroupRow, IttifakPartiLink, decoratePartilerWithIttifak, ittifaklarForSecim, computeMilletvekiliDagilimi, ITTIFAK_BARAJ_YUZDE, VekilDagilimRow, applyIttifakDagitim, summarizeBreakdown, RawOyRow, RawIttifakOyRow } from "@/lib/secimVeri";
import ParlamentoChart from "@/components/ParlamentoChart";
import { hesaplaMeclisDagilimi, KoltukSonuc } from "@/lib/meclis";
import { fetchAllRows } from "@/lib/supabaseFetch";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; ittifak_id?: string | null; }
interface Aday { id: string; ad: string; foto_url: string | null; ittifak_id: string | null; bagimsiz: boolean; sira: number | null; secim_turu: string; kisaltma?: string | null; renk?: string | null; il_id?: string | null; }
interface Ittifak { id: string; ad: string; kisaltma: string | null; renk: string | null; secim_turu?: SecimTuru | null; }
interface AdayOy { id: string; sandik_id: string; aday_id: string; oy_sayisi: number; secim_turu: SecimTuru; }
interface Il { id: string; ad: string; milletvekili_sayisi?: number | null; buyuksehir?: boolean | null; nufus?: number | null; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Okul { id: string; ad: string; ilce_id: string; }
interface Sandik { id: string; okul_id: string; sandik_no: string; toplam_secmen: number; }
interface Sonuc { id: string; sandik_id: string; kullanilan_oy: number; gecersiz_oy: number; secim_turu: SecimTuru; }
interface Oy { id: string; sandik_id: string; parti_id: string; oy_sayisi: number; secim_turu: SecimTuru; }
interface Bolge { id: string; il_id: string; ad: string; sira: number; vekil_sayisi: number; }
interface IlceBolge { ilce_id: string; bolge_id: string; }
interface IttifakOy { id: string; sandik_id: string; ittifak_id: string; oy_sayisi: number; secim_turu: SecimTuru; }
interface MeclisKap { id: string; secim_turu: "meclis" | "il_meclis"; il_id: string | null; ilce_id: string | null; toplam_uye: number; kontenjan: number; manuel: boolean; }
interface BelediyeAday {
  id: string;
  parti_id: string;
  secim_turu: "il_belediye" | "ilce_belediye";
  il_id: string | null;
  ilce_id: string | null;
  ad: string;
  foto_url: string | null;
}

// Türkçe karakter normalize: harita "name" alanı vs DB il adlarını eşlemek için
const normalize = (s: string) =>
  s.toLocaleLowerCase("tr")
    .replace(/ı/g, "i").replace(/İ/g, "i")
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9]/g, "");

// Bilinen alias'lar (GeoJSON 'Afyon' iken DB 'Afyonkarahisar' olabilir vb.)
const ALIAS: Record<string, string> = {
  afyon: "afyonkarahisar",
  kahramanmaras: "kahramanmaras",
  k_maras: "kahramanmaras",
  sanliurfa: "sanliurfa",
};

const matchKey = (s: string) => {
  const n = normalize(s);
  return ALIAS[n] ?? n;
};

const DetayliGorunum = ({ viewMode = "yerel", hideNationalStrip = false }: { viewMode?: AppMode; hideNationalStrip?: boolean }) => {
  const { ilIds: allowedIlIds, isIlAdmin } = useIlAdminIller();
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [okullar, setOkullar] = useState<Okul[]>([]);
  const [sandiklar, setSandiklar] = useState<Sandik[]>([]);
  const [sonuclar, setSonuclar] = useState<Sonuc[]>([]);
  const [oylar, setOylar] = useState<Oy[]>([]);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [adaylar, setAdaylar] = useState<Aday[]>([]);
  const [ittifaklar, setIttifaklar] = useState<Ittifak[]>([]);
  const [adayOylari, setAdayOylari] = useState<AdayOy[]>([]);
  const [ittifakPartileri, setIttifakPartileri] = useState<IttifakPartiLink[]>([]);
  const [ittifakOylari, setIttifakOylari] = useState<IttifakOy[]>([]);
  const [belediyeAdaylari, setBelediyeAdaylari] = useState<BelediyeAday[]>([]);
  const [meclisKap, setMeclisKap] = useState<MeclisKap[]>([]);
  const [bolgeler, setBolgeler] = useState<Bolge[]>([]);
  const [ilceBolgeler, setIlceBolgeler] = useState<IlceBolge[]>([]);
  const [selectedBolgeId, setSelectedBolgeId] = useState<string | null>(null); // "all" ise null
  const [geo, setGeo] = useState<any>(null);
  const [ilceGeo, setIlceGeo] = useState<any>(null);
  const [ilceGeoLoading, setIlceGeoLoading] = useState(false);
  const [hoverIlceId, setHoverIlceId] = useState<string | null>(null);
  // İlçe haritası zoom/pan durumu
  const [ilceZoom, setIlceZoom] = useState(1);
  const [ilcePan, setIlcePan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const turler = useMemo(() => turleriForMode(viewMode), [viewMode]);
  const [secim, setSecim] = useState<SecimTuru>(turler[0]);
  useEffect(() => { setSecim(turler[0]); }, [turler]);
  const [seciliIlId, setSeciliIlId] = useState<string | null>(null);
  const [seciliIlceId, setSeciliIlceId] = useState<string | null>(null);
  const [hoverIlId, setHoverIlId] = useState<string | null>(null);
  // Görünüm modu: "kompakt" (harita + yan panel) veya "genis" (tam ekran harita + altta geniş sonuç)
  const [layoutMode, setLayoutMode] = useState<"kompakt" | "genis">("kompakt");
  const isGenis = layoutMode === "genis" && !hideNationalStrip;

  useEffect(() => {
    (async () => {
      const [il, ilc, ok, sa, so, pa, oy, ad, it, ao, ip, ba, mk, bg, ibg, ityo] = await Promise.all([
        supabase.from("iller").select("id, ad, milletvekili_sayisi, buyuksehir, nufus").order("ad"),
        supabase.from("ilceler").select("id, ad, il_id"),
        fetchAllRows<Okul>((from, to) => supabase.from("okullar").select("id, ad, ilce_id").range(from, to) as any),
        fetchAllRows<Sandik>((from, to) => supabase.from("sandiklar").select("id, okul_id, sandik_no, toplam_secmen").range(from, to) as any),
        fetchAllRows<Sonuc>((from, to) => supabase.from("sandik_sonuclari").select("id, sandik_id, kullanilan_oy, gecersiz_oy, secim_turu").range(from, to) as any),
        supabase.from("partiler").select("id, ad, kisaltma, renk, sira, ittifak_id").order("sira"),
        fetchAllRows<Oy>((from, to) => supabase.from("parti_oylari").select("id, sandik_id, parti_id, oy_sayisi, secim_turu").range(from, to) as any),
        supabase.from("adaylar").select("*").order("sira"),
        supabase.from("ittifaklar").select("*"),
        fetchAllRows<AdayOy>((from, to) => supabase.from("aday_oylari").select("id, sandik_id, aday_id, oy_sayisi, secim_turu").range(from, to) as any),
        supabase.from("ittifak_partileri" as any).select("*"),
        supabase.from("belediye_adaylari" as any).select("*"),
        supabase.from("meclis_kapasite").select("id, secim_turu, il_id, ilce_id, toplam_uye, kontenjan, manuel"),
        supabase.from("secim_bolgeleri" as any).select("*").order("sira"),
        supabase.from("ilce_bolge" as any).select("*"),
        fetchAllRows<IttifakOy>((from, to) => supabase.from("ittifak_oylari" as any).select("id, sandik_id, ittifak_id, oy_sayisi, secim_turu").range(from, to) as any),
      ]);
      setIller((il.data ?? []) as any);
      setIlceler((ilc.data ?? []) as any);
      setOkullar(ok as any);
      setSandiklar(sa as any);
      setSonuclar(so as any);
      setPartiler((pa.data ?? []) as any);
      setOylar(oy as any);
      setAdaylar((ad.data ?? []) as any);
      setIttifaklar((it.data ?? []) as any);
      setAdayOylari(ao as any);
      setIttifakPartileri((ip.data ?? []) as any);
      setBelediyeAdaylari((ba.data ?? []) as any);
      setMeclisKap((mk.data ?? []) as any);
      setBolgeler((bg.data ?? []) as any);
      setIlceBolgeler((ibg.data ?? []) as any);
      setIttifakOylari((ityo as any) ?? []);
    })();
    fetch("/maps/tr-cities.json").then((r) => r.json()).then(setGeo).catch(() => setGeo(null));
  }, []);

  // ----- Bölge yardımcıları -----
  const bolgelerByIl = useMemo(() => {
    const m: Record<string, Bolge[]> = {};
    bolgeler.forEach((b) => { (m[b.il_id] ||= []).push(b); });
    Object.values(m).forEach((arr) => arr.sort((a, b) => a.sira - b.sira));
    return m;
  }, [bolgeler]);
  const ilceBolgeMap = useMemo(() => Object.fromEntries(ilceBolgeler.map((r) => [r.ilce_id, r.bolge_id])), [ilceBolgeler]);
  const seciliIlBolgeleri = seciliIlId ? (bolgelerByIl[seciliIlId] ?? []) : [];
  const isCokBolgeli = seciliIlBolgeleri.length > 1;
  useEffect(() => { setSelectedBolgeId(null); }, [seciliIlId]);

  // ----- yardımcı haritalar -----
  const ilByKey = useMemo(() => {
    const m: Record<string, Il> = {};
    iller.forEach((i) => { m[matchKey(i.ad)] = i; });
    return m;
  }, [iller]);

  const okulById = useMemo(() => Object.fromEntries(okullar.map((o) => [o.id, o])), [okullar]);
  const ilceById = useMemo(() => Object.fromEntries(ilceler.map((i) => [i.id, i])), [ilceler]);

  // Sandık → il_id, ilce_id
  const sandikLoc = useMemo(() => {
    const m: Record<string, { il_id: string; ilce_id: string }> = {};
    sandiklar.forEach((s) => {
      const o = okulById[s.okul_id];
      const ic = o ? ilceById[o.ilce_id] : undefined;
      if (ic) m[s.id] = { il_id: ic.il_id, ilce_id: ic.id };
    });
    return m;
  }, [sandiklar, okulById, ilceById]);

  const partiById = useMemo(() => Object.fromEntries(partiler.map((p) => [p.id, p])), [partiler]);
  // Mevcut seçim türü için parti → ittifak eşlemesi (junction'dan)
  const partilerForSecim = useMemo(
    () => decoratePartilerWithIttifak(partiler, ittifakPartileri, secim),
    [partiler, ittifakPartileri, secim],
  );
  const ittifaklarOfSecim = useMemo(() => ittifaklarForSecim(ittifaklar, secim), [ittifaklar, secim]);
  const partiIttifakById = useMemo(() => {
    const m: Record<string, string | null> = {};
    partilerForSecim.forEach((p) => { m[p.id] = p.ittifak_id ?? null; });
    return m;
  }, [partilerForSecim]);
  // Genel modda adayları "parti" gibi muamele etmek için unify et (renk = ittifak rengi, kisaltma vs)
  const isGenel = secim === "cumhurbaskanligi";
  const isMilletvekili = secim === "milletvekili";
  const adayAsParti = useMemo<Parti[]>(() => {
    return adaylar.filter((a) => a.secim_turu === "cumhurbaskanligi").map((a) => {
      const it = a.ittifak_id ? ittifaklar.find((x) => x.id === a.ittifak_id) : null;
      return {
        id: a.id,
        ad: a.ad,
        kisaltma: it?.kisaltma || a.ad.split(" ").slice(-1)[0],
        renk: a.renk || it?.renk || "#3b82f6",
        sira: a.sira ?? 0,
      };
    });
  }, [adaylar, ittifaklar]);
  const adayPartiById = useMemo(() => Object.fromEntries(adayAsParti.map((p) => [p.id, p])), [adayAsParti]);

  // Milletvekili modu için: ittifaklar tek pseudo-parti gibi gösterilir.
  // Pseudo-id: "ittifak:<id>" veya "parti:<id>" — groupByIttifak ile uyumlu.
  const milletvekiliPseudoPartiler = useMemo<Parti[]>(() => {
    const out: Parti[] = [];
    const seenIttifak = new Set<string>();
    partilerForSecim.forEach((p) => {
      if (p.ittifak_id) {
        if (seenIttifak.has(p.ittifak_id)) return;
        seenIttifak.add(p.ittifak_id);
        const it = ittifaklarOfSecim.find((x) => x.id === p.ittifak_id);
        if (!it) return;
        out.push({
          id: `ittifak:${it.id}`,
          ad: it.ad,
          kisaltma: it.kisaltma,
          renk: it.renk || "#3b82f6",
          sira: 0,
        });
      } else {
        out.push({
          id: `parti:${p.id}`,
          ad: p.ad,
          kisaltma: p.kisaltma,
          renk: p.renk,
          sira: p.sira,
        });
      }
    });
    // Bağımsız milletvekili adayları → pseudo parti girdisi
    adaylar
      .filter((a) => a.secim_turu === "milletvekili" && a.bagimsiz)
      .forEach((a) => {
        out.push({
          id: `bagimsiz:${a.id}`,
          ad: a.ad,
          kisaltma: "BĞ",
          renk: a.renk || "#6b7280",
          sira: 999,
        });
      });
    return out;
  }, [partilerForSecim, ittifaklarOfSecim, adaylar]);
  const milletvekiliPseudoById = useMemo(
    () => Object.fromEntries(milletvekiliPseudoPartiler.map((p) => [p.id, p])),
    [milletvekiliPseudoPartiler],
  );

  const effectivePartiById = isGenel ? adayPartiById : isMilletvekili ? milletvekiliPseudoById : partiById;
  const effectivePartiler = isGenel ? adayAsParti : isMilletvekili ? milletvekiliPseudoPartiler : partiler;

  // Milletvekili için ittifak → üye parti_id listesi
  const ittifakUyeleriMv = useMemo<Record<string, string[]>>(() => {
    const m: Record<string, string[]> = {};
    ittifakPartileri.forEach((l) => {
      if (l.secim_turu !== "milletvekili") return;
      (m[l.ittifak_id] ||= []).push(l.parti_id);
    });
    return m;
  }, [ittifakPartileri]);

  // Milletvekili modu için YSK dağıtımı uygulanmış oy listesi + kırılım (kendi vs ortak).
  const mvDagitim = useMemo(() => {
    if (!isMilletvekili) return null;
    const raw: RawOyRow[] = oylar
      .filter((o) => o.secim_turu === "milletvekili")
      .map((o) => ({ sandik_id: o.sandik_id, parti_id: o.parti_id, oy_sayisi: o.oy_sayisi, secim_turu: "milletvekili" }));
    const ittifakRaw: RawIttifakOyRow[] = ittifakOylari
      .filter((o) => o.secim_turu === "milletvekili")
      .map((o) => ({ sandik_id: o.sandik_id, ittifak_id: o.ittifak_id, oy_sayisi: o.oy_sayisi, secim_turu: "milletvekili" }));
    return applyIttifakDagitim(raw, ittifakRaw, ittifakUyeleriMv, "milletvekili");
  }, [isMilletvekili, oylar, ittifakOylari, ittifakUyeleriMv]);

  // Bölgesel hesap (parti oy toplamı) — verilen sandık id seti için
  const oylarBySecim = useMemo(() => {
    if (isGenel) {
      // aday_oylari'nı parti_oylari şekline normalize et: parti_id alanına aday_id koy
      return adayOylari
        .filter((o) => o.secim_turu === secim)
        .map((o) => ({ id: o.id, sandik_id: o.sandik_id, parti_id: o.aday_id, oy_sayisi: o.oy_sayisi, secim_turu: o.secim_turu })) as Oy[];
    }
    if (isMilletvekili) {
      // YSK dağıtımı sonrası ham + dağıtılmış parti oyları
      const base: Oy[] = (mvDagitim?.augmented ?? []).map((r, i) => ({
        id: `mv-${i}`, sandik_id: r.sandik_id, parti_id: r.parti_id, oy_sayisi: r.oy_sayisi, secim_turu: "milletvekili" as SecimTuru,
      }));
      // Bağımsız milletvekili aday oylarını da dahil et (parti_id = aday.id)
      const bagimsizOylar = adayOylari
        .filter((o) => o.secim_turu === "milletvekili")
        .map((o) => ({ id: o.id, sandik_id: o.sandik_id, parti_id: o.aday_id, oy_sayisi: o.oy_sayisi, secim_turu: o.secim_turu })) as Oy[];
      return [...base, ...bagimsizOylar];
    }
    return oylar.filter((o) => o.secim_turu === secim);
  }, [oylar, adayOylari, secim, isGenel, isMilletvekili, mvDagitim]);
  const sonuclarBySecim = useMemo(() => sonuclar.filter((s) => s.secim_turu === secim), [sonuclar, secim]);

  const aggregate = (sandikIds: Set<string>) => {
    const sums: Record<string, number> = {};
    let toplamGecerli = 0, kullanilan = 0, gecersiz = 0;
    oylarBySecim.forEach((o) => {
      if (!sandikIds.has(o.sandik_id)) return;
      let key = o.parti_id;
      if (isMilletvekili) {
        // parti_id → ittifak / parti / bağımsız aday pseudo-id
        const p = partiById[o.parti_id];
        if (p) {
          const itId = partiIttifakById[p.id];
          key = itId ? `ittifak:${itId}` : `parti:${p.id}`;
        } else {
          // Bağımsız aday (adaylar tablosundaki id)
          key = `bagimsiz:${o.parti_id}`;
        }
      }
      sums[key] = (sums[key] || 0) + (o.oy_sayisi || 0);
      toplamGecerli += o.oy_sayisi || 0;
    });
    sonuclarBySecim.forEach((s) => {
      if (!sandikIds.has(s.sandik_id)) return;
      kullanilan += s.kullanilan_oy || 0;
      gecersiz += s.gecersiz_oy || 0;
    });
    const giriliSandik = new Set<string>();
    sonuclarBySecim.forEach((s) => { if (sandikIds.has(s.sandik_id)) giriliSandik.add(s.sandik_id); });
    return { sums, toplamGecerli, kullanilan, gecersiz, giriliSandikSayisi: giriliSandik.size };
  };

  // İl bazlı kazanan partiler
  const ilSandikIds = useMemo(() => {
    const m: Record<string, Set<string>> = {};
    sandiklar.forEach((s) => {
      const loc = sandikLoc[s.id]; if (!loc) return;
      (m[loc.il_id] ||= new Set()).add(s.id);
    });
    return m;
  }, [sandiklar, sandikLoc]);

  const ilSonucMap = useMemo(() => {
    const m: Record<string, { winner: Parti | null; oran: number; toplam: number; veri: boolean }> = {};
    iller.forEach((il) => {
      const ids = ilSandikIds[il.id] ?? new Set<string>();
      const agg = aggregate(ids);
      let winnerId: string | null = null; let max = 0;
      Object.entries(agg.sums).forEach(([pid, v]) => { if (v > max) { max = v; winnerId = pid; } });
      const winner = winnerId ? effectivePartiById[winnerId] ?? null : null;
      m[il.id] = {
        winner,
        oran: agg.toplamGecerli > 0 ? (max / agg.toplamGecerli) * 100 : 0,
        toplam: agg.toplamGecerli,
        veri: agg.toplamGecerli > 0,
      };
    });
    return m;
  }, [iller, ilSandikIds, oylarBySecim, effectivePartiById]);

  // Türkiye geneli
  const allIds = useMemo(() => new Set(sandiklar.map((s) => s.id)), [sandiklar]);
  const genel = useMemo(() => {
    const agg = aggregate(allIds);
    const tSecmen = sandiklar.reduce((a, s) => a + (s.toplam_secmen || 0), 0);
    const ranking = Object.entries(agg.sums)
      .map(([pid, v]) => ({ parti: effectivePartiById[pid], oy: v, oran: agg.toplamGecerli > 0 ? (v / agg.toplamGecerli) * 100 : 0 }))
      .filter((r) => r.parti)
      .sort((a, b) => b.oy - a.oy);
    return { ...agg, tSecmen, toplamSandik: sandiklar.length, ranking };
  }, [allIds, sandiklar, oylarBySecim, effectivePartiById]);

  const katilim = genel.tSecmen > 0 ? (genel.kullanilan / genel.tSecmen) * 100 : 0;
  const sandikIlerleme = genel.toplamSandik > 0 ? (genel.giriliSandikSayisi / genel.toplamSandik) * 100 : 0;

  // ----- harita path'leri (dinamik viewBox + uygun projeksiyon) -----
  const W = 800;
  const PAD = 12;
  const buildPaths = (
    g: any,
    baseHeight: number,
    mode: "mercator" | "identity",
  ) => {
    if (!g || !g.features?.length) {
      return { paths: [] as any[], viewBox: `0 0 ${W} ${baseHeight}`, height: baseHeight };
    }
    // 1) Geçici projeksiyonla gerçek bounds (genişlik/yükseklik) ölç → en-boy oranı koru
    //    identity modunda Y reflect (GeoJSON Y'si negatif/ters)
    const probe =
      mode === "mercator"
        ? geoMercator().fitExtent([[0, 0], [W, baseHeight]], g)
        : (geoIdentity() as any).reflectY(true).fitExtent([[0, 0], [W, baseHeight]], g);
    const probePath = geoPath(probe);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    g.features.forEach((f: any) => {
      const b = probePath.bounds(f);
      if (!isFinite(b[0][0])) return;
      if (b[0][0] < minX) minX = b[0][0];
      if (b[0][1] < minY) minY = b[0][1];
      if (b[1][0] > maxX) maxX = b[1][0];
      if (b[1][1] > maxY) maxY = b[1][1];
    });
    const bw = Math.max(1, maxX - minX);
    const bh = Math.max(1, maxY - minY);
    // 2) Gerçek oranı koruyan hedef kutu kur (genişlik W sabit, yükseklik orana göre)
    const targetH = Math.round((W - PAD * 2) * (bh / bw)) + PAD * 2;
    const proj =
      mode === "mercator"
        ? geoMercator().fitExtent([[PAD, PAD], [W - PAD, targetH - PAD]], g)
        : (geoIdentity() as any).reflectY(true).fitExtent([[PAD, PAD], [W - PAD, targetH - PAD]], g);
    const pathGen = geoPath(proj);
    const paths = g.features.map((f: any, idx: number) => ({
      feature: f,
      idx,
      d: pathGen(f) || "",
      name: f.properties?.name as string,
      centroid: pathGen.centroid(f),
    }));
    return { paths, viewBox: `0 0 ${W} ${targetH}`, height: targetH };
  };

  const ilMap = useMemo(() => {
    const r = buildPaths(geo, 380, "mercator");
    const paths = r.paths.map((p) => {
      const key = matchKey(p.name ?? "");
      return { ...p, key, il: ilByKey[key] };
    });
    return { ...r, paths };
  }, [geo, ilByKey]);
  const mapPaths = ilMap.paths;

  const seciliIl = useMemo(() => iller.find((i) => i.id === seciliIlId) ?? null, [iller, seciliIlId]);

  // İl admini güvenliği: izinli olmayan bir il seçildiyse temizle
  useEffect(() => {
    if (isIlAdmin && seciliIlId && !allowedIlIds.has(seciliIlId)) setSeciliIlId(null);
  }, [isIlAdmin, seciliIlId, allowedIlIds]);

  // Seçilen il için ilçe geojson yükle
  useEffect(() => {
    if (!seciliIl) { setIlceGeo(null); return; }
    const key = matchKey(seciliIl.ad);
    setIlceGeoLoading(true);
    setIlceGeo(null);
    fetch(`/maps/districts/${key}.json`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => setIlceGeo(d))
      .catch(() => setIlceGeo(null))
      .finally(() => setIlceGeoLoading(false));
  }, [seciliIl]);

  // İl detay: ilçeler
  const seciliIlIlceler = useMemo(() => {
    if (!seciliIlId) return [];
    return ilceler.filter((i) => i.il_id === seciliIlId).map((ic) => {
      const okulIds = okullar.filter((o) => o.ilce_id === ic.id).map((o) => o.id);
      const sIds = new Set(sandiklar.filter((s) => okulIds.includes(s.okul_id)).map((s) => s.id));
      const agg = aggregate(sIds);
      let winnerId: string | null = null; let max = 0;
      Object.entries(agg.sums).forEach(([pid, v]) => { if (v > max) { max = v; winnerId = pid; } });
      return {
        ilce: ic,
        winner: winnerId ? effectivePartiById[winnerId] : null,
        oran: agg.toplamGecerli > 0 ? (max / agg.toplamGecerli) * 100 : 0,
        toplam: agg.toplamGecerli,
        sandikSayisi: sIds.size,
        giriliSandik: agg.giriliSandikSayisi,
        veri: agg.toplamGecerli > 0,
      };
    }).sort((a, b) => a.ilce.ad.localeCompare(b.ilce.ad, "tr"));
  }, [seciliIlId, ilceler, okullar, sandiklar, oylarBySecim, effectivePartiById]);

  // İlçe id eşlemesi (geojson 'name' → ilce kaydı)
  const ilceRowById = useMemo(() => {
    const m: Record<string, typeof seciliIlIlceler[number]> = {};
    seciliIlIlceler.forEach((row) => { m[row.ilce.id] = row; });
    return m;
  }, [seciliIlIlceler]);

  const ilceByKey = useMemo(() => {
    const m: Record<string, { id: string; ad: string }> = {};
    if (!seciliIlId) return m;
    ilceler.filter((i) => i.il_id === seciliIlId).forEach((ic) => { m[matchKey(ic.ad)] = ic; });
    return m;
  }, [ilceler, seciliIlId]);

  const ilceMap = useMemo(() => {
    // İlçe geojson dosyaları lon/lat değil, pre-projected SVG koordinatları içeriyor
    // → identity projeksiyon + Y reflect ile ham koordinatları kullan, oranı bounds'tan koru
    const r = buildPaths(ilceGeo, 460, "identity");
    const paths = r.paths.map((p) => {
      const key = matchKey(p.name ?? "");
      const ilce = ilceByKey[key];
      const row = ilce ? ilceRowById[ilce.id] : null;
      return { ...p, ilce, row };
    });
    return { ...r, paths };
  }, [ilceGeo, ilceByKey, ilceRowById]);
  const ilceMapPaths = ilceMap.paths;

  const hoverIlceRow = hoverIlceId ? ilceRowById[hoverIlceId] : null;
  const seciliIlceRow = seciliIlceId ? ilceRowById[seciliIlceId] : null;

  // Reset ilçe seçimi il değişince
  useEffect(() => { setSeciliIlceId(null); }, [seciliIlId]);
  // İl değişince zoom sıfırla
  useEffect(() => { setIlceZoom(1); setIlcePan({ x: 0, y: 0 }); }, [seciliIlId]);

  const seciliIlAgg = useMemo(() => {
    if (!seciliIlId) return null;
    const ids = ilSandikIds[seciliIlId] ?? new Set<string>();
    const agg = aggregate(ids);
    const ranking = Object.entries(agg.sums)
      .map(([pid, v]) => ({ parti: effectivePartiById[pid], oy: v, oran: agg.toplamGecerli > 0 ? (v / agg.toplamGecerli) * 100 : 0 }))
      .filter((r) => r.parti)
      .sort((a, b) => b.oy - a.oy);
    return { ...agg, ranking, toplamSandik: ids.size };
  }, [seciliIlId, ilSandikIds, oylarBySecim, effectivePartiById]);

  const seciliIlceAgg = useMemo(() => {
    if (!seciliIlceId) return null;
    const okulIds = okullar.filter((o) => o.ilce_id === seciliIlceId).map((o) => o.id);
    const ids = new Set(sandiklar.filter((s) => okulIds.includes(s.okul_id)).map((s) => s.id));
    const agg = aggregate(ids);
    const tSecmen = sandiklar
      .filter((s) => okulIds.includes(s.okul_id))
      .reduce((a, s) => a + (s.toplam_secmen || 0), 0);
    const ranking = Object.entries(agg.sums)
      .map(([pid, v]) => ({ parti: effectivePartiById[pid], oy: v, oran: agg.toplamGecerli > 0 ? (v / agg.toplamGecerli) * 100 : 0 }))
      .filter((r) => r.parti)
      .sort((a, b) => b.oy - a.oy);
    return { ...agg, ranking, toplamSandik: ids.size, tSecmen, sandikIds: ids };
  }, [seciliIlceId, okullar, sandiklar, oylarBySecim, effectivePartiById]);

  const hoverIl = hoverIlId ? ilSonucMap[hoverIlId] : null;
  const hoverIlAd = hoverIlId ? iller.find((i) => i.id === hoverIlId)?.ad : null;

  // Belediye aday lookup: secim_turu + scope (il_id veya ilce_id) + parti_id
  const belediyeAdayMap = useMemo(() => {
    const m: Record<string, BelediyeAday> = {};
    belediyeAdaylari.forEach((a) => {
      const scope = a.il_id ?? a.ilce_id;
      if (!scope) return;
      m[`${a.secim_turu}:${scope}:${a.parti_id}`] = a;
    });
    return m;
  }, [belediyeAdaylari]);

  const getBelediyeAday = (parti_id: string, scopeId: string | null | undefined): BelediyeAday | null => {
    if (!scopeId) return null;
    if (secim !== "il_belediye" && secim !== "ilce_belediye") return null;
    return belediyeAdayMap[`${secim}:${scopeId}:${parti_id}`] ?? null;
  };

  // Aktif kapsam (yan panel için): ilçe seçiliyse ilçe, değilse il
  const activeScopeId =
    secim === "ilce_belediye" ? seciliIlceId :
    secim === "il_belediye" ? seciliIlId :
    null;

  // Milletvekili modunda: aktif sandık seti için ittifak grupları (alt parti detayı dahil)
  // + parti bazında (kendi vs ittifak ortak paydan gelen) kırılım.
  const milletvekiliGroupsCtx = useMemo<{
    groups: IttifakGroupRow[];
    breakdown: Record<string, { kendi: number; ortak: number }>;
  } | null>(() => {
    if (!isMilletvekili) return null;
    let ids: Set<string>;
    if (seciliIlceId) {
      const okulIds = okullar.filter((o) => o.ilce_id === seciliIlceId).map((o) => o.id);
      ids = new Set(sandiklar.filter((s) => okulIds.includes(s.okul_id)).map((s) => s.id));
    } else if (isCokBolgeli && selectedBolgeId) {
      const ilceIds = ilceBolgeler.filter((r) => r.bolge_id === selectedBolgeId).map((r) => r.ilce_id);
      const okulIds = okullar.filter((o) => ilceIds.includes(o.ilce_id)).map((o) => o.id);
      ids = new Set(sandiklar.filter((s) => okulIds.includes(s.okul_id)).map((s) => s.id));
    } else if (seciliIlId) {
      ids = ilSandikIds[seciliIlId] ?? new Set();
    } else {
      ids = allIds;
    }
    const sumsByParti: Record<string, number> = {};
    oylarBySecim.forEach((o) => {
      if (!ids.has(o.sandik_id)) return;
      sumsByParti[o.parti_id] = (sumsByParti[o.parti_id] || 0) + (o.oy_sayisi || 0);
    });
    const groups = groupByIttifak(partilerForSecim as any, ittifaklarOfSecim, sumsByParti);
    const breakdown = mvDagitim ? summarizeBreakdown(mvDagitim.breakdown, ids) : {};
    return { groups, breakdown };
  }, [isMilletvekili, seciliIlceId, seciliIlId, okullar, sandiklar, ilSandikIds, allIds, oylarBySecim, partilerForSecim, ittifaklarOfSecim, isCokBolgeli, selectedBolgeId, ilceBolgeler, mvDagitim]);
  const milletvekiliGroups = milletvekiliGroupsCtx?.groups ?? null;
  const mvBreakdownScope = milletvekiliGroupsCtx?.breakdown ?? {};

  // Milletvekili dağılımı: %7 ittifak barajı + il bazlı D'Hondt
  // - Bir il seçiliyse: o ilin sandalye sayısı kullanılır.
  // - İl seçili değilse: TÜM iller için ayrı ayrı hesaplanır ve toplam vekil dağılımı çıkarılır.
  const vekilDagilim = useMemo<{
    rows: VekilDagilimRow[];
    toplamSandalye: number;
    kapsamLabel: string;
  } | null>(() => {
    if (!isMilletvekili) return null;

    // Türkiye geneli parti oyları — baraj kontrolü ülke geneli üzerinden yapılır.
    const ulkeSumsByParti: Record<string, number> = {};
    oylarBySecim.forEach((o) => {
      ulkeSumsByParti[o.parti_id] = (ulkeSumsByParti[o.parti_id] || 0) + (o.oy_sayisi || 0);
    });

    // Belirli bir sandık kümesi ve sandalye sayısı ile D'Hondt hesabı
    const hesaplaCevre = (ids: Set<string>, sandalye: number): VekilDagilimRow[] => {
      const sumsByParti: Record<string, number> = {};
      oylarBySecim.forEach((o) => {
        if (!ids.has(o.sandik_id)) return;
        sumsByParti[o.parti_id] = (sumsByParti[o.parti_id] || 0) + (o.oy_sayisi || 0);
      });
      const { rows } = computeMilletvekiliDagilimi(
        partilerForSecim as any,
        ittifaklarOfSecim,
        sumsByParti,
        sandalye,
        ulkeSumsByParti,
      );
      return rows;
    };

    // Bir bölgenin sandık ID setini üret
    const bolgeSandikIds = (bolgeId: string): Set<string> => {
      const ilceIds = ilceBolgeler.filter((r) => r.bolge_id === bolgeId).map((r) => r.ilce_id);
      const set = new Set<string>();
      sandiklar.forEach((s) => {
        const loc = sandikLoc[s.id];
        if (loc && ilceIds.includes(loc.ilce_id)) set.add(s.id);
      });
      return set;
    };

    const hesaplaIl = (ilId: string): { rows: VekilDagilimRow[]; sandalye: number } => {
      const ilBolge = bolgelerByIl[ilId] ?? [];
      if (ilBolge.length > 1) {
        // Çok bölgeli il: her bölgeyi ayrı D'Hondt'a sok, sonra topla
        const acc = new Map<string, VekilDagilimRow>();
        let toplamSand = 0;
        ilBolge.forEach((b) => {
          toplamSand += b.vekil_sayisi;
          if (b.vekil_sayisi <= 0) return;
          const rows = hesaplaCevre(bolgeSandikIds(b.id), b.vekil_sayisi);
          rows.forEach((r) => {
            const ex = acc.get(r.parti_id);
            if (ex) { ex.oy += r.oy; ex.vekil += r.vekil; } else acc.set(r.parti_id, { ...r });
          });
        });
        return { rows: Array.from(acc.values()), sandalye: toplamSand };
      }
      const il = iller.find((x) => x.id === ilId);
      const sandalye = Math.max(0, il?.milletvekili_sayisi || 0);
      return { rows: hesaplaCevre(ilSandikIds[ilId] ?? new Set(), sandalye), sandalye };
    };

    if (seciliIlId) {
      const il = iller.find((x) => x.id === seciliIlId);
      const ilBolge = bolgelerByIl[seciliIlId] ?? [];
      // Belirli bir bölge seçildiyse sadece o bölge
      if (ilBolge.length > 1 && selectedBolgeId) {
        const b = ilBolge.find((x) => x.id === selectedBolgeId);
        if (b) {
          const rows = hesaplaCevre(bolgeSandikIds(b.id), b.vekil_sayisi);
          return { rows, toplamSandalye: b.vekil_sayisi, kapsamLabel: b.ad };
        }
      }
      const { rows, sandalye } = hesaplaIl(seciliIlId);
      return { rows, toplamSandalye: sandalye, kapsamLabel: il?.ad ?? "" };
    }

    // Türkiye geneli: her il için ayrı D'Hondt sonra toplam
    const toplamRows = new Map<string, VekilDagilimRow>();
    let toplamSandalye = 0;
    iller.forEach((il) => {
      const { rows, sandalye } = hesaplaIl(il.id);
      toplamSandalye += sandalye;
      rows.forEach((r) => {
        const ex = toplamRows.get(r.parti_id);
        if (ex) {
          ex.oy += r.oy;
          ex.vekil += r.vekil;
        } else {
          toplamRows.set(r.parti_id, { ...r });
        }
      });
    });
    const totalOy = Array.from(toplamRows.values()).reduce((a, r) => a + r.oy, 0);
    const rows = Array.from(toplamRows.values())
      .map((r) => ({ ...r, oran: totalOy > 0 ? (r.oy / totalOy) * 100 : 0, ittifak_oran: null, barajaTakildi: false }))
      .sort((a, b) => b.vekil - a.vekil || b.oy - a.oy);
    return { rows, toplamSandalye, kapsamLabel: "Türkiye Geneli" };
  }, [isMilletvekili, seciliIlId, selectedBolgeId, iller, ilSandikIds, oylarBySecim, partilerForSecim, ittifaklarOfSecim, bolgelerByIl, ilceBolgeler, sandiklar, sandikLoc]);

  // ===== Meclis (ilçe / il genel) koltuk dağılımı =====
  // secim === "meclis" + ilçe seçili → o ilçe için
  // secim === "il_meclis" + il seçili → o il için (büyükşehir olmayan)
  const isMeclisTuru = secim === "meclis" || secim === "il_meclis";
  const meclisDagilim = useMemo(() => {
    if (!isMeclisTuru) return null;
    let scopeIds: Set<string> | null = null;
    let kapKey = "";
    let kapsamLabel = "";
    if (secim === "meclis" && seciliIlceId) {
      const okulIds = okullar.filter((o) => o.ilce_id === seciliIlceId).map((o) => o.id);
      scopeIds = new Set(sandiklar.filter((s) => okulIds.includes(s.okul_id)).map((s) => s.id));
      kapKey = `meclis::${seciliIlceId}`;
      kapsamLabel = `${ilceById[seciliIlceId]?.ad ?? ""} İlçe Meclisi`;
    } else if (secim === "il_meclis" && seciliIlId) {
      scopeIds = ilSandikIds[seciliIlId] ?? new Set();
      kapKey = `il_meclis:${seciliIlId}:`;
      const il = iller.find((x) => x.id === seciliIlId);
      kapsamLabel = `${il?.ad ?? ""} İl Genel Meclisi`;
    }
    if (!scopeIds) return null;
    const kap = meclisKap.find((k) => {
      const key = `${k.secim_turu}:${k.il_id ?? ""}:${k.ilce_id ?? ""}`;
      return key === kapKey;
    });
    const toplamUye = kap?.toplam_uye ?? 0;
    const kontenjan = secim === "il_meclis" ? 0 : (kap?.kontenjan ?? 0);
    // Parti oyları topla
    const sums: Record<string, number> = {};
    oylarBySecim.forEach((o) => {
      if (!scopeIds!.has(o.sandik_id)) return;
      sums[o.parti_id] = (sums[o.parti_id] || 0) + (o.oy_sayisi || 0);
    });
    const oylar = Object.entries(sums).map(([parti_id, oy]) => ({ parti_id, oy }));
    const res = hesaplaMeclisDagilimi(oylar, toplamUye, kontenjan);
    return { ...res, toplamUye, kontenjan, kapsamLabel, manuel: !!kap?.manuel };
  }, [isMeclisTuru, secim, seciliIlceId, seciliIlId, okullar, sandiklar, ilSandikIds, meclisKap, oylarBySecim, ilceById, iller]);

  return (
    <div className="space-y-4">
      {/* Header & seçim türü */}
      {!hideNationalStrip ? (
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Detaylı Görünüm</h1>
            <p className="text-sm text-muted-foreground">
              Türkiye geneli canlı sonuç haritası
              {isIlAdmin && <span className="ml-2 text-xs">· Yetkili olduğunuz iller: <strong>{iller.filter((i) => allowedIlIds.has(i.id)).map((i) => i.ad).join(", ") || "—"}</strong></span>}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Tabs value={layoutMode} onValueChange={(v) => setLayoutMode(v as "kompakt" | "genis")}>
              <TabsList className="h-9">
                <TabsTrigger value="kompakt" className="text-xs px-2.5 gap-1.5" title="Kompakt görünüm">
                  <LayoutPanelLeft className="w-3.5 h-3.5" /> Kompakt
                </TabsTrigger>
                <TabsTrigger value="genis" className="text-xs px-2.5 gap-1.5" title="Geniş harita görünümü">
                  <Maximize2 className="w-3.5 h-3.5" /> Geniş
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <Tabs value={secim} onValueChange={(v) => setSecim(v as SecimTuru)}>
              <TabsList>
                {SECIM_TURLERI.filter((t) => turler.includes(t.value)).map((t) => (
                  <TabsTrigger key={t.value} value={t.value}>{t.kisa}</TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-end">
          <Tabs value={secim} onValueChange={(v) => setSecim(v as SecimTuru)}>
            <TabsList>
              {SECIM_TURLERI.filter((t) => turler.includes(t.value)).map((t) => (
                <TabsTrigger key={t.value} value={t.value}>{t.kisa}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      )}

      {/* Ulusal şerit — her zaman görünür (kıyaslamada gizlenir) */}
      {!hideNationalStrip && (
      <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 via-background to-accent/5">
        <CardContent className="pt-5 pb-5 space-y-4">
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
            <NationalKpi icon={<Activity className="w-4 h-4" />} label="Açılan Sandık" value={`${genel.giriliSandikSayisi.toLocaleString("tr")} / ${genel.toplamSandik.toLocaleString("tr")}`} sub={`%${sandikIlerleme.toFixed(1)}`} />
            <NationalKpi icon={<Users className="w-4 h-4" />} label="Toplam Seçmen" value={genel.tSecmen.toLocaleString("tr")} />
            <NationalKpi icon={<Vote className="w-4 h-4" />} label="Kullanılan" value={genel.kullanilan.toLocaleString("tr")} sub={`%${katilim.toFixed(1)} katılım`} />
            <NationalKpi icon={<CheckCircle2 className="w-4 h-4 text-success" />} label="Geçerli" value={genel.toplamGecerli.toLocaleString("tr")} />
            <NationalKpi icon={<AlertTriangle className="w-4 h-4 text-warning" />} label="Geçersiz" value={genel.gecersiz.toLocaleString("tr")} />
          </div>
          {/* Türkiye geneli parti şeridi */}
          {genel.ranking.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Trophy className="w-3.5 h-3.5" /> Türkiye Geneli Oy Oranları — {secimKisa(secim)}
              </div>
              <div className="flex h-6 w-full overflow-hidden rounded-md border">
                {genel.ranking.map((r) => (
                  <div key={r.parti.id}
                    className="h-full transition-all hover:opacity-90"
                    style={{ width: `${r.oran}%`, backgroundColor: r.parti.renk || "#888" }}
                    title={`${r.parti.kisaltma || r.parti.ad} %${r.oran.toFixed(2)}`} />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                {genel.ranking.slice(0, 6).map((r) => (
                  <span key={r.parti.id} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: r.parti.renk || "#888" }} />
                    <span className="font-medium">{r.parti.kisaltma || r.parti.ad}</span>
                    <span className="tabular-nums text-muted-foreground">%{r.oran.toFixed(1)}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      )}

      <div className={hideNationalStrip || isGenis ? "grid gap-4" : "grid gap-4 lg:grid-cols-3"}>
        {/* Harita */}
        <Card className={hideNationalStrip || isGenis ? "overflow-hidden flex flex-col" : "lg:col-span-2 overflow-hidden flex flex-col"}>
          <CardHeader className="pb-2 flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary" />
                {seciliIl ? `${seciliIl.ad}${seciliIlceRow ? ` › ${seciliIlceRow.ilce.ad}` : " — İlçe Görünümü"}` : "Türkiye Haritası"}
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                {seciliIl ? (seciliIlceId ? "İlçe seçili · başka bir ilçeye tıklayın veya seçimi kaldırın" : "Detay için bir ilçeye tıklayın · Türkiye'ye 'Geri'") : "Detay için bir ile tıklayın"}
              </p>
            </div>
            {seciliIl && (
              <Button variant="ghost" size="sm" onClick={() => setSeciliIlId(null)}>
                <ArrowLeft className="w-4 h-4 mr-1" /> Türkiye
              </Button>
            )}
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            {!seciliIl ? (
              <div className="relative">
                <svg viewBox={ilMap.viewBox} className={`w-full h-auto mx-auto block ${isGenis ? "max-h-[85vh]" : "max-h-[640px]"}`} preserveAspectRatio="xMidYMid meet">
                  <defs>
                    <pattern id="noData" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                      <rect width="6" height="6" fill="hsl(var(--muted))" />
                      <line x1="0" y1="0" x2="0" y2="6" stroke="hsl(var(--muted-foreground)/0.25)" strokeWidth="1" />
                    </pattern>
                  </defs>
                  {mapPaths.map((p: any, idx: number) => {
                    const sonuc = p.il ? ilSonucMap[p.il.id] : null;
                    const fill = sonuc?.veri && sonuc.winner ? sonuc.winner.renk || "hsl(var(--primary))" : "url(#noData)";
                    const isHover = hoverIlId && p.il?.id === hoverIlId;
                    const clickable = !isIlAdmin || (p.il && allowedIlIds.has(p.il.id));
                    return (
                      <path key={idx} d={p.d}
                        fill={fill}
                        stroke={isHover ? "hsl(var(--foreground))" : "hsl(var(--background))"}
                        strokeWidth={isHover ? 1.5 : 0.6}
                        opacity={sonuc?.veri ? (0.55 + Math.min(0.45, (sonuc.oran / 100) * 0.9)) : 1}
                        className={clickable ? "cursor-pointer transition-opacity" : "cursor-not-allowed transition-opacity"}
                        onMouseEnter={() => p.il && setHoverIlId(p.il.id)}
                        onMouseLeave={() => setHoverIlId(null)}
                        onClick={() => { if (clickable && p.il) setSeciliIlId(p.il.id); }}
                      />
                    );
                  })}
                  {/* İl isimleri */}
                  {mapPaths.map((p: any, idx: number) => {
                    if (!p.centroid || !isFinite(p.centroid[0])) return null;
                    const label = p.il?.ad ?? p.name ?? "";
                    if (!label) return null;
                    return (
                      <text
                        key={`lbl-${idx}`}
                        x={p.centroid[0]}
                        y={p.centroid[1]}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="pointer-events-none select-none"
                        style={{
                          fontSize: 8,
                          fontWeight: 600,
                          fill: "hsl(var(--foreground))",
                          paintOrder: "stroke",
                          stroke: "hsl(var(--background))",
                          strokeWidth: 2,
                          strokeLinejoin: "round",
                        }}
                      >
                        {label}
                      </text>
                    );
                  })}
                </svg>
                {/* Hover tooltip card */}
                {hoverIlId && hoverIl && (
                  <div className="absolute top-2 right-2 bg-card/95 backdrop-blur border rounded-lg shadow-lg p-3 text-xs min-w-[180px] pointer-events-none">
                    <p className="font-semibold text-sm mb-1">{hoverIlAd}</p>
                    {hoverIl.veri ? (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded" style={{ backgroundColor: hoverIl.winner?.renk || "#888" }} />
                          <span className="font-medium">{hoverIl.winner?.kisaltma || hoverIl.winner?.ad}</span>
                          <span className="tabular-nums ml-auto">%{hoverIl.oran.toFixed(1)}</span>
                        </div>
                        <p className="text-muted-foreground mt-1">Toplam geçerli: {hoverIl.toplam.toLocaleString("tr")}</p>
                      </>
                    ) : <p className="text-muted-foreground">Henüz veri yok</p>}
                  </div>
                )}
                {/* Lejant */}
                <div className="flex flex-wrap items-center gap-3 mt-3 px-1">
                  <span className="text-xs text-muted-foreground">Önde gelen parti:</span>
                  {effectivePartiler.slice(0, 8).map((p) => {
                    const has = Object.values(ilSonucMap).some((v) => v.winner?.id === p.id);
                    if (!has) return null;
                    return (
                      <span key={p.id} className="inline-flex items-center gap-1.5 text-xs">
                        <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: p.renk || "#888" }} />
                        {p.kisaltma || p.ad}
                      </span>
                    );
                  })}
                  <span className="inline-flex items-center gap-1.5 text-xs ml-auto">
                    <span className="w-3 h-3 rounded-sm bg-muted border" />
                    Veri yok
                  </span>
                </div>
              </div>
            ) : ilceGeo && ilceMapPaths.length > 0 ? (
              <div className="relative">
                <div className="absolute top-2 left-2 z-10 flex flex-col gap-1 bg-card/90 backdrop-blur border rounded-md p-1 shadow-sm">
                  <button type="button" className="w-7 h-7 text-sm font-bold hover:bg-muted rounded"
                    onClick={() => setIlceZoom((z) => Math.min(6, z * 1.4))} title="Yakınlaştır">+</button>
                  <button type="button" className="w-7 h-7 text-sm font-bold hover:bg-muted rounded"
                    onClick={() => setIlceZoom((z) => Math.max(1, z / 1.4))} title="Uzaklaştır">−</button>
                  <button type="button" className="w-7 h-7 text-[10px] hover:bg-muted rounded"
                    onClick={() => { setIlceZoom(1); setIlcePan({ x: 0, y: 0 }); }} title="Sıfırla">⟳</button>
                </div>
                <svg viewBox={ilceMap.viewBox}
                  className={`w-full h-auto mx-auto block select-none ${isGenis ? "max-h-[85vh]" : "max-h-[640px]"}`}
                  preserveAspectRatio="xMidYMid meet"
                  style={{ cursor: dragRef.current ? "grabbing" : "grab" }}
                  onWheel={(e) => {
                    e.preventDefault();
                    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
                    setIlceZoom((z) => Math.min(6, Math.max(1, z * factor)));
                  }}
                  onMouseDown={(e) => {
                    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: ilcePan.x, origY: ilcePan.y };
                  }}
                  onMouseMove={(e) => {
                    if (!dragRef.current) return;
                    const dx = e.clientX - dragRef.current.startX;
                    const dy = e.clientY - dragRef.current.startY;
                    setIlcePan({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
                  }}
                  onMouseUp={() => { dragRef.current = null; }}
                  onMouseLeave={() => { dragRef.current = null; setHoverIlceId(null); }}
                >
                  <defs>
                    <pattern id="noDataIlce" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                      <rect width="6" height="6" fill="hsl(var(--muted))" />
                      <line x1="0" y1="0" x2="0" y2="6" stroke="hsl(var(--muted-foreground)/0.25)" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <g transform={`translate(${ilcePan.x} ${ilcePan.y}) scale(${ilceZoom})`}>
                  {ilceMapPaths.map((p) => {
                    const fill = p.row?.veri && p.row.winner ? p.row.winner.renk || "hsl(var(--primary))" : "url(#noDataIlce)";
                    const isHover = hoverIlceId && p.ilce?.id === hoverIlceId;
                    const isSelected = seciliIlceId && p.ilce?.id === seciliIlceId;
                    const bolgeOfIlce = p.ilce ? ilceBolgeMap[p.ilce.id] : undefined;
                    const outOfBolge = isCokBolgeli && selectedBolgeId && bolgeOfIlce !== selectedBolgeId;
                    return (
                      <path key={p.idx} d={p.d}
                        fill={outOfBolge ? "hsl(var(--muted))" : fill}
                        stroke={isSelected ? "hsl(var(--primary))" : isHover ? "hsl(var(--foreground))" : "hsl(var(--background))"}
                        strokeWidth={(isSelected ? 2 : isHover ? 1.5 : 0.6) / ilceZoom}
                        opacity={outOfBolge ? 0.18 : (p.row?.veri ? (0.55 + Math.min(0.45, ((p.row.oran || 0) / 100) * 0.9)) : 1)}
                        className={outOfBolge ? "cursor-not-allowed" : "cursor-pointer transition-opacity"}
                        onMouseEnter={() => { if (!outOfBolge && p.ilce) setHoverIlceId(p.ilce.id); }}
                        onMouseLeave={() => setHoverIlceId(null)}
                        onClick={() => { if (!outOfBolge && p.ilce) setSeciliIlceId(p.ilce.id === seciliIlceId ? null : p.ilce.id); }}
                      />
                    );
                  })}
                  {/* İlçe isimleri */}
                  {ilceMapPaths.map((p) => {
                    if (!p.centroid || !isFinite(p.centroid[0])) return null;
                    const label = p.ilce?.ad ?? p.name ?? "";
                    if (!label) return null;
                    const bolgeOfIlce = p.ilce ? ilceBolgeMap[p.ilce.id] : undefined;
                    const outOfBolge = isCokBolgeli && selectedBolgeId && bolgeOfIlce !== selectedBolgeId;
                    return (
                      <text
                        key={`ilce-lbl-${p.idx}`}
                        x={p.centroid[0]}
                        y={p.centroid[1]}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        className="pointer-events-none select-none"
                        opacity={outOfBolge ? 0.25 : 1}
                        style={{
                          fontSize: 9 / ilceZoom,
                          fontWeight: 600,
                          fill: "hsl(var(--foreground))",
                          paintOrder: "stroke",
                          stroke: "hsl(var(--background))",
                          strokeWidth: 2.2 / ilceZoom,
                          strokeLinejoin: "round",
                        }}
                      >
                        {label}
                      </text>
                    );
                  })}
                  </g>
                </svg>
                {hoverIlceId && hoverIlceRow && (
                  <div className="absolute top-2 right-2 bg-card/95 backdrop-blur border rounded-lg shadow-lg p-3 text-xs min-w-[200px] pointer-events-none">
                    <p className="font-semibold text-sm mb-1">{hoverIlceRow.ilce.ad}</p>
                    {hoverIlceRow.veri ? (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded" style={{ backgroundColor: hoverIlceRow.winner?.renk || "#888" }} />
                          <span className="font-medium">{hoverIlceRow.winner?.kisaltma || hoverIlceRow.winner?.ad}</span>
                          <span className="tabular-nums ml-auto">%{hoverIlceRow.oran.toFixed(1)}</span>
                        </div>
                        <p className="text-muted-foreground mt-1">Geçerli: {hoverIlceRow.toplam.toLocaleString("tr")}</p>
                        <p className="text-muted-foreground">Sandık: {hoverIlceRow.giriliSandik}/{hoverIlceRow.sandikSayisi}</p>
                      </>
                    ) : (
                      <p className="text-muted-foreground">Henüz veri yok · Sandık: {hoverIlceRow.sandikSayisi}</p>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3 mt-3 px-1">
                  <span className="text-xs text-muted-foreground">Önde gelen parti:</span>
                  {effectivePartiler.map((p) => {
                    const has = seciliIlIlceler.some((r) => r.winner?.id === p.id);
                    if (!has) return null;
                    return (
                      <span key={p.id} className="inline-flex items-center gap-1.5 text-xs">
                        <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: p.renk || "#888" }} />
                        {p.kisaltma || p.ad}
                      </span>
                    );
                  })}
                  <span className="inline-flex items-center gap-1.5 text-xs ml-auto">
                    <span className="w-3 h-3 rounded-sm bg-muted border" />
                    Veri yok
                  </span>
                </div>
              </div>
            ) : ilceGeoLoading ? (
              <div className="h-[400px] flex items-center justify-center text-sm text-muted-foreground">İlçe haritası yükleniyor…</div>
            ) : (
              // Harita yoksa ızgara fallback
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-[460px] overflow-y-auto pr-1">
                {seciliIlIlceler.map((row) => (
                  <div key={row.ilce.id}
                    className="rounded-lg border p-3 transition hover:shadow-md"
                    style={{
                      borderColor: row.veri ? (row.winner?.renk || "transparent") : undefined,
                      backgroundColor: row.veri && row.winner?.renk ? `${row.winner.renk}14` : undefined,
                    }}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-sm">{row.ilce.ad}</p>
                      {row.veri && row.winner ? (
                        <Badge style={{ backgroundColor: row.winner.renk || "#888", color: "#fff" }} className="border-0">
                          {row.winner.kisaltma || row.winner.ad}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">veri yok</Badge>
                      )}
                    </div>
                    <div className="mt-2 text-xs text-muted-foreground flex justify-between">
                      <span>Sandık: {row.giriliSandik}/{row.sandikSayisi}</span>
                      {row.veri && <span className="tabular-nums font-medium text-foreground">%{row.oran.toFixed(1)}</span>}
                    </div>
                  </div>
                ))}
                {seciliIlIlceler.length === 0 && <p className="text-sm text-muted-foreground">İlçe bulunamadı.</p>}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Yan panel: ya seçili il sonucu ya da küresel sıralama */}
        <Card className={`flex flex-col ${isGenis ? "detayli-genis" : ""}`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="w-4 h-4 text-primary" />
              {seciliIlceRow ? `${seciliIlceRow.ilce.ad} Sıralaması` : seciliIl ? `${seciliIl.ad} Sıralaması` : "Türkiye Geneli Sıralama"}
            </CardTitle>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">{secimKisa(secim)}</p>
              {seciliIlceId && (
                <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => setSeciliIlceId(null)}>
                  <ArrowLeft className="w-3 h-3 mr-1" /> İl
                </Button>
              )}
            </div>
            {isMilletvekili && isCokBolgeli && (
              <div className="flex flex-wrap gap-1 mt-2">
                <button
                  type="button"
                  className={`px-2 py-0.5 rounded text-[10px] border ${selectedBolgeId === null ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}
                  onClick={() => setSelectedBolgeId(null)}
                >Tümü</button>
                {seciliIlBolgeleri.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`px-2 py-0.5 rounded text-[10px] border ${selectedBolgeId === b.id ? "bg-primary text-primary-foreground border-primary" : "bg-background"}`}
                    onClick={() => setSelectedBolgeId(b.id)}
                    title={`${b.vekil_sayisi} vekil`}
                  >{b.sira}. Bölge · {b.vekil_sayisi}</button>
                ))}
              </div>
            )}
          </CardHeader>
          <CardContent className={`space-y-2 flex-1 overflow-y-auto min-h-0 ${isGenis ? "max-h-none" : "max-h-[720px]"}`}>
            {(() => {
              // Milletvekili modunda: ittifak grupları (alt parti detayı ile)
              if (isMilletvekili && milletvekiliGroups) {
                if (milletvekiliGroups.length === 0) {
                  return <p className="text-sm text-muted-foreground py-8 text-center">Henüz oy verisi yok.</p>;
                }
                return milletvekiliGroups.map((g, idx) => {
                  // İttifak grubu için toplam ortak pay = alt üyelerin ortak payları toplamı
                  const grOrtak = g.kind === "ittifak"
                    ? g.alt.reduce((a, s) => a + (mvBreakdownScope[s.id]?.ortak ?? 0), 0)
                    : (mvBreakdownScope[g.id.replace(/^parti:/, "")]?.ortak ?? 0);
                  const grKendi = Math.max(0, g.oy - grOrtak);
                  const grTitle = grOrtak > 0
                    ? `Toplam: ${g.oy.toLocaleString("tr")}\nTek başına: ${grKendi.toLocaleString("tr")}\nİttifak ortak oyundan: +${grOrtak.toLocaleString("tr")}`
                    : `Toplam: ${g.oy.toLocaleString("tr")}`;
                  return (
                  <div key={g.id} className="space-y-1" title={grTitle}>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="w-5 text-xs font-semibold text-muted-foreground">{idx + 1}</span>
                      <span className="w-3 h-3 rounded shrink-0" style={{ backgroundColor: g.renk }} />
                      <span className="font-medium flex-1 truncate">
                        {g.kind === "ittifak" ? `${g.ad} İttifakı` : (g.kisaltma || g.ad)}
                      </span>
                      <span className="tabular-nums text-xs">{g.oy.toLocaleString("tr")}</span>
                      <Badge variant="secondary" className="tabular-nums text-xs">%{g.oran.toFixed(1)}</Badge>
                    </div>
                    {grOrtak > 0 && (
                      <div className="ml-7 text-[10px] text-muted-foreground">
                        Tek başına: {grKendi.toLocaleString("tr")} · Ortak paydan: +{grOrtak.toLocaleString("tr")}
                      </div>
                    )}
                    <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${g.oran}%`, backgroundColor: g.renk }} />
                    </div>
                    {g.kind === "ittifak" && g.alt.length > 0 && (
                      <div className="ml-7 pl-2 border-l space-y-0.5 mt-1">
                        {g.alt.map((s) => {
                          const br = mvBreakdownScope[s.id] ?? { kendi: 0, ortak: 0 };
                          const tip = br.ortak > 0
                            ? `Toplam: ${s.oy.toLocaleString("tr")}\nTek başına: ${br.kendi.toLocaleString("tr")}\nOrtak paydan: +${br.ortak.toLocaleString("tr")}`
                            : `Toplam: ${s.oy.toLocaleString("tr")}`;
                          return (
                          <div key={s.id} className="flex items-center gap-2 text-[11px] text-muted-foreground" title={tip}>
                            <span className="w-2 h-2 rounded shrink-0" style={{ backgroundColor: s.renk }} />
                            <span className="flex-1 truncate">{s.kisaltma || s.ad}</span>
                            <span className="tabular-nums">{s.oy.toLocaleString("tr")}</span>
                            {br.ortak > 0 && (
                              <span className="tabular-nums text-[10px] opacity-70">(+{br.ortak.toLocaleString("tr")})</span>
                            )}
                            <span className="tabular-nums">%{s.oran.toFixed(1)}</span>
                          </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  );
                });
              }
              const activeRanking = seciliIlceAgg ? seciliIlceAgg.ranking
                : seciliIl ? seciliIlAgg?.ranking
                : genel.ranking;
              return activeRanking?.length ? (
                activeRanking.map((r, idx) => (
                  (() => {
                    const cbAday = isGenel ? adaylar.find((a) => a.id === r.parti.id && a.secim_turu === "cumhurbaskanligi") : null;
                    const aday = cbAday
                      ? { ad: cbAday.ad, foto_url: cbAday.foto_url }
                      : getBelediyeAday(r.parti.id, activeScopeId);
                    const partiFull = partiById[r.parti.id];
                    const partiLogo = (partiFull as any)?.logo_url as string | undefined;
                    const ittifakLogo = cbAday?.ittifak_id
                      ? (ittifaklar.find((x) => x.id === cbAday.ittifak_id) as any)?.logo_url as string | undefined
                      : undefined;
                    const overlayLogo = partiLogo || ittifakLogo;
                    return (
                      <div key={r.parti.id} className="space-y-1">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="w-5 text-xs font-semibold text-muted-foreground">{idx + 1}</span>
                          {aday ? (
                            <div className="relative shrink-0">
                              <Avatar className="w-8 h-8 border-2" style={{ borderColor: r.parti.renk || "#888" }}>
                                {aday.foto_url ? <AvatarImage src={aday.foto_url} alt={aday.ad} /> : null}
                                <AvatarFallback className="text-[10px]">{aday.ad.split(" ").map((s) => s[0]).slice(0, 2).join("")}</AvatarFallback>
                              </Avatar>
                              {(!cbAday || overlayLogo) && (
                                <div
                                  className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border border-background overflow-hidden flex items-center justify-center text-white text-[7px] font-bold"
                                  style={{ backgroundColor: overlayLogo ? "white" : (r.parti.renk || "#888") }}
                                  title={r.parti.ad}
                                >
                                  {overlayLogo ? <img src={overlayLogo} alt="" className="w-full h-full object-contain" /> : (r.parti.kisaltma || r.parti.ad).slice(0, 2)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="w-3 h-3 rounded shrink-0" style={{ backgroundColor: r.parti.renk || "#888" }} />
                          )}
                          <div className="flex-1 min-w-0">
                            {aday ? (
                              <>
                                <p className="font-medium truncate leading-tight">{aday.ad}</p>
                                <p className="text-[10px] text-muted-foreground truncate">{r.parti.kisaltma || r.parti.ad}</p>
                              </>
                            ) : (
                              <span className="font-medium truncate block">{r.parti.kisaltma || r.parti.ad}</span>
                            )}
                          </div>
                          <span className="tabular-nums text-xs">{r.oy.toLocaleString("tr")}</span>
                          <Badge variant="secondary" className="tabular-nums text-xs">%{r.oran.toFixed(1)}</Badge>
                        </div>
                        <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${r.oran}%`, backgroundColor: r.parti.renk || "#888" }} />
                        </div>
                      </div>
                    );
                  })()
                ))
              ) : (
                <p className="text-sm text-muted-foreground py-8 text-center">Henüz oy verisi yok.</p>
              );
            })()}
            {seciliIlceAgg ? (
              <div className="border-t pt-3 mt-3 text-xs text-muted-foreground space-y-1">
                <p>Sandık: <strong className="text-foreground">{seciliIlceAgg.giriliSandikSayisi}/{seciliIlceAgg.toplamSandik}</strong></p>
                <p>Toplam seçmen: <strong className="text-foreground">{seciliIlceAgg.tSecmen.toLocaleString("tr")}</strong></p>
                <p>Kullanılan: <strong className="text-foreground">{seciliIlceAgg.kullanilan.toLocaleString("tr")}</strong></p>
                <p>Geçerli oy: <strong className="text-foreground">{seciliIlceAgg.toplamGecerli.toLocaleString("tr")}</strong></p>
                <p>Geçersiz: <strong className="text-foreground">{seciliIlceAgg.gecersiz.toLocaleString("tr")}</strong></p>
              </div>
            ) : seciliIl && seciliIlAgg && (
              <div className="border-t pt-3 mt-3 text-xs text-muted-foreground space-y-1">
                <p>Sandık: <strong className="text-foreground">{seciliIlAgg.giriliSandikSayisi}/{seciliIlAgg.toplamSandik}</strong></p>
                <p>Geçerli oy: <strong className="text-foreground">{seciliIlAgg.toplamGecerli.toLocaleString("tr")}</strong></p>
                <p>Geçersiz: <strong className="text-foreground">{seciliIlAgg.gecersiz.toLocaleString("tr")}</strong></p>
              </div>
            )}
            {isMilletvekili && vekilDagilim && vekilDagilim.toplamSandalye > 0 && (
              <div className="border-t pt-3 mt-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-primary" />
                    Milletvekili Dağılımı
                  </p>
                  <Badge variant="outline" className="text-[10px]">
                    %{ITTIFAK_BARAJ_YUZDE} baraj · {vekilDagilim.toplamSandalye} sandalye
                  </Badge>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {vekilDagilim.kapsamLabel} · D'Hondt · İttifak %{ITTIFAK_BARAJ_YUZDE}'yi geçerse içindeki partiler bağımsız olarak vekil hesabına girer.
                </p>
                {vekilDagilim.rows.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2 text-center">Henüz oy verisi yok.</p>
                ) : (
                  <>
                    <div className="rounded-lg border bg-background/40 p-2">
                      <ParlamentoChart
                        seats={vekilDagilim.rows
                          .filter((r) => r.vekil > 0)
                          .map((r) => ({
                            parti_id: r.parti_id,
                            ad: r.ad,
                            kisaltma: r.kisaltma,
                            renk: r.renk,
                            vekil: r.vekil,
                          }))}
                        toplamSandalye={vekilDagilim.toplamSandalye}
                      />
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-center mt-1">
                        {vekilDagilim.rows
                          .filter((r) => r.vekil > 0)
                          .map((r) => (
                            <div key={r.parti_id} className="flex items-center gap-1 text-[10px]">
                              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: r.renk }} />
                              <span className="font-medium">{r.kisaltma || r.ad}</span>
                              <span className="text-muted-foreground tabular-nums">{r.vekil}</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  <div className="space-y-1">
                    {vekilDagilim.rows.map((r) => (
                      <div
                        key={r.parti_id}
                        className={`flex items-center gap-2 text-xs p-1.5 rounded ${r.barajaTakildi ? "opacity-50" : ""}`}
                      >
                        <span className="w-3 h-3 rounded shrink-0" style={{ backgroundColor: r.renk }} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="font-medium truncate">{r.kisaltma || r.ad}</span>
                            {r.ittifak_ad && (
                              <span
                                className="text-[9px] px-1 rounded shrink-0"
                                style={{ backgroundColor: (r.ittifak_renk || "#888") + "22", color: r.ittifak_renk || undefined }}
                                title={`İttifak: ${r.ittifak_ad} (%${(r.ittifak_oran ?? 0).toFixed(1)})`}
                              >
                                {r.ittifak_kisaltma || r.ittifak_ad}
                              </span>
                            )}
                            {r.barajaTakildi && (
                              <span className="text-[9px] text-destructive shrink-0">baraj altı</span>
                            )}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {r.oy.toLocaleString("tr")} oy · %{r.oran.toFixed(1)}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-base font-bold tabular-nums" style={{ color: r.vekil > 0 ? r.renk : undefined }}>
                            {r.vekil}
                          </div>
                          <div className="text-[9px] text-muted-foreground">vekil</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  </>
                )}
              </div>
            )}
            {isMilletvekili && vekilDagilim && vekilDagilim.toplamSandalye === 0 && (
              <div className="border-t pt-3 mt-3 text-xs text-muted-foreground">
                Milletvekili dağılımı için Süperadmin → İl/İlçe/Okul ekranından her ile düşen milletvekili sayısı girilmelidir.
              </div>
            )}
            {isMeclisTuru && meclisDagilim && meclisDagilim.toplamUye > 0 && (
              <div className="border-t pt-3 mt-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-primary" />
                    Meclis Koltuk Dağılımı
                  </p>
                  <Badge variant="outline" className="text-[10px]">
                    %10 baraj · {meclisDagilim.toplamUye} üye{meclisDagilim.kontenjan > 0 ? ` · ${meclisDagilim.kontenjan} kontenjan` : ""}
                  </Badge>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {meclisDagilim.kapsamLabel} · %10 altı partiler elenir{meclisDagilim.kontenjan > 0 ? `, 1. partiye ${meclisDagilim.kontenjan} kontenjan koltuk verilir` : ""}, kalan koltuklar D'Hondt ile dağıtılır.
                </p>
                {meclisDagilim.dagilim.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2 text-center">Henüz oy verisi yok veya baraj üstü parti yok.</p>
                ) : (
                  <>
                    <div className="rounded-lg border bg-background/40 p-2">
                      <ParlamentoChart
                        seats={meclisDagilim.dagilim.filter((r) => r.toplam > 0).map((r) => {
                          const p = partiById[r.parti_id];
                          return {
                            parti_id: r.parti_id,
                            ad: p?.ad || "—",
                            kisaltma: p?.kisaltma || null,
                            renk: p?.renk || "#888",
                            vekil: r.toplam,
                          };
                        })}
                        toplamSandalye={meclisDagilim.toplamUye}
                      />
                    </div>
                    <div className="space-y-1">
                      {meclisDagilim.dagilim.map((r: KoltukSonuc) => {
                        const p = partiById[r.parti_id];
                        return (
                          <div key={r.parti_id} className="flex items-center gap-2 text-xs p-1.5 rounded">
                            <span className="w-3 h-3 rounded shrink-0" style={{ backgroundColor: p?.renk || "#888" }} />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium truncate">{p?.kisaltma || p?.ad || "—"}</div>
                              <div className="text-[10px] text-muted-foreground">{r.oy.toLocaleString("tr")} oy · %{r.yuzde.toFixed(1)}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-base font-bold tabular-nums" style={{ color: p?.renk || undefined }}>{r.toplam}</div>
                              <div className="text-[9px] text-muted-foreground">
                                {r.kontenjan > 0 ? `${r.kontenjan} kont + ${r.dhondt} dh` : "üye"}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {meclisDagilim.barajAlti.length > 0 && (
                      <p className="text-[10px] text-muted-foreground italic">
                        Baraj altı ({meclisDagilim.barajAlti.length} parti): koltuk verilmedi.
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
            {isMeclisTuru && meclisDagilim && meclisDagilim.toplamUye === 0 && (seciliIlceId || (secim === "il_meclis" && seciliIlId)) && (
              <div className="border-t pt-3 mt-3 text-xs text-muted-foreground">
                Meclis koltuk dağılımı için Süperadmin → Coğrafya ekranından nüfus girip "Meclis Üye Sayılarını Hesapla" butonuna basın.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

const NationalKpi = ({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) => (
  <div className="rounded-lg bg-background/60 backdrop-blur border p-3">
    <div className="flex items-center gap-1.5 text-muted-foreground text-[11px] mb-1">{icon}<span className="truncate">{label}</span></div>
    <p className="text-base sm:text-lg font-bold tabular-nums">{value}</p>
    {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
  </div>
);

export default DetayliGorunum;