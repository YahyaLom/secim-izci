import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { applyMarkaTheme, Marka } from "@/lib/marka";
import iyiLogo from "@/assets/iyi-parti-logo.svg.asset.json";
import iyiKareLogo from "@/assets/iyi-parti-kare-logo.svg.asset.json";

/** İYİ Parti için paket içi varsayılan logolar (DB'de logo yoksa kullanılır). */
const VARSAYILAN_LOGOLAR: Record<string, { logo: string; kare: string }> = {
  iyi: { logo: iyiLogo.url, kare: iyiKareLogo.url },
};

const FALLBACK: Marka = {
  id: "", anahtar: "iyi", ad: "İYİ Parti", kisa_ad: "İYİ Parti",
  renk: "#4bb3e5", logo_url: iyiLogo.url, kare_logo_url: iyiKareLogo.url, sira: 1,
};

export const markaLogolari = (m: Marka) => ({
  logo: m.logo_url || VARSAYILAN_LOGOLAR[m.anahtar]?.logo || null,
  kare: m.kare_logo_url || VARSAYILAN_LOGOLAR[m.anahtar]?.kare || VARSAYILAN_LOGOLAR[m.anahtar]?.logo || null,
});

/** Aktif markayı okur, temayı uygular ve değişiklikleri canlı dinler. */
export const useMarka = () => {
  const [marka, setMarka] = useState<Marka>(FALLBACK);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [{ data: settings }, { data: markalar }] = await Promise.all([
      supabase.from("app_settings" as any).select("aktif_marka").maybeSingle(),
      supabase.from("marka_ayarlari" as any).select("*").order("sira"),
    ]);
    const key = (settings as any)?.aktif_marka || "iyi";
    const found = ((markalar ?? []) as any[]).find((m) => m.anahtar === key) as Marka | undefined;
    const active = found ?? FALLBACK;
    setMarka(active);
    applyMarkaTheme(active.renk);
    applyMarkaMeta(active);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("marka-degisim")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "marka_ayarlari" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  return { marka, logolar: markaLogolari(marka), loading, reload: load };
};
