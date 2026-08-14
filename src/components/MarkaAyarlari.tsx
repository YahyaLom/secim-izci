import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Check, Upload, Plus } from "lucide-react";
import { Marka, applyMarkaTheme } from "@/lib/marka";
import { markaLogolari } from "@/hooks/useMarka";

const MAX_LOGO_BYTES = 500 * 1024;

/** Süperadmin: sistemin hangi parti için çalıştığını seçer ve marka görsellerini yönetir. */
const MarkaAyarlari = () => {
  const [markalar, setMarkalar] = useState<Marka[]>([]);
  const [aktif, setAktif] = useState<string>("iyi");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [{ data: ms }, { data: st }] = await Promise.all([
      supabase.from("marka_ayarlari" as any).select("*").order("sira"),
      supabase.from("app_settings" as any).select("aktif_marka").maybeSingle(),
    ]);
    setMarkalar(((ms ?? []) as any) as Marka[]);
    setAktif((st as any)?.aktif_marka || "iyi");
  };
  useEffect(() => { load(); }, []);

  const secAktif = async (m: Marka) => {
    setBusy(true);
    const { error } = await supabase.from("app_settings" as any).update({ aktif_marka: m.anahtar } as any).eq("id", true);
    setBusy(false);
    if (error) return toast.error(error.message);
    setAktif(m.anahtar);
    applyMarkaTheme(m.renk);
    toast.success(`Sistem artık ${m.ad} için çalışıyor`);
  };

  const guncelle = async (m: Marka, patch: Partial<Marka>) => {
    const { error } = await supabase.from("marka_ayarlari" as any).update(patch as any).eq("id", m.id);
    if (error) return toast.error(error.message);
    if (m.anahtar === aktif && patch.renk) applyMarkaTheme(patch.renk);
    toast.success("Marka güncellendi");
    load();
  };

  const ekle = async () => {
    const ad = prompt("Yeni parti adı");
    if (!ad?.trim()) return;
    const anahtar = ad.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24) || `marka-${Date.now()}`;
    const { error } = await supabase.from("marka_ayarlari" as any).insert({
      anahtar, ad: ad.trim(), kisa_ad: ad.trim().slice(0, 20), renk: "#3b82f6", sira: markalar.length + 1,
    } as any);
    if (error) return toast.error(error.message);
    load();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sistem Markası (Hangi Parti?)</CardTitle>
        <p className="text-sm text-muted-foreground">
          Seçtiğiniz partiye göre tüm sistemdeki <strong>logo, isim, başlık metinleri ve renk teması</strong> otomatik değişir.
          Her marka için ayrı logo yükleyebilir, ana rengi belirleyebilirsiniz.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {markalar.map((m) => (
          <MarkaSatiri
            key={m.id}
            marka={m}
            aktif={m.anahtar === aktif}
            busy={busy}
            onSec={() => secAktif(m)}
            onGuncelle={(patch) => guncelle(m, patch)}
          />
        ))}
        <Button variant="outline" size="sm" onClick={ekle}><Plus className="w-4 h-4 mr-1" /> Yeni Parti Ekle</Button>
      </CardContent>
    </Card>
  );
};

const MarkaSatiri = ({ marka, aktif, busy, onSec, onGuncelle }: {
  marka: Marka; aktif: boolean; busy: boolean;
  onSec: () => void; onGuncelle: (patch: Partial<Marka>) => void;
}) => {
  const [ad, setAd] = useState(marka.ad);
  const [kisa, setKisa] = useState(marka.kisa_ad);
  const [renk, setRenk] = useState(marka.renk);
  const logoRef = useRef<HTMLInputElement>(null);
  const kareRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const logolar = markaLogolari(marka);

  useEffect(() => { setAd(marka.ad); setKisa(marka.kisa_ad); setRenk(marka.renk); }, [marka]);

  const upload = async (file: File, alan: "logo_url" | "kare_logo_url") => {
    if (!file.type.startsWith("image/")) return toast.error("Sadece görsel dosya yükleyebilirsiniz");
    if (file.size > MAX_LOGO_BYTES) return toast.error("Logo en fazla 500 KB olabilir");
    setUploading(true);
    const ext = file.name.split(".").pop() || "png";
    const path = `marka/${marka.anahtar}-${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("parti-logolari").upload(path, file, { upsert: false });
    if (error) { setUploading(false); return toast.error(error.message); }
    const { data: pub } = supabase.storage.from("parti-logolari").getPublicUrl(path);
    setUploading(false);
    onGuncelle({ [alan]: pub.publicUrl } as Partial<Marka>);
  };

  return (
    <div className={`p-4 rounded-lg border-2 space-y-3 ${aktif ? "border-primary bg-primary/5" : "border-border"}`}>
      <div className="flex items-center gap-3 flex-wrap">
        <div className="w-12 h-12 rounded-md border bg-card flex items-center justify-center overflow-hidden shrink-0">
          {logolar.kare ? <img src={logolar.kare} alt={`${marka.ad} logosu`} className="w-full h-full object-contain p-1" />
            : <span className="text-xs text-muted-foreground">logo</span>}
        </div>
        <div className="flex-1 min-w-[140px]">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold">{marka.ad}</span>
            {aktif && <span className="text-[10px] bg-primary text-primary-foreground rounded px-2 py-0.5">AKTİF MARKA</span>}
          </div>
          <span className="text-xs text-muted-foreground">{marka.kisa_ad}</span>
        </div>
        {!aktif && <Button size="sm" variant="outline" disabled={busy} onClick={onSec}>Bu partiyi seç</Button>}
        {aktif && <Check className="w-5 h-5 text-primary" />}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div><Label className="text-xs">Parti Adı</Label><Input value={ad} onChange={(e) => setAd(e.target.value)} /></div>
        <div><Label className="text-xs">Kısa Ad</Label><Input value={kisa} maxLength={24} onChange={(e) => setKisa(e.target.value)} /></div>
        <div>
          <Label className="text-xs">Ana Renk</Label>
          <div className="flex gap-2">
            <Input type="color" className="w-14 p-1" value={renk} onChange={(e) => setRenk(e.target.value)} />
            <Input value={renk} onChange={(e) => setRenk(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input ref={logoRef} type="file" accept="image/*" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f, "logo_url"); e.target.value = ""; }} />
        <input ref={kareRef} type="file" accept="image/*" hidden
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f, "kare_logo_url"); e.target.value = ""; }} />
        <Button size="sm" variant="outline" disabled={uploading} onClick={() => logoRef.current?.click()}>
          <Upload className="w-4 h-4 mr-1" /> Geniş Logo
        </Button>
        <Button size="sm" variant="outline" disabled={uploading} onClick={() => kareRef.current?.click()}>
          <Upload className="w-4 h-4 mr-1" /> Kare Logo
        </Button>
        <Button size="sm" onClick={() => onGuncelle({ ad, kisa_ad: kisa, renk })}>Kaydet</Button>
      </div>
    </div>
  );
};

export default MarkaAyarlari;
