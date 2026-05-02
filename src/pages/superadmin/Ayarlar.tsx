import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { useAppMode } from "@/hooks/useAppMode";
import { AppMode, modeLabel } from "@/lib/secim";
import { Vote, Landmark } from "lucide-react";

const Ayarlar = () => {
  const { user } = useAuth();
  const [pwd, setPwd] = useState("");
  const [busy, setBusy] = useState(false);
  const { mode, updateMode, loading: modeLoading } = useAppMode();
  const [savingMode, setSavingMode] = useState(false);

  const switchMode = async (next: AppMode) => {
    if (next === mode) return;
    if (!confirm(
      `Aktif mod '${modeLabel(next)}' olarak değiştirilecek. Tüm kullanıcıların arayüzü buna göre güncellenir. Diğer modun verileri silinmez. Onaylıyor musunuz?`
    )) return;
    setSavingMode(true);
    const err = await updateMode(next);
    setSavingMode(false);
    if (err) toast.error(err.message);
    else toast.success(`Aktif mod: ${modeLabel(next)}`);
  };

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
    <div className="max-w-2xl space-y-4">
      <h2 className="text-2xl font-semibold">Ayarlar</h2>

      <Card>
        <CardHeader>
          <CardTitle>Sistem Modu</CardTitle>
          <p className="text-sm text-muted-foreground">
            Aktif mod tüm kullanıcıların arayüzünü etkiler. Yerel modda il/ilçe belediye ve meclis seçimleri,
            Genel modda yalnızca cumhurbaşkanlığı seçimi gösterilir. Mod değiştirildiğinde önceki modun verileri silinmez.
          </p>
        </CardHeader>
        <CardContent>
          {modeLoading ? (
            <p className="text-sm text-muted-foreground">Yükleniyor...</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={savingMode}
                onClick={() => switchMode("yerel")}
                className={`text-left p-4 rounded-lg border-2 transition ${
                  mode === "yerel"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Landmark className="w-5 h-5" />
                  <span className="font-semibold">Yerel Seçim</span>
                  {mode === "yerel" && <span className="ml-auto text-xs bg-primary text-primary-foreground rounded px-2 py-0.5">Aktif</span>}
                </div>
                <p className="text-xs text-muted-foreground">İl Belediye, İlçe Belediye, Meclis</p>
              </button>

              <button
                type="button"
                disabled={savingMode}
                onClick={() => switchMode("genel")}
                className={`text-left p-4 rounded-lg border-2 transition ${
                  mode === "genel"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Vote className="w-5 h-5" />
                  <span className="font-semibold">Genel Seçim</span>
                  {mode === "genel" && <span className="ml-auto text-xs bg-primary text-primary-foreground rounded px-2 py-0.5">Aktif</span>}
                </div>
                <p className="text-xs text-muted-foreground">Cumhurbaşkanlığı</p>
              </button>
            </div>
          )}
        </CardContent>
      </Card>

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
