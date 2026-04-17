import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

const Ayarlar = () => {
  const { user } = useAuth();
  const [pwd, setPwd] = useState("");
  const [busy, setBusy] = useState(false);

  const change = async () => {
    if (pwd.length < 6) { toast.error("En az 6 karakter"); return; }
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("update-user-password", {
      body: { target_user_id: user?.id, new_password: pwd },
    });
    setBusy(false);
    if (error || !data?.ok) return toast.error(data?.error || error?.message || "Hata");
    toast.success("Şifre güncellendi");
    setPwd("");
  };

  return (
    <div className="max-w-md space-y-4">
      <h2 className="text-2xl font-semibold">Ayarlar</h2>
      <Card>
        <CardHeader><CardTitle>Süperadmin Şifresi</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div><Label>Yeni Şifre</Label><Input type="text" value={pwd} onChange={(e) => setPwd(e.target.value)} /></div>
          <Button onClick={change} disabled={busy}>Şifreyi Güncelle</Button>
        </CardContent>
      </Card>
    </div>
  );
};
export default Ayarlar;
