import { supabase } from "@/integrations/supabase/client";
import type { SecimTuru, AppMode, KapsamRow } from "@/lib/secim";
import { partilerForSandik, YEREL_TURLERI } from "@/lib/secim";

/**
 * Tek bir oy verilebilir seçenek (parti veya aday).
 * Aday durumunda renk = ittifak rengi, logo_url = aday foto.
 */
export interface VotableItem {
  id: string;            // parti.id (yerel) / aday.id (genel) / `ittifak:<uuid>` (milletvekili ittifak ortak oyu)
  kind: "parti" | "aday" | "ittifak";
  ad: string;
  kisaltma: string | null;
  renk: string | null;
  logo_url: string | null;
  /** Adaylar için: destekleyen parti listesi (görsel için) */
  destekParti?: { id: string; ad: string; kisaltma: string | null; renk: string | null; logo_url: string | null }[];
  ittifak_ad?: string | null;
  ittifak_kisaltma?: string | null;
}

export interface Parti {
  id: string; ad: string; kisaltma: string | null; renk: string | null;
  sira: number | null; logo_url: string | null;
}
export interface Aday {
  id: string; ad: string; foto_url: string | null; ittifak_id: string | null;
  bagimsiz: boolean; sira: number | null; secim_turu: string;
  renk?: string | null;
  /** Milletvekili bağımsız adayları için bağlı olduğu il */
  il_id?: string | null;
  /** Milletvekili bağımsız adayları için bağlı olduğu seçim bölgesi (İST/ANK/İZM için) */
  bolge_id?: string | null;
}
export interface Ittifak { id: string; ad: string; kisaltma: string | null; renk: string | null; }
export interface AdayPartiLink { aday_id: string; parti_id: string; }

/** Junction satırı: bir partinin belirli bir seçim türü için bağlı olduğu ittifak. */
export interface IttifakPartiLink { ittifak_id: string; parti_id: string; secim_turu: SecimTuru; }

/** Seçim bölgesi (İstanbul/Ankara/İzmir gibi çok bölgeli iller için). */
export interface Bolge {
  id: string;
  il_id: string;
  ad: string;
  sira: number;
  vekil_sayisi: number;
}
/** İlçe → bölge eşleme */
export interface IlceBolge { ilce_id: string; bolge_id: string; }

export const partiToVotable = (p: Parti): VotableItem => ({
  id: p.id, kind: "parti", ad: p.ad, kisaltma: p.kisaltma, renk: p.renk, logo_url: p.logo_url,
});

/**
 * İttifakı milletvekili pusulasında "ortak oy" satırı olarak temsil eden VotableItem üretir.
 * id = `ittifak:<uuid>` — parti/aday id'leriyle çakışmasın diye önek konur.
 */
export const ittifakToVotable = (i: { id: string; ad: string; kisaltma: string | null; renk: string | null }): VotableItem => ({
  id: `ittifak:${i.id}`,
  kind: "ittifak",
  ad: `${i.ad} · Ortak Oy`,
  kisaltma: i.kisaltma,
  renk: i.renk || "#3b82f6",
  logo_url: null,
  ittifak_ad: i.ad,
  ittifak_kisaltma: i.kisaltma,
});

export const adayToVotable = (
  a: Aday,
  ittifaklar: Ittifak[],
  partiler: Parti[],
  links: AdayPartiLink[],
): VotableItem => {
  const ittifak = a.ittifak_id ? ittifaklar.find((x) => x.id === a.ittifak_id) : null;
  const partiIds = links.filter((l) => l.aday_id === a.id).map((l) => l.parti_id);
  const destek = partiIds
    .map((pid) => partiler.find((p) => p.id === pid))
    .filter(Boolean)
    .map((p) => ({ id: p!.id, ad: p!.ad, kisaltma: p!.kisaltma, renk: p!.renk, logo_url: p!.logo_url }));
  // Renk önceliği: adayın kendi rengi > ittifak > ilk destekleyen parti > primary
  const renk = a.renk || ittifak?.renk || destek[0]?.renk || "#3b82f6";
  return {
    id: a.id,
    kind: "aday",
    ad: a.ad,
    kisaltma: null,
    renk,
    logo_url: a.foto_url,
    destekParti: destek,
    ittifak_ad: ittifak?.ad ?? (a.bagimsiz ? "Bağımsız" : null),
    ittifak_kisaltma: ittifak?.kisaltma ?? (a.bagimsiz ? "Bğm" : null),
  };
};

/**
 * Verili sandık & seçim türü için oy verilebilir seçenekleri döndürür.
 * - Yerel türlerde parti kapsamına göre filtrelenmiş partileri,
 * - cumhurbaskanligi türünde adayları (sıralı) döndürür.
 */
export const votablesForSandik = (
  tur: SecimTuru,
  ctx: {
    partiler: Parti[];
    kapsam: KapsamRow[];
    adaylar: Aday[];
    ittifaklar: Ittifak[];
    adayPartileri: AdayPartiLink[];
    il_id: string | null;
    ilce_id: string | null;
    /** Sandığın ilçesinin bağlı olduğu bölge (çok bölgeli illerde). Diğer illerde null. */
    bolge_id?: string | null;
    /** İttifak-parti junction — milletvekili için ittifak ortak oy satırı üretmekte kullanılır. */
    ittifakPartileri?: IttifakPartiLink[];
  },
): VotableItem[] => {
  if (tur === "cumhurbaskanligi") {
    return [...ctx.adaylar]
      .filter((a) => a.secim_turu === "cumhurbaskanligi")
      .sort((a, b) => (a.sira ?? 0) - (b.sira ?? 0))
      .map((a) => adayToVotable(a, ctx.ittifaklar, ctx.partiler, ctx.adayPartileri));
  }
  if (tur === "milletvekili") {
    const partiVotables = partilerForSandik(ctx.partiler, ctx.kapsam, tur, ctx.il_id, ctx.ilce_id).map(partiToVotable);
    // Bağımsız milletvekili adayları: bu ile atanmış olanlar
    const bagimsizAdaylar = ctx.il_id
      ? ctx.adaylar
          .filter((a) => {
            if (a.secim_turu !== "milletvekili" || !a.bagimsiz || a.il_id !== ctx.il_id) return false;
            // Çok bölgeli il: sandığın bölgesi ile adayın bölgesi eşleşmeli
            if (ctx.bolge_id) return a.bolge_id === ctx.bolge_id;
            // Aday belirli bir bölgeye bağlıysa ama sandığın bölgesi bilinmiyorsa gösterme
            if (a.bolge_id) return false;
            return true;
          })
          .sort((a, b) => (a.sira ?? 0) - (b.sira ?? 0))
          .map((a) => adayToVotable(a, ctx.ittifaklar, ctx.partiler, ctx.adayPartileri))
      : [];
    // İttifak ortak oy satırları — sadece bu sandıkta ≥2 üye partisi görünen ittifaklar için
    let ittifakVotables: VotableItem[] = [];
    if (ctx.ittifakPartileri && ctx.ittifakPartileri.length > 0) {
      const partiIds = new Set(partiVotables.map((p) => p.id));
      const uyeCount: Record<string, number> = {};
      ctx.ittifakPartileri.forEach((l) => {
        if (l.secim_turu !== "milletvekili") return;
        if (!partiIds.has(l.parti_id)) return;
        uyeCount[l.ittifak_id] = (uyeCount[l.ittifak_id] || 0) + 1;
      });
      ittifakVotables = ctx.ittifaklar
        .filter((i) => (uyeCount[i.id] || 0) >= 2)
        .map(ittifakToVotable);
    }
    return [...partiVotables, ...ittifakVotables, ...bagimsizAdaylar];
  }
  return partilerForSandik(ctx.partiler, ctx.kapsam, tur, ctx.il_id, ctx.ilce_id).map(partiToVotable);
};

/**
 * Bu sandık (sandik_id) ve seçim türü için kayıtlı oyları okur.
 * - cumhurbaskanligi: aday_oylari tablosundan
 * - diğer: parti_oylari tablosundan
 * Dönen Map: votable.id -> oy_sayisi
 */
export const fetchOylarMap = async (sandik_id: string, tur: SecimTuru): Promise<Record<string, number>> => {
  const out: Record<string, number> = {};
  if (tur === "cumhurbaskanligi") {
    const { data } = await supabase.from("aday_oylari").select("aday_id, oy_sayisi").eq("sandik_id", sandik_id);
    (data ?? []).forEach((r: any) => { out[r.aday_id] = r.oy_sayisi; });
    return out;
  }
  const { data } = await supabase
    .from("parti_oylari").select("parti_id, oy_sayisi")
    .eq("sandik_id", sandik_id).eq("secim_turu", tur);
  (data ?? []).forEach((r: any) => { out[r.parti_id] = r.oy_sayisi; });
  // Milletvekili: bağımsız aday oyları da aynı map'e girsin (aday.id anahtar)
  if (tur === "milletvekili") {
    const { data: aoy } = await supabase
      .from("aday_oylari").select("aday_id, oy_sayisi")
      .eq("sandik_id", sandik_id).eq("secim_turu", "milletvekili" as any);
    (aoy ?? []).forEach((r: any) => { out[r.aday_id] = r.oy_sayisi; });
    // İttifak ortak oyları — key: `ittifak:<uuid>`
    const { data: ioy } = await supabase
      .from("ittifak_oylari" as any).select("ittifak_id, oy_sayisi")
      .eq("sandik_id", sandik_id).eq("secim_turu", "milletvekili");
    (ioy ?? []).forEach((r: any) => { out[`ittifak:${r.ittifak_id}`] = r.oy_sayisi; });
  }
  return out;
};

/** Tek bir oy satırını upsert eder (parti veya aday). */
export const upsertOy = async (
  sandik_id: string,
  tur: SecimTuru,
  votable_id: string,
  oy_sayisi: number,
  kind: "parti" | "aday" | "ittifak" = "parti",
) => {
  if (kind === "ittifak") {
    const ittifak_id = votable_id.startsWith("ittifak:") ? votable_id.slice("ittifak:".length) : votable_id;
    const { data: ex } = await supabase
      .from("ittifak_oylari" as any).select("id")
      .eq("sandik_id", sandik_id).eq("ittifak_id", ittifak_id).eq("secim_turu", tur as any).maybeSingle();
    if (ex) return supabase.from("ittifak_oylari" as any).update({ oy_sayisi }).eq("id", (ex as any).id);
    return supabase.from("ittifak_oylari" as any).insert({
      sandik_id, ittifak_id, oy_sayisi, secim_turu: tur as any,
    });
  }
  if (tur === "cumhurbaskanligi" || kind === "aday") {
    const { data: ex } = await supabase
      .from("aday_oylari").select("id")
      .eq("sandik_id", sandik_id).eq("aday_id", votable_id).eq("secim_turu", tur as any).maybeSingle();
    if (ex) return supabase.from("aday_oylari").update({ oy_sayisi }).eq("id", ex.id);
    return supabase.from("aday_oylari").insert({
      sandik_id, aday_id: votable_id, oy_sayisi, secim_turu: tur as any,
    });
  }
  const { data: ex } = await supabase
    .from("parti_oylari").select("id")
    .eq("sandik_id", sandik_id).eq("parti_id", votable_id).eq("secim_turu", tur).maybeSingle();
  if (ex) return supabase.from("parti_oylari").update({ oy_sayisi }).eq("id", ex.id);
  return supabase.from("parti_oylari").insert({
    sandik_id, parti_id: votable_id, oy_sayisi, secim_turu: tur as any,
  });
};

/** Aday/parti tablolarını birlikte yükle */
export const loadAdayDataset = async () => {
  const [{ data: a }, { data: i }, { data: ap }, { data: ip }, { data: b }, { data: ib }] = await Promise.all([
    supabase.from("adaylar").select("*").order("sira"),
    supabase.from("ittifaklar").select("*"),
    supabase.from("aday_partileri").select("*"),
    supabase.from("ittifak_partileri" as any).select("*"),
    supabase.from("secim_bolgeleri" as any).select("*").order("sira"),
    supabase.from("ilce_bolge" as any).select("*"),
  ]);
  return {
    adaylar: (a ?? []) as Aday[],
    ittifaklar: (i ?? []) as Ittifak[],
    adayPartileri: (ap ?? []) as AdayPartiLink[],
    ittifakPartileri: (ip ?? []) as unknown as IttifakPartiLink[],
    bolgeler: (b ?? []) as unknown as Bolge[],
    ilceBolgeler: (ib ?? []) as unknown as IlceBolge[],
  };
};

export { YEREL_TURLERI };

// =============================================================================
//  İttifak ↔ Parti junction yardımcıları
// =============================================================================

/**
 * Belirli bir seçim türü için parti.id → ittifak.id eşlemesi üretir.
 */
export const buildPartiIttifakMap = (
  links: IttifakPartiLink[],
  secim: SecimTuru,
): Record<string, string> => {
  const m: Record<string, string> = {};
  links.forEach((l) => {
    if (l.secim_turu === secim) m[l.parti_id] = l.ittifak_id;
  });
  return m;
};

/**
 * Partileri verilen seçim türü için ittifak_id ile dekore et.
 * Junction'da kayıt yoksa ittifak_id null olur (yani o seçimde bağımsız).
 */
export const decoratePartilerWithIttifak = <T extends { id: string }>(
  partiler: T[],
  links: IttifakPartiLink[],
  secim: SecimTuru,
): (T & { ittifak_id: string | null })[] => {
  const map = buildPartiIttifakMap(links, secim);
  return partiler.map((p) => ({ ...p, ittifak_id: map[p.id] ?? null }));
};

/** İttifakları seçim türüne göre filtrele. */
export const ittifaklarForSecim = <T extends { secim_turu?: SecimTuru | string | null }>(
  ittifaklar: T[],
  secim: SecimTuru,
): T[] => ittifaklar.filter((i) => !i.secim_turu || i.secim_turu === secim);

// =============================================================================
//  İttifak gruplama (milletvekili sonuçları için)
// =============================================================================

export interface IttifakGroupRow {
  /** Pseudo id: "ittifak:<id>" veya "parti:<id>" (ittifaksız partiler) */
  id: string;
  kind: "ittifak" | "parti";
  /** Görüntülenen ad (ittifak adı veya parti adı) */
  ad: string;
  kisaltma: string | null;
  renk: string;
  /** Toplam oy (ittifak ise alt partilerin toplamı) */
  oy: number;
  /** Toplam geçerli oya göre yüzde */
  oran: number;
  /** İttifak ise içindeki partiler (zaten oy sırasına göre) */
  alt: { id: string; ad: string; kisaltma: string | null; renk: string; oy: number; oran: number }[];
}

/**
 * Parti oylarını ittifaklara göre grupla.
 * `partiler`: tüm parti tanımları (renk + ittifak_id ile). `oySumsByParti`: parti_id → oy.
 * `ittifaklar`: ittifak listesi.
 * Geriye, ittifak/parti karışık, oya göre azalan sıralı grup listesi döner.
 */
export const groupByIttifak = (
  partiler: { id: string; ad: string; kisaltma: string | null; renk: string | null; ittifak_id?: string | null }[],
  ittifaklar: { id: string; ad: string; kisaltma: string | null; renk: string | null }[],
  oySumsByParti: Record<string, number>,
): IttifakGroupRow[] => {
  const toplamGecerli = Object.values(oySumsByParti).reduce((a, b) => a + b, 0);
  const ittifakById = Object.fromEntries(ittifaklar.map((i) => [i.id, i]));
  const groups: Record<string, IttifakGroupRow> = {};

  partiler.forEach((p) => {
    const oy = oySumsByParti[p.id] ?? 0;
    if (oy <= 0) return;
    const oran = toplamGecerli > 0 ? (oy / toplamGecerli) * 100 : 0;
    const it = p.ittifak_id ? ittifakById[p.ittifak_id] : null;
    if (it) {
      const key = `ittifak:${it.id}`;
      if (!groups[key]) {
        groups[key] = {
          id: key, kind: "ittifak", ad: it.ad, kisaltma: it.kisaltma,
          renk: it.renk || "#3b82f6", oy: 0, oran: 0, alt: [],
        };
      }
      groups[key].oy += oy;
      groups[key].alt.push({
        id: p.id, ad: p.ad, kisaltma: p.kisaltma, renk: p.renk || "#888", oy, oran,
      });
    } else {
      const key = `parti:${p.id}`;
      groups[key] = {
        id: key, kind: "parti", ad: p.ad, kisaltma: p.kisaltma,
        renk: p.renk || "#3b82f6", oy, oran, alt: [],
      };
    }
  });

  // İttifak yüzdesini ve alt partilerini sırala
  Object.values(groups).forEach((g) => {
    if (g.kind === "ittifak") {
      g.oran = toplamGecerli > 0 ? (g.oy / toplamGecerli) * 100 : 0;
      g.alt.sort((a, b) => b.oy - a.oy);
    }
  });

  return Object.values(groups).sort((a, b) => b.oy - a.oy);
};

// =============================================================================
//  Milletvekili dağılımı (%7 ittifak barajı + D'Hondt)
// =============================================================================

export const ITTIFAK_BARAJ_YUZDE = 7;

// =============================================================================
//  İttifak ortak oyu dağıtımı (YSK 136 sayılı Genelge, Madde 3)
// =============================================================================

/**
 * Bir sandıkta, bir ittifakın ortak oyunu, ittifak üyelerine YSK formülüyle dağıtır.
 *
 * Kural (2839/29 & Genelge 136 md.3):
 * 1) Her partinin payı = (partinin tek başına oyu / üyelerin toplam oyu) * ittifakın ortak oyu
 * 2) Payların tam kısmı alınır.
 * 3) Dağıtılmayan artık oylar, küsuratı büyükten küçüğe sıraya göre birer birer eklenir.
 *
 * Üyelerin tek başına oyu toplamı 0 ise (kimse oy almamışsa) ortak oylar eşit dağıtılır;
 * artan var ise ilk üyelerden başlayarak dağıtılır. (Genelgede bu durum netleştirilmemiştir.)
 */
export const dagitOrtakOy = (
  uyeOylari: Record<string, number>,
  ortakOy: number,
): Record<string, number> => {
  const out: Record<string, number> = {};
  const ids = Object.keys(uyeOylari);
  ids.forEach((k) => { out[k] = 0; });
  if (ortakOy <= 0 || ids.length === 0) return out;
  const toplam = Object.values(uyeOylari).reduce((a, b) => a + b, 0);
  if (toplam <= 0) {
    const eq = Math.floor(ortakOy / ids.length);
    ids.forEach((k) => { out[k] = eq; });
    let kalan = ortakOy - eq * ids.length;
    for (const k of ids) { if (kalan <= 0) break; out[k]++; kalan--; }
    return out;
  }
  const payla: { id: string; tam: number; kus: number }[] = ids.map((pid) => {
    const pay = (uyeOylari[pid] * ortakOy) / toplam;
    const tam = Math.floor(pay);
    return { id: pid, tam, kus: pay - tam };
  });
  const dagitilan = payla.reduce((a, r) => a + r.tam, 0);
  let artik = ortakOy - dagitilan;
  payla.sort((a, b) => b.kus - a.kus);
  for (let i = 0; i < payla.length && artik > 0; i++) { payla[i].tam++; artik--; }
  payla.forEach((r) => { out[r.id] = r.tam; });
  return out;
};

export interface RawOyRow { sandik_id: string; parti_id: string; oy_sayisi: number; secim_turu: string; }
export interface RawIttifakOyRow { sandik_id: string; ittifak_id: string; oy_sayisi: number; secim_turu: string; }
export type OyBreakdownMap = Map<string, { kendi: number; ortak: number }>; // key: `${sandik_id}:${parti_id}`

/**
 * Ham parti oyları + ittifak ortak oyları listesini alıp, YSK dağıtımını uyguladıktan sonra
 * yeni bir "genişletilmiş" oy listesi ve parti bazında (kendi/ortak) kırılım döndürür.
 *
 * Dağıtım sandık bazında ve sadece verilen `secimTuru` için yapılır. Diğer türler pas geçilir.
 */
export const applyIttifakDagitim = (
  partiOylari: RawOyRow[],
  ittifakOylari: RawIttifakOyRow[],
  /** İttifak_id → üye parti_id listesi (o seçim türü için) */
  ittifakUyeleri: Record<string, string[]>,
  secimTuru: string = "milletvekili",
): { augmented: RawOyRow[]; breakdown: OyBreakdownMap } => {
  const breakdown: OyBreakdownMap = new Map();
  const addBreak = (sandik: string, parti: string, k: number, o: number) => {
    const key = `${sandik}:${parti}`;
    const v = breakdown.get(key) ?? { kendi: 0, ortak: 0 };
    v.kendi += k; v.ortak += o;
    breakdown.set(key, v);
  };
  // Kendi oyları breakdown'a yaz + hızlı erişim için indeksle
  const kendiIdx: Map<string, Map<string, number>> = new Map();
  partiOylari.forEach((r) => {
    if (r.secim_turu !== secimTuru) return;
    let m = kendiIdx.get(r.sandik_id);
    if (!m) { m = new Map(); kendiIdx.set(r.sandik_id, m); }
    m.set(r.parti_id, (m.get(r.parti_id) ?? 0) + (r.oy_sayisi || 0));
    addBreak(r.sandik_id, r.parti_id, r.oy_sayisi || 0, 0);
  });
  const eklenen: RawOyRow[] = [];
  ittifakOylari.forEach((r) => {
    if (r.secim_turu !== secimTuru || (r.oy_sayisi || 0) <= 0) return;
    const uyeler = ittifakUyeleri[r.ittifak_id] ?? [];
    if (uyeler.length === 0) return;
    const uyeOy: Record<string, number> = {};
    const kendiMap = kendiIdx.get(r.sandik_id);
    uyeler.forEach((pid) => { uyeOy[pid] = kendiMap?.get(pid) ?? 0; });
    const pay = dagitOrtakOy(uyeOy, r.oy_sayisi);
    Object.entries(pay).forEach(([pid, oy]) => {
      if (oy > 0) {
        eklenen.push({ sandik_id: r.sandik_id, parti_id: pid, oy_sayisi: oy, secim_turu: secimTuru });
        addBreak(r.sandik_id, pid, 0, oy);
      }
    });
  });
  return { augmented: [...partiOylari, ...eklenen], breakdown };
};

/** Belirli bir sandık kümesi için parti bazında (kendi/ortak) toplamı özetler. */
export const summarizeBreakdown = (
  breakdown: OyBreakdownMap,
  sandikIds: Set<string>,
): Record<string, { kendi: number; ortak: number }> => {
  const out: Record<string, { kendi: number; ortak: number }> = {};
  breakdown.forEach((v, key) => {
    const [sid, pid] = key.split(":");
    if (!sandikIds.has(sid)) return;
    const cur = out[pid] ?? { kendi: 0, ortak: 0 };
    cur.kendi += v.kendi; cur.ortak += v.ortak;
    out[pid] = cur;
  });
  return out;
};

// =============================================================================
//  D'Hondt yardımcıları
// =============================================================================

export interface VekilDagilimRow {
  /** parti.id */
  parti_id: string;
  ad: string;
  kisaltma: string | null;
  renk: string;
  /** Bu partinin il geneli oyu */
  oy: number;
  /** Toplam geçerli oya göre yüzde */
  oran: number;
  /** Kazandığı milletvekili sayısı */
  vekil: number;
  /** Bağlı olduğu ittifak (varsa) */
  ittifak_id: string | null;
  ittifak_ad: string | null;
  ittifak_renk: string | null;
  ittifak_kisaltma: string | null;
  /** İttifakın il bazlı toplam yüzdesi (baraj kontrolü için) */
  ittifak_oran: number | null;
  /** Baraja takıldı mı? (ittifaksız parti veya barajı geçemeyen ittifak) */
  barajaTakildi: boolean;
}

/**
 * D'Hondt yöntemi ile koltuk dağıtır.
 * @param oylar parti_id → oy
 * @param toplamSandalye il'in toplam milletvekili sayısı
 * @returns parti_id → kazandığı koltuk sayısı
 */
export const computeDhondt = (
  oylar: Record<string, number>,
  toplamSandalye: number,
): Record<string, number> => {
  const result: Record<string, number> = {};
  Object.keys(oylar).forEach((k) => { result[k] = 0; });
  if (toplamSandalye <= 0) return result;
  const entries = Object.entries(oylar).filter(([, v]) => v > 0);
  if (entries.length === 0) return result;
  for (let i = 0; i < toplamSandalye; i++) {
    let bestId: string | null = null;
    let bestQ = -1;
    for (const [pid, oy] of entries) {
      const q = oy / ((result[pid] || 0) + 1);
      if (q > bestQ) { bestQ = q; bestId = pid; }
    }
    if (bestId) result[bestId] = (result[bestId] || 0) + 1;
  }
  return result;
};

/**
 * Bir il için milletvekili dağılımı hesaplar.
 *
 * Kurallar:
 * - İttifak barajı: bir ittifakın il bazlı toplam oyu, geçerli oyların %7'sini geçmelidir.
 * - İttifaksız (bağımsız sayılan) partiler de %7 barajına tabi olur.
 * - Barajı geçen ittifaktaki HER parti, kendi oyu ile D'Hondt'a bağımsız olarak katılır.
 * - Baraja takılan partiler / ittifaklar dağıtıma alınmaz.
 *
 * @param partiler İttifak_id ile dekore edilmiş partiler (decoratePartilerWithIttifak)
 * @param ittifaklar Aktif seçim türündeki ittifaklar
 * @param oySumsByParti parti_id → oy
 * @param toplamSandalye İlin toplam milletvekili sayısı
 */
export const computeMilletvekiliDagilimi = (
  partiler: { id: string; ad: string; kisaltma: string | null; renk: string | null; ittifak_id?: string | null }[],
  ittifaklar: { id: string; ad: string; kisaltma: string | null; renk: string | null }[],
  oySumsByParti: Record<string, number>,
  toplamSandalye: number,
  /**
   * Baraj kontrolü için kullanılacak oy tabanı. Milletvekili barajı ÜLKE GENELİ üzerinden
   * hesaplandığı için, il bazlı hesap yapılırken buraya Türkiye geneli oylar geçilmelidir.
   * Verilmezse `oySumsByParti` kullanılır (geri uyumluluk).
   */
  barajOylari?: Record<string, number>,
): { rows: VekilDagilimRow[]; toplamGecerli: number; barajYuzde: number } => {
  const toplamGecerli = Object.values(oySumsByParti).reduce((a, b) => a + b, 0);
  const ittifakById = Object.fromEntries(ittifaklar.map((i) => [i.id, i]));
  // Baraj tabanı: verilmişse ülke geneli, verilmemişse yerel toplam.
  const barajTaban = barajOylari ?? oySumsByParti;
  const barajToplamGecerli = Object.values(barajTaban).reduce((a, b) => a + b, 0);
  const barajEsigi = (barajToplamGecerli * ITTIFAK_BARAJ_YUZDE) / 100;

  // İttifak bazlı toplam oy — hem baraj için (ülke geneli) hem gösterim için (yerel)
  const ittifakBarajToplam: Record<string, number> = {};
  const ittifakToplam: Record<string, number> = {};
  partiler.forEach((p) => {
    if (p.ittifak_id) {
      ittifakBarajToplam[p.ittifak_id] = (ittifakBarajToplam[p.ittifak_id] || 0) + (barajTaban[p.id] || 0);
      ittifakToplam[p.ittifak_id] = (ittifakToplam[p.ittifak_id] || 0) + (oySumsByParti[p.id] || 0);
    }
  });

  // Hangi partiler barajı geçti?
  const partiBarajGecti = (p: { id: string; ittifak_id?: string | null }): boolean => {
    const oyBaraj = barajTaban[p.id] || 0;
    if (p.ittifak_id) {
      const it = ittifakBarajToplam[p.ittifak_id] || 0;
      return it >= barajEsigi;
    }
    return oyBaraj >= barajEsigi;
  };

  // D'Hondt'a sokulacak oylar (sadece barajı geçenler)
  const dhondtOylari: Record<string, number> = {};
  partiler.forEach((p) => {
    if (partiBarajGecti(p)) {
      dhondtOylari[p.id] = oySumsByParti[p.id] || 0;
    }
  });

  const koltuklar = computeDhondt(dhondtOylari, toplamSandalye);

  const rows: VekilDagilimRow[] = partiler
    .map((p) => {
      const oy = oySumsByParti[p.id] || 0;
      const oran = toplamGecerli > 0 ? (oy / toplamGecerli) * 100 : 0;
      const it = p.ittifak_id ? ittifakById[p.ittifak_id] : null;
      const itOy = p.ittifak_id ? ittifakToplam[p.ittifak_id] || 0 : 0;
      const itOran = p.ittifak_id && toplamGecerli > 0 ? (itOy / toplamGecerli) * 100 : null;
      return {
        parti_id: p.id,
        ad: p.ad,
        kisaltma: p.kisaltma,
        renk: p.renk || "#3b82f6",
        oy,
        oran,
        vekil: koltuklar[p.id] || 0,
        ittifak_id: p.ittifak_id ?? null,
        ittifak_ad: it?.ad ?? null,
        ittifak_renk: it?.renk ?? null,
        ittifak_kisaltma: it?.kisaltma ?? null,
        ittifak_oran: itOran,
        barajaTakildi: oy > 0 && !partiBarajGecti(p),
      };
    })
    .filter((r) => r.oy > 0)
    .sort((a, b) => b.vekil - a.vekil || b.oy - a.oy);

  return { rows, toplamGecerli, barajYuzde: ITTIFAK_BARAJ_YUZDE };
};