import type { Database } from "@/integrations/supabase/types";

export type SecimTuru = "il_belediye" | "ilce_belediye" | "meclis" | "cumhurbaskanligi" | "milletvekili";
    /* "meclis" = ilçe belediye meclis üyesi; "il_meclis" = il genel meclis üyesi (sadece büyükşehir olmayan illerde) */
export type AppMode = "yerel" | "genel";

export const SECIM_TURLERI: { value: SecimTuru; label: string; kisa: string }[] = [
  { value: "il_belediye", label: "İl Belediye Başkanlığı", kisa: "İl Belediye" },
  { value: "ilce_belediye", label: "İlçe Belediye Başkanlığı", kisa: "İlçe Belediye" },
  { value: "meclis", label: "İlçe Belediye Meclis Üyeliği", kisa: "İlçe Meclis" },
  { value: "il_meclis" as SecimTuru, label: "İl Genel Meclis Üyeliği", kisa: "İl Meclis" },
  { value: "cumhurbaskanligi", label: "Cumhurbaşkanlığı", kisa: "Cumhurbaşkanlığı" },
  { value: "milletvekili", label: "Milletvekili", kisa: "Milletvekili" },
];

export const YEREL_TURLERI: SecimTuru[] = ["il_belediye", "ilce_belediye", "meclis", "il_meclis" as SecimTuru];
export const GENEL_TURLERI: SecimTuru[] = ["cumhurbaskanligi", "milletvekili"];

/** Parti oyu girilen seçim türleri (cumhurbaşkanlığı aday oyudur, dışarıda kalır). */
export const PARTI_OYU_TURLERI: SecimTuru[] = ["il_belediye", "ilce_belediye", "meclis", "il_meclis" as SecimTuru, "milletvekili"];

export const turleriForMode = (mode: AppMode): SecimTuru[] =>
  mode === "genel" ? GENEL_TURLERI : YEREL_TURLERI;

/**
 * Bir il için aktif seçim türlerini döndürür.
 * Büyükşehir illerinde "il_meclis" gösterilmez (yerel modda).
 */
export const turleriForIl = (mode: AppMode, buyuksehir: boolean | null | undefined): SecimTuru[] => {
  const base = turleriForMode(mode);
  if (mode !== "yerel") return base;
  return buyuksehir ? base.filter((t) => t !== ("il_meclis" as SecimTuru)) : base;
};

export const modeLabel = (m: AppMode) => (m === "genel" ? "Genel Seçim" : "Yerel Seçim");

export const secimLabel = (t: SecimTuru) => SECIM_TURLERI.find((x) => x.value === t)?.label ?? t;
export const secimKisa = (t: SecimTuru) => SECIM_TURLERI.find((x) => x.value === t)?.kisa ?? t;

export interface KapsamRow {
  id: string;
  parti_id: string;
  secim_turu: SecimTuru;
  il_id: string | null;
  ilce_id: string | null;
}

/** Belirli bir seçim türü ve sandık konumu için aday partileri filtreler. */
export const partilerForSandik = <P extends { id: string }>(
  partiler: P[],
  kapsam: KapsamRow[],
  secim: SecimTuru,
  il_id: string | null,
  ilce_id: string | null,
): P[] => {
  return partiler.filter((p) => {
    const rows = kapsam.filter((k) => k.parti_id === p.id && k.secim_turu === secim);
    if (rows.length === 0) return false;
    return rows.some((r) => {
      if (r.il_id === null && r.ilce_id === null) return true;
      if (r.ilce_id && r.ilce_id === ilce_id) return true;
      if (r.il_id && r.il_id === il_id && !r.ilce_id) return true;
      return false;
    });
  });
};

export type DB = Database;