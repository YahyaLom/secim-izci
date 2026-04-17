import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Idempotent client-side bootstrap of the superadmin user on first load.
let attempted = false;
export const useBootstrapSuperadmin = () => {
  useEffect(() => {
    if (attempted) return;
    attempted = true;
    supabase.functions.invoke("bootstrap-superadmin").catch(() => { /* no-op */ });
  }, []);
};
