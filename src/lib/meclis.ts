/**
 * Yerel seçim meclis üye sayısı hesaplama ve D'Hondt + kontenjan dağıtımı.
 *
 * Kaynak: 2972 sayılı Mahalli İdareler Seçimi Kanunu.
 */

/** Büyükşehir olmayan il/ilçe belediye meclisi & il genel meclisi: nüfusa göre toplam üye. */
export const uyeSayisiNonBuyuksehir = (nufus: number): number => {
  if (nufus <= 10_000) return 9;
  if (nufus <= 20_000) return 11;
  if (nufus <= 50_000) return 15;
  if (nufus <= 100_000) return 25;
  if (nufus <= 250_000) return 31;
  if (nufus <= 500_000) return 37;
  if (nufus <= 1_000_000) return 45;
  return 55;
};

/** Büyükşehir ilçe meclis üye sayısı (ilçe nüfusuna göre). */
export const uyeSayisiBuyuksehirIlce = (nufus: number): number => {
  if (nufus <= 25_000) return 2;
  if (nufus <= 50_000) return 3;
  if (nufus <= 75_000) return 4;
  if (nufus <= 100_000) return 5;
  // 100.000 üzeri: 5 baz + her 100k için +1, küsur > 50k ise +1 daha
  const ek = nufus - 100_000;
  const tam = Math.floor(ek / 100_000);
  const kusur = ek - tam * 100_000;
  return 5 + tam + (kusur > 50_000 ? 1 : 0);
};

/** Büyükşehir ilçesinin il genel meclisine gönderdiği üye sayısı (= ilçe meclis üye sayısı kuralı). */
export const ilMeclisIlceKontribusyonu = uyeSayisiBuyuksehirIlce;

/** Toplam meclis üye sayısına göre birinci partiye verilecek kontenjan koltuk sayısı. */
export const kontenjanSayisi = (toplamUye: number): number => {
  if (toplamUye === 9 || toplamUye === 11) return 1;
  if (toplamUye === 15) return 2;
  if (toplamUye === 25 || toplamUye === 31) return 3;
  if (toplamUye === 37) return 4;
  if (toplamUye === 45) return 5;
  if (toplamUye === 55) return 6;
  return 0;
};

export interface PartiOyu {
  parti_id: string;
  oy: number;
}

export interface KoltukSonuc {
  parti_id: string;
  oy: number;
  yuzde: number;
  kontenjan: number;
  dhondt: number;
  toplam: number;
}

/**
 * %10 baraj + (varsa) kontenjan + D'Hondt ile koltuk dağıtımı.
 * `kontenjan` = 0 verilirse (örn. il genel meclisi) kontenjan adımı atlanır.
 */
export const hesaplaMeclisDagilimi = (
  oylar: PartiOyu[],
  toplamUye: number,
  kontenjan: number,
): { dagilim: KoltukSonuc[]; barajAlti: PartiOyu[]; toplamGecerli: number; barajOy: number } => {
  const toplamGecerli = oylar.reduce((a, o) => a + o.oy, 0);
  const barajOy = Math.ceil(toplamGecerli * 0.1);
  const barajUstu = oylar.filter((o) => o.oy >= barajOy && o.oy > 0);
  const barajAlti = oylar.filter((o) => o.oy < barajOy && o.oy > 0);

  // Başlangıç sonuç haritası
  const map = new Map<string, KoltukSonuc>();
  barajUstu.forEach((o) =>
    map.set(o.parti_id, {
      parti_id: o.parti_id,
      oy: o.oy,
      yuzde: toplamGecerli > 0 ? (o.oy / toplamGecerli) * 100 : 0,
      kontenjan: 0,
      dhondt: 0,
      toplam: 0,
    }),
  );

  if (barajUstu.length === 0 || toplamUye <= 0) {
    return { dagilim: [], barajAlti, toplamGecerli, barajOy };
  }

  // Kontenjan koltukları birinci partiye
  let kalan = toplamUye;
  if (kontenjan > 0) {
    const sorted = [...barajUstu].sort((a, b) => b.oy - a.oy);
    const birinci = sorted[0];
    const k = Math.min(kontenjan, toplamUye);
    map.get(birinci.parti_id)!.kontenjan = k;
    kalan -= k;
  }

  // D'Hondt
  // Her parti için (oy / bolen) hesaplayıp en yüksekten kalan koltuk kadar dağıt.
  const sayaclar = new Map<string, number>();
  barajUstu.forEach((o) => sayaclar.set(o.parti_id, 1));

  for (let i = 0; i < kalan; i++) {
    let best: { pid: string; q: number } | null = null;
    barajUstu.forEach((o) => {
      const b = sayaclar.get(o.parti_id)!;
      const q = o.oy / b;
      if (!best || q > best.q) best = { pid: o.parti_id, q };
    });
    if (!best) break;
    map.get(best.pid)!.dhondt += 1;
    sayaclar.set(best.pid, sayaclar.get(best.pid)! + 1);
  }

  const dagilim = Array.from(map.values())
    .map((r) => ({ ...r, toplam: r.kontenjan + r.dhondt }))
    .sort((a, b) => b.toplam - a.toplam || b.oy - a.oy);

  return { dagilim, barajAlti, toplamGecerli, barajOy };
};
