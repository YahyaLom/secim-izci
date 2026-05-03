import { supabase } from "@/integrations/supabase/client";
import type { SecimTuru, AppMode, KapsamRow } from "@/lib/secim";
import { partilerForSandik, YEREL_TURLERI } from "@/lib/secim";

/**
 * Tek bir oy verilebilir seçenek (parti veya aday).
 * Aday durumunda renk = ittifak rengi, logo_url = aday foto.
 */
export interface VotableItem {
  id: string;            // parti.id (yerel) veya aday.id (genel)
  kind: "parti" | "aday";
  ad: string;
  kisaltma: string | null;
  renk: string | null;
  logo_url: string | null;
  /** Adaylar için: destekleyen parti listesi (görsel için) */
  destekParti?: { id: string; ad: string; kisaltma: string | null; renk: string | null; logo_url: string | null }[];
  ittifak_ad?: string | null;
}

export interface Parti {
  id: string; ad: string; kisaltma: string | null; renk: string | null;
  sira: number | null; logo_url: string | null;
}
export interface Aday {
  id: string; ad: string; foto_url: string | null; ittifak_id: string | null;
  bagimsiz: boolean; sira: number | null; secim_turu: string;
}
export interface Ittifak { id: string; ad: string; kisaltma: string | null; renk: string | null; }
export interface AdayPartiLink { aday_id: string; parti_id: string; }

/** Junction satırı: bir partinin belirli bir seçim türü için bağlı olduğu ittifak. */
export interface IttifakPartiLink { ittifak_id: string; parti_id: string; secim_turu: SecimTuru; }

export const partiToVotable = (p: Parti): VotableItem => ({
  id: p.id, kind: "parti", ad: p.ad, kisaltma: p.kisaltma, renk: p.renk, logo_url: p.logo_url,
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
  // Renk önceliği: ittifak > ilk destekleyen parti > primary
  const renk = ittifak?.renk || destek[0]?.renk || "#3b82f6";
  return {
    id: a.id,
    kind: "aday",
    ad: a.ad,
    kisaltma: null,
    renk,
    logo_url: a.foto_url,
    destekParti: destek,
    ittifak_ad: ittifak?.ad ?? (a.bagimsiz ? "Bağımsız" : null),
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
  },
): VotableItem[] => {
  if (tur === "cumhurbaskanligi") {
    return [...ctx.adaylar]
      .filter((a) => a.secim_turu === "cumhurbaskanligi")
      .sort((a, b) => (a.sira ?? 0) - (b.sira ?? 0))
      .map((a) => adayToVotable(a, ctx.ittifaklar, ctx.partiler, ctx.adayPartileri));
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
  } else {
    const { data } = await supabase
      .from("parti_oylari").select("parti_id, oy_sayisi")
      .eq("sandik_id", sandik_id).eq("secim_turu", tur);
    (data ?? []).forEach((r: any) => { out[r.parti_id] = r.oy_sayisi; });
  }
  return out;
};

/** Tek bir oy satırını upsert eder (parti veya aday). */
export const upsertOy = async (
  sandik_id: string,
  tur: SecimTuru,
  votable_id: string,
  oy_sayisi: number,
) => {
  if (tur === "cumhurbaskanligi") {
    const { data: ex } = await supabase
      .from("aday_oylari").select("id")
      .eq("sandik_id", sandik_id).eq("aday_id", votable_id).maybeSingle();
    if (ex) return supabase.from("aday_oylari").update({ oy_sayisi }).eq("id", ex.id);
    return supabase.from("aday_oylari").insert({
      sandik_id, aday_id: votable_id, oy_sayisi, secim_turu: "cumhurbaskanligi" as any,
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
  const [{ data: a }, { data: i }, { data: ap }, { data: ip }] = await Promise.all([
    supabase.from("adaylar").select("*").order("sira"),
    supabase.from("ittifaklar").select("*"),
    supabase.from("aday_partileri").select("*"),
    supabase.from("ittifak_partileri" as any).select("*"),
  ]);
  return {
    adaylar: (a ?? []) as Aday[],
    ittifaklar: (i ?? []) as Ittifak[],
    adayPartileri: (ap ?? []) as AdayPartiLink[],
    ittifakPartileri: (ip ?? []) as unknown as IttifakPartiLink[],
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