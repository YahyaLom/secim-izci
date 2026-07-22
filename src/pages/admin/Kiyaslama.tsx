import { useEffect, useMemo, useState } from "react";
import { AppMode } from "@/lib/secim";
import DetayliGorunum from "@/pages/admin/DetayliGorunum";
import { Card, CardContent } from "@/components/ui/card";
import { Activity, GitCompareArrows, Users, Vote } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/supabaseFetch";

const Kiyaslama = ({ viewMode = "yerel" }: { viewMode?: AppMode }) => {
  const [stats, setStats] = useState<{ toplamSandik: number; girilen: number; tSecmen: number; kullanilan: number } | null>(null);

  useEffect(() => {
    (async () => {
      const [sa, so] = await Promise.all([
        fetchAllRows<{ id: string; toplam_secmen: number }>((from, to) => supabase.from("sandiklar").select("id, toplam_secmen").range(from, to) as any),
        fetchAllRows<{ sandik_id: string; kullanilan_oy: number }>((from, to) => supabase.from("sandik_sonuclari").select("sandik_id, kullanilan_oy").range(from, to) as any),
      ]);
      const sandiklar = sa;
      const sonuclar = so;
      const tSecmen = sandiklar.reduce((a, s) => a + (s.toplam_secmen || 0), 0);
      const girilenSet = new Set<string>();
      let kullanilan = 0;
      sonuclar.forEach((s) => {
        girilenSet.add(s.sandik_id);
        kullanilan += s.kullanilan_oy || 0;
      });
      setStats({ toplamSandik: sandiklar.length, girilen: girilenSet.size, tSecmen, kullanilan });
    })();
  }, []);

  const ilerleme = stats && stats.toplamSandik > 0 ? (stats.girilen / stats.toplamSandik) * 100 : 0;
  const katilim = stats && stats.tSecmen > 0 ? (stats.kullanilan / stats.tSecmen) * 100 : 0;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <GitCompareArrows className="w-6 h-6 text-primary" />
          Kıyaslama
        </h1>
        <p className="text-sm text-muted-foreground">
          İki farklı görünümü yan yana karşılaştırın — aynı il için farklı seçim türü, ya da farklı iller için aynı/farklı seçim.
        </p>
      </div>

      {/* Tek Türkiye geneli özeti */}
      <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 via-background to-accent/5">
        <CardContent className="pt-5 pb-5">
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <Kpi icon={<Activity className="w-4 h-4" />} label="Açılan Sandık" value={stats ? `${stats.girilen.toLocaleString("tr")} / ${stats.toplamSandik.toLocaleString("tr")}` : "—"} sub={stats ? `%${ilerleme.toFixed(1)}` : undefined} />
            <Kpi icon={<Users className="w-4 h-4" />} label="Toplam Seçmen" value={stats ? stats.tSecmen.toLocaleString("tr") : "—"} />
            <Kpi icon={<Vote className="w-4 h-4" />} label="Kullanılan Oy" value={stats ? stats.kullanilan.toLocaleString("tr") : "—"} sub={stats ? `%${katilim.toFixed(1)} katılım` : undefined} />
            <Kpi icon={<GitCompareArrows className="w-4 h-4" />} label="Mod" value={viewMode === "genel" ? "Genel Seçim" : "Yerel Seçim"} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-primary/30">
          <CardContent className="pt-4">
            <div className="mb-3 inline-flex items-center gap-2 px-2 py-1 rounded-md bg-primary/10 text-primary text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-primary" /> Panel A
            </div>
            <DetayliGorunum viewMode={viewMode} hideNationalStrip />
          </CardContent>
        </Card>

        <Card className="border-accent/30">
          <CardContent className="pt-4">
            <div className="mb-3 inline-flex items-center gap-2 px-2 py-1 rounded-md bg-accent/20 text-accent-foreground text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-accent" /> Panel B
            </div>
            <DetayliGorunum viewMode={viewMode} hideNationalStrip />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

const Kpi = ({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) => (
  <div className="rounded-lg bg-background/60 backdrop-blur border p-3">
    <div className="flex items-center gap-1.5 text-muted-foreground text-[11px] mb-1">{icon}<span className="truncate">{label}</span></div>
    <p className="text-base sm:text-lg font-bold tabular-nums">{value}</p>
    {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
  </div>
);

export default Kiyaslama;