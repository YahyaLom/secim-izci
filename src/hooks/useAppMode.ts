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
  const [yerelEnabled, setYerelEnabled] = useState<boolean>(true);
  const [genelEnabled, setGenelEnabled] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  const fetchMode = useCallback(async () => {
    const { data } = await supabase
      .from("app_settings")
      .select("active_mode, yerel_enabled, genel_enabled")
      .eq("id", true)
      .maybeSingle();
    if (data?.active_mode) setMode(data.active_mode as AppMode);
    if (data) {
      setYerelEnabled(!!(data as any).yerel_enabled);
      setGenelEnabled(!!(data as any).genel_enabled);
    }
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
          if (payload.new) {
            if (typeof payload.new.yerel_enabled === "boolean") setYerelEnabled(payload.new.yerel_enabled);
            if (typeof payload.new.genel_enabled === "boolean") setGenelEnabled(payload.new.genel_enabled);
          }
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

  const updateEnabled = useCallback(async (which: AppMode, enabled: boolean) => {
    const patch = which === "yerel"
      ? { yerel_enabled: enabled, updated_at: new Date().toISOString() }
      : { genel_enabled: enabled, updated_at: new Date().toISOString() };
    const { error } = await supabase.from("app_settings").update(patch).eq("id", true);
    if (!error) {
      if (which === "yerel") setYerelEnabled(enabled);
      else setGenelEnabled(enabled);
    }
    return error;
  }, []);

  return { mode, yerelEnabled, genelEnabled, loading, updateMode, updateEnabled, refresh: fetchMode };
};