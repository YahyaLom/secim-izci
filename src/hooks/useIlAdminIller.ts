import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * İl admini için kendisine atanmış il id'lerini getirir.
 * Diğer roller için boş set döner; isIlAdmin false olur.
 */
export const useIlAdminIller = () => {
  const { user, role } = useAuth();
  const [ilIds, setIlIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!user || role !== "il_admin") {
        if (alive) { setIlIds(new Set()); setLoading(false); }
        return;
      }
      setLoading(true);
      const { data } = await supabase.from("il_admin_iller").select("il_id").eq("user_id", user.id);
      if (!alive) return;
      setIlIds(new Set((data ?? []).map((r: any) => r.il_id)));
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [user, role]);

  return { ilIds, isIlAdmin: role === "il_admin", loading };
};