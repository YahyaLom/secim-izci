import { useMemo } from "react";

export interface ParlamentoSeat {
  parti_id: string;
  ad: string;
  kisaltma?: string | null;
  renk: string;
  vekil: number;
}

interface Props {
  seats: ParlamentoSeat[];
  toplamSandalye: number;
  height?: number;
}

/**
 * Yarım daire şeklinde parlamento oturma düzeni.
 * Her milletvekili bir nokta (koltuk) ile temsil edilir.
 * Koltuklar partilerin vekil sayılarına göre soldan sağa renklendirilir.
 */
const ParlamentoChart = ({ seats, toplamSandalye, height = 320 }: Props) => {
  const { points, viewBox } = useMemo(() => {
    const total = Math.max(
      0,
      seats.reduce((a, s) => a + (s.vekil || 0), 0),
    );
    if (total === 0) return { points: [], viewBox: "0 0 800 420" };

    // Sıralı renk listesi (sol→sağ koltuklara dağıtılacak)
    const colorOrder: { color: string; partiId: string; ad: string; kisaltma?: string | null }[] = [];
    seats.forEach((s) => {
      for (let i = 0; i < s.vekil; i++) {
        colorOrder.push({ color: s.renk, partiId: s.parti_id, ad: s.ad, kisaltma: s.kisaltma });
      }
    });

    // Yarım daire için satır (ring) sayısını koltuk yoğunluğuna göre belirle
    const desiredRows = total <= 60 ? 4 : total <= 150 ? 6 : total <= 300 ? 8 : total <= 500 ? 10 : 12;
    // Halka sayısı toplam koltuktan büyük olamaz — aksi halde aşağıdaki dengeleme döngüsü sonsuza girer
    const rows = Math.max(1, Math.min(desiredRows, total));
    const cx = 400;
    const cy = 380;
    const rOuter = 360;
    const rInner = 150;
    const ringStep = (rOuter - rInner) / (rows - 1 || 1);

    // Her satırın yarıçapı ve çevresine göre koltuk sayısı (orantılı)
    const radii: number[] = [];
    for (let i = 0; i < rows; i++) radii.push(rInner + i * ringStep);
    const ringWeights = radii.map((r) => r); // çevre ~ r
    const weightSum = ringWeights.reduce((a, b) => a + b, 0);
    const ringCounts = ringWeights.map((w) => Math.max(1, Math.round((w / weightSum) * total)));

    // Toplamı düzelt
    let diff = total - ringCounts.reduce((a, b) => a + b, 0);
    let idx = ringCounts.length - 1;
    // Güvenlik: en fazla rows*total iterasyon — herhangi bir nedenle düzeltilemezse çık
    let guard = rows * Math.max(1, Math.abs(diff)) + rows + 1;
    while (diff !== 0 && guard-- > 0) {
      const delta = diff > 0 ? 1 : -1;
      if (ringCounts[idx] + delta >= 1) {
        ringCounts[idx] += delta;
        diff -= delta;
      }
      idx--;
      if (idx < 0) idx = ringCounts.length - 1;
    }

    // Koltuk noktalarını sırala: en dış halkadan başlayarak soldan sağa
    // (genel parlamento görselleştirmesinde de soldaki açı = sol parti)
    const pts: { x: number; y: number; r: number; color: string; partiId: string; ad: string; kisaltma?: string | null }[] = [];
    let seatIndex = 0;
    // Her halka için koltukları sırayla diziyoruz, halkalar arası "soldan sağa" sıra korunuyor
    // Strateji: tüm halkalardaki koltukları açıya göre birleşik sırala
    const flatSeats: { angle: number; ringR: number }[] = [];
    for (let ri = 0; ri < rows; ri++) {
      const count = ringCounts[ri];
      const r = radii[ri];
      // Açıyı π (sol) → 0 (sağ) dağıt
      const startAngle = Math.PI;
      const endAngle = 0;
      // Eşit aralık, kenar boşluğu için biraz içeri çek
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const angle = startAngle + (endAngle - startAngle) * t;
        flatSeats.push({ angle, ringR: r });
      }
    }
    // Soldan sağa sırala (angle büyükten küçüğe)
    flatSeats.sort((a, b) => b.angle - a.angle);

    const dotR = total > 400 ? 7 : total > 200 ? 9 : total > 100 ? 11 : 13;
    flatSeats.forEach((s, i) => {
      const meta = colorOrder[i];
      if (!meta) return;
      pts.push({
        x: cx + s.ringR * Math.cos(s.angle),
        y: cy - s.ringR * Math.sin(s.angle),
        r: dotR,
        color: meta.color,
        partiId: meta.partiId,
        ad: meta.ad,
        kisaltma: meta.kisaltma ?? null,
      });
      seatIndex++;
    });

    return { points: pts, viewBox: "0 0 800 420" };
  }, [seats]);

  const totalVekil = seats.reduce((a, s) => a + (s.vekil || 0), 0);

  return (
    <div className="w-full">
      <svg viewBox={viewBox} style={{ width: "100%", height }} role="img" aria-label="Meclis oturma düzeni">
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={p.color}>
            <title>{`${p.kisaltma || p.ad}`}</title>
          </circle>
        ))}
        <text x={400} y={355} textAnchor="middle" className="fill-foreground" style={{ fontSize: 64, fontWeight: 800 }}>
          {totalVekil || toplamSandalye}
        </text>
        <text x={400} y={395} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 18 }}>
          Milletvekili
        </text>
      </svg>
    </div>
  );
};

export default ParlamentoChart;