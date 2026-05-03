/**
 * Seçim sonucu dağılım hesaplamaları.
 *  - D'Hondt sistemi
 *  - Genel seçim ülke barajı (%7) — partinin kendi oyu veya bağlı olduğu ittifakın toplam oyu
 *  - Yerel meclis %10 il/ilçe barajı + kontenjan kuralı
 *
 * Fonksiyonlar saf (pure) — kolay test edilebilir.
 */

export interface DhondtInput {
  /** parti_id -> oy_sayisi (sadece barajı geçenler verilebilir) */
  oylar: Record<string, number>;
  /** Dağıtılacak toplam koltuk sayısı */
  koltuk: number;
}

export interface DhondtResult {
  /** parti_id -> aldığı koltuk sayısı */
  koltuklar: Record<string, number>;
}

/**
 * Klasik D'Hondt: her partinin oyu / (1, 2, 3, ...) bölümleri arasında
 * en büyük `koltuk` adet bölümü seç. Eşitlikte daha çok oy alana, oradan
 * deterministik olarak parti_id alfabetik küçüğe öncelik verilir.
 */
export function dhondt({ oylar, koltuk }: DhondtInput): DhondtResult {
  const koltuklar: Record<string, number> = {};
  const partiIds = Object.keys(oylar).filter((id) => (oylar[id] ?? 0) > 0);
  partiIds.forEach((id) => { koltuklar[id] = 0; });
  if (koltuk <= 0 || partiIds.length === 0) return { koltuklar };

  for (let s = 0; s < koltuk; s++) {
    let bestId: string | null = null;
    let bestQuot = -1;
    let bestOy = -1;
    for (const id of partiIds) {
      const q = oylar[id] / (koltuklar[id] + 1);
      if (
        q > bestQuot + 1e-9 ||
        (Math.abs(q - bestQuot) < 1e-9 &&
          (oylar[id] > bestOy ||
            (oylar[id] === bestOy && (bestId === null || id < bestId))))
      ) {
        bestQuot = q;
        bestOy = oylar[id];
        bestId = id;
      }
    }
    if (bestId === null) break;
    koltuklar[bestId] += 1;
  }
  return { koltuklar };
}

/* -------------------- Genel Seçim (Milletvekili) -------------------- */

export interface GenelBarajContext {
  /** Ülke genelinde her partinin toplam oyu. */
  ulkeGeneliOylar: Record<string, number>;
  /** parti_id -> ittifak_id (varsa). null ise ittifaksız. */
  partiIttifak: Record<string, string | null>;
  /** Eşik. TR'de %7. */
  esikYuzde?: number;
}

/**
 * Hangi parti id'lerinin barajı geçtiğini döner.
 *  - Bir parti %esik üzerindeyse geçer.
 *  - İttifak bağlıysa, ittifakın TOPLAM oyu %esik üzerindeyse içindeki tüm partiler geçer.
 */
export function barajiGecenler(ctx: GenelBarajContext): Set<string> {
  const esik = (ctx.esikYuzde ?? 7) / 100;
  const toplam = Object.values(ctx.ulkeGeneliOylar).reduce((a, b) => a + (b || 0), 0);
  if (toplam <= 0) return new Set();

  // İttifak bazında topla
  const ittifakToplam: Record<string, number> = {};
  Object.entries(ctx.ulkeGeneliOylar).forEach(([pid, v]) => {
    const ittifak = ctx.partiIttifak[pid] ?? null;
    if (ittifak) ittifakToplam[ittifak] = (ittifakToplam[ittifak] || 0) + (v || 0);
  });

  const gecen = new Set<string>();
  Object.entries(ctx.ulkeGeneliOylar).forEach(([pid, v]) => {
    const oran = (v || 0) / toplam;
    if (oran >= esik) { gecen.add(pid); return; }
    const ittifak = ctx.partiIttifak[pid] ?? null;
    if (ittifak) {
      const ittifakOran = (ittifakToplam[ittifak] || 0) / toplam;
      if (ittifakOran >= esik) gecen.add(pid);
    }
  });
  return gecen;
}

/**
 * Bir il için milletvekili dağılımı:
 *  - Sadece (ülke barajını geçmiş) partilerin oylarını alır.
 *  - O ildeki kendi oylarıyla D'Hondt uygular.
 */
export function ilMilletvekiliDagilimi(opts: {
  ilOylar: Record<string, number>;
  ilVekilSayisi: number;
  geçenPartiIds: Set<string>;
}): Record<string, number> {
  const filtre: Record<string, number> = {};
  Object.entries(opts.ilOylar).forEach(([pid, v]) => {
    if (opts.geçenPartiIds.has(pid)) filtre[pid] = v;
  });
  return dhondt({ oylar: filtre, koltuk: opts.ilVekilSayisi }).koltuklar;
}

/* -------------------- Yerel Meclis -------------------- */

export interface MeclisDagilimResult {
  /** parti_id -> toplam meclis üyesi sayısı (kontenjan + dhondt) */
  koltuklar: Record<string, number>;
  /** Kontenjan üyesi sayısı (en çok oyu alan partiye gider) */
  kontenjan: number;
  /** D'Hondt'a giren koltuk sayısı = toplam_uye - kontenjan */
  dhondtKoltuk: number;
  /** Barajı geçenler (sadece bu bölge için) */
  geçenIds: string[];
  /** Kazanan (kontenjanı alan) parti_id, eğer veri varsa */
  kontenjanPartiId: string | null;
}

/**
 * Belediye meclis dağılımı (il veya ilçe için).
 *  - %esik (varsayılan %10) yerel barajı: bölgedeki toplam geçerli oya göre.
 *  - Kontenjan: kontenjan_override varsa onu, yoksa floor(toplam_uye * 0.10).
 *  - Kontenjanı en çok oy alan parti (barajı geçmişse) toptan alır.
 *  - Kalan koltuklar barajı geçenler arasında D'Hondt ile dağıtılır.
 */
export function meclisDagilimi(opts: {
  meclisOylar: Record<string, number>;
  toplamUye: number;
  kontenjanOverride?: number | null;
  esikYuzde?: number;
}): MeclisDagilimResult {
  const esik = (opts.esikYuzde ?? 10) / 100;
  const toplam = Object.values(opts.meclisOylar).reduce((a, b) => a + (b || 0), 0);
  const kontenjan =
    opts.kontenjanOverride != null && opts.kontenjanOverride >= 0
      ? Math.min(opts.kontenjanOverride, opts.toplamUye)
      : Math.floor(opts.toplamUye * 0.10);
  const dhondtKoltuk = Math.max(0, opts.toplamUye - kontenjan);

  if (toplam <= 0 || opts.toplamUye <= 0) {
    return { koltuklar: {}, kontenjan, dhondtKoltuk, geçenIds: [], kontenjanPartiId: null };
  }

  // Baraj
  const geçen: Record<string, number> = {};
  Object.entries(opts.meclisOylar).forEach(([pid, v]) => {
    if ((v || 0) / toplam >= esik) geçen[pid] = v;
  });
  const geçenIds = Object.keys(geçen);

  // Kontenjan: en çok oyu alan parti (sadece barajı geçenler arasından)
  let kontenjanPartiId: string | null = null;
  let max = -1;
  for (const pid of geçenIds) {
    if (geçen[pid] > max) { max = geçen[pid]; kontenjanPartiId = pid; }
  }

  const koltuklar: Record<string, number> = {};
  geçenIds.forEach((pid) => { koltuklar[pid] = 0; });
  if (kontenjanPartiId && kontenjan > 0) {
    koltuklar[kontenjanPartiId] = (koltuklar[kontenjanPartiId] || 0) + kontenjan;
  }

  // D'Hondt ile kalan
  const dh = dhondt({ oylar: geçen, koltuk: dhondtKoltuk }).koltuklar;
  Object.entries(dh).forEach(([pid, k]) => { koltuklar[pid] = (koltuklar[pid] || 0) + k; });

  return { koltuklar, kontenjan, dhondtKoltuk, geçenIds, kontenjanPartiId };
}