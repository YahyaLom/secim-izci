import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { AppMode } from "@/lib/secim";

/**
 * Sistem genelinde aktif uygulama modunu (yerel | genel) okur.
 * Realtime ile değişikliklere abone olur, böylece superadmin modu değiştirince
 * diğer kullanıcıların ekranı otomatik güncellenir.
 */
export const useAppMode = () => {
  const [mode, setMode] = useState<AppMode>("yerel");
  const [loading, setLoading] = useState(true);

  const fetchMode = useCallback(async () => {
    const { data } = await supabase
      .from("app_settings")
      .select("active_mode")
      .eq("id", true)
      .maybeSingle();
    if (data?.active_mode) setMode(data.active_mode as AppMode);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchMode();
    const channel = supabase
      .channel("app_settings_mode")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "app_settings" },
        (payload: any) => {
          const newMode = payload.new?.active_mode;
          if (newMode) setMode(newMode as AppMode);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchMode]);

  const updateMode = useCallback(async (next: AppMode) => {
    const { error } = await supabase
      .from("app_settings")
      .update({ active_mode: next, updated_at: new Date().toISOString() })
      .eq("id", true);
    if (!error) setMode(next);
    return error;
  }, []);

  return { mode, loading, updateMode, refresh: fetchMode };
};