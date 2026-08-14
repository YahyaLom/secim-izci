import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useAppMode } from "@/hooks/useAppMode";
import { AppMode, modeLabel } from "@/lib/secim";
import { Vote, Landmark } from "lucide-react";
import { InfoPanel } from "@/components/InfoPanel";
import MarkaAyarlari from "@/components/MarkaAyarlari";

const Ayarlar = () => {
  const { user } = useAuth();
  const [pwd, setPwd] = useState("");
  const [busy, setBusy] = useState(false);
  const { mode, yerelEnabled, genelEnabled, updateMode, updateEnabled, loading: modeLoading } = useAppMode();
  const [savingMode, setSavingMode] = useState(false);
  const [togglingYerel, setTogglingYerel] = useState(false);
  const [togglingGenel, setTogglingGenel] = useState(false);

  const switchMode = async (next: AppMode) => {
    if (next === mode) return;
    // Aktif yapılacak mod açık değilse otomatik aç
    if (next === "yerel" && !yerelEnabled) {
      const e = await updateEnabled("yerel", true);
      if (e) { toast.error(e.message); return; }
    }
    if (next === "genel" && !genelEnabled) {
      const e = await updateEnabled("genel", true);
      if (e) { toast.error(e.message); return; }
    }
    if (!confirm(
      `Aktif mod '${modeLabel(next)}' olarak değiştirilecek. Tüm kullanıcıların arayüzü buna göre güncellenir. Diğer modun verileri silinmez. Onaylıyor musunuz?`
    )) return;
    setSavingMode(true);
    const err = await updateMode(next);
    setSavingMode(false);
    if (err) toast.error(err.message);
    else toast.success(`Aktif mod: ${modeLabel(next)}`);
  };

  const toggleEnabled = async (which: AppMode, next: boolean) => {
    // Aktif modu kapatmaya izin verme
    if (!next && which === mode) {
      toast.error("Aktif modu kapatamazsınız. Önce diğer modu aktif yapın.");
      return;
    }
    if (which === "yerel") setTogglingYerel(true); else setTogglingGenel(true);
    const err = await updateEnabled(which, next);
    if (which === "yerel") setTogglingYerel(false); else setTogglingGenel(false);
    if (err) toast.error(err.message);
    else toast.success(`${modeLabel(which)} ${next ? "açıldı" : "kapatıldı"}`);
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

      <InfoPanel title="Ayarlar sayfası — bu ayarlar ne yapar?">
        <ul>
          <li>
            <strong>Aktif Mod:</strong> Müşahit ve okul yöneticisi ekranlarında görünen tek moddur.
            Aynı anda tek bir seçim yürütülür (Yerel <em>veya</em> Genel). Modu değiştirmek verileri silmez;
            diğer modun verileri arşivde kalır ve admin panelinden görüntülenebilir.
          </li>
          <li>
            <strong>Yerel Seçim:</strong> İl Belediye / İlçe Belediye / İlçe Meclisi
            (büyükşehir olmayan illerde ayrıca İl Genel Meclisi) oyları girilir.
          </li>
          <li>
            <strong>Genel Seçim:</strong> Cumhurbaşkanlığı ve Milletvekili oyları girilir.
          </li>
          <li>
            <strong>Mod anahtarı kapalıysa:</strong> O mod hem müşahitler hem adminler için gizlenir.
            Kapatmadan önce diğer modun aktif olduğundan emin olun.
          </li>
          <li>
            <strong>Süperadmin Şifresi:</strong> Bu paneli açan gizli hesabın şifresi.
            Değiştirdikten sonra kullanıcılara bildirmeyi unutmayın.
          </li>
        </ul>
      </InfoPanel>

      <MarkaAyarlari />

      <Card>
        <CardHeader>
          <CardTitle>Seçim Modları</CardTitle>
          <p className="text-sm text-muted-foreground">
            Her modu ayrı ayrı açıp kapatabilirsiniz. <strong>Aktif mod</strong> müşahit ve okul yönetici sayfalarında
            görünen tek moddur. Diğer mod açıksa, yöneticiler admin panelinde geçmiş verilere ulaşabilir.
            Bir mod kapalıysa admin panelinde de o moda erişim gizlenir. Veriler silinmez.
          </p>
        </CardHeader>
        <CardContent>
          {modeLoading ? (
            <p className="text-sm text-muted-foreground">Yükleniyor...</p>
          ) : (
            <div className="space-y-3">
              <ModeRow
                icon={<Landmark className="w-5 h-5" />}
                title="Yerel Seçim"
                desc="İl Belediye, İlçe Belediye, Meclis"
                enabled={yerelEnabled}
                isActive={mode === "yerel"}
                onToggle={(v) => toggleEnabled("yerel", v)}
                onMakeActive={() => switchMode("yerel")}
                toggling={togglingYerel}
                savingMode={savingMode}
              />
              <ModeRow
                icon={<Vote className="w-5 h-5" />}
                title="Genel Seçim"
                desc="Cumhurbaşkanlığı"
                enabled={genelEnabled}
                isActive={mode === "genel"}
                onToggle={(v) => toggleEnabled("genel", v)}
                onMakeActive={() => switchMode("genel")}
                toggling={togglingGenel}
                savingMode={savingMode}
              />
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

const ModeRow = ({
  icon, title, desc, enabled, isActive, onToggle, onMakeActive, toggling, savingMode,
}: {
  icon: React.ReactNode; title: string; desc: string;
  enabled: boolean; isActive: boolean;
  onToggle: (v: boolean) => void; onMakeActive: () => void;
  toggling: boolean; savingMode: boolean;
}) => (
  <div className={`p-4 rounded-lg border-2 transition ${isActive ? "border-primary bg-primary/5" : "border-border"}`}>
    <div className="flex items-center gap-3">
      {icon}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold">{title}</span>
          {isActive && <span className="text-[10px] bg-primary text-primary-foreground rounded px-2 py-0.5">AKTİF MOD</span>}
          {!enabled && <span className="text-[10px] bg-muted text-muted-foreground rounded px-2 py-0.5">KAPALI</span>}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
      </div>
      <div className="flex items-center gap-2">
        <Switch checked={enabled} disabled={toggling || isActive} onCheckedChange={onToggle} />
      </div>
    </div>
    {!isActive && enabled && (
      <Button size="sm" variant="outline" className="mt-3" disabled={savingMode} onClick={onMakeActive}>
        Aktif moda al
      </Button>
    )}
  </div>
);

export default Ayarlar;
