import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { CheckCircle2, Lock, School, Save } from "lucide-react";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; }
interface Okul { id: string; ad: string; ilce_id: string; toplam_secmen: number | null; }

const MusahitPanel = () => {
  const { profile, user } = useAuth();
  const [okul, setOkul] = useState<Okul | null>(null);
  const [ilceAd, setIlceAd] = useState<string>(""); 
  const [ilAd, setIlAd] = useState<string>("");
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [sandikId, setSandikId] = useState<string | null>(null);
  const [form, setForm] = useState({ toplam_secmen: 0, kullanilan_oy: 0, gecersiz_oy: 0, oylar: {} as Record<string, number> });
  const [busy, setBusy] = useState(false);
  const [readonly, setReadonly] = useState(false);

  const load = async () => {
    if (!profile?.assigned_school_id || !user) return;
    const [{ data: o }, { data: pa }, { data: s }] = await Promise.all([
      supabase.from("okullar").select("*, ilceler(ad, iller(ad))").eq("id", profile.assigned_school_id).maybeSingle(),
      supabase.from("partiler").select("*").order("sira"),
      supabase.from("sandik_sonuclari").select("*").eq("okul_id", profile.assigned_school_id).maybeSingle(),
    ]);
    if (o) {
      setOkul({ id: o.id, ad: o.ad, ilce_id: o.ilce_id, toplam_secmen: o.toplam_secmen });
      setIlceAd((o as any).ilceler?.ad ?? "");
      setIlAd((o as any).ilceler?.iller?.ad ?? "");
    }
    setPartiler(pa ?? []);

    const baseToplam = o?.toplam_secmen ?? 0;
    const oylarMap: Record<string, number> = {};
    (pa ?? []).forEach((p) => { oylarMap[p.id] = 0; });

    if (s) {
      setSandikId(s.id);
      const { data: ov } = await supabase.from("parti_oylari").select("*").eq("sandik_id", s.id);
      (ov ?? []).forEach((x: any) => { oylarMap[x.parti_id] = x.oy_sayisi; });
      setForm({ toplam_secmen: s.toplam_secmen, kullanilan_oy: s.kullanilan_oy, gecersiz_oy: s.gecersiz_oy, oylar: oylarMap });
      // Müşahit: kendisi mi girdi?
      setReadonly(s.giren_user_id !== user.id);
    } else {
      setForm({ toplam_secmen: baseToplam, kullanilan_oy: 0, gecersiz_oy: 0, oylar: oylarMap });
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [profile?.assigned_school_id]);

  const tParti = useMemo(() => Object.values(form.oylar).reduce((a, b) => a + b, 0), [form.oylar]);
  const fark = form.kullanilan_oy - (tParti + form.gecersiz_oy);
  const hata = tParti + form.gecersiz_oy > form.kullanilan_oy;

  const submit = async () => {
    if (!user || !okul) return;
    if (hata) { toast.error("Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz."); return; }
    if (form.kullanilan_oy > form.toplam_secmen) { toast.error("Kullanılan oy, toplam seçmenden büyük olamaz."); return; }

    setBusy(true);
    let sId = sandikId;
    if (!sId) {
      const { data, error } = await supabase.from("sandik_sonuclari").insert({
        okul_id: okul.id,
        toplam_secmen: form.toplam_secmen,
        kullanilan_oy: form.kullanilan_oy,
        gecersiz_oy: form.gecersiz_oy,
        giren_user_id: user.id,
      }).select().single();
      if (error || !data) { setBusy(false); toast.error(error?.message || "Hata"); return; }
      sId = data.id; setSandikId(data.id);
    } else {
      const { error } = await supabase.from("sandik_sonuclari").update({
        toplam_secmen: form.toplam_secmen,
        kullanilan_oy: form.kullanilan_oy,
        gecersiz_oy: form.gecersiz_oy,
      }).eq("id", sId);
      if (error) { setBusy(false); toast.error(error.message); return; }
    }

    for (const p of partiler) {
      const v = form.oylar[p.id] ?? 0;
      const { data: existing } = await supabase.from("parti_oylari").select("id").eq("sandik_id", sId!).eq("parti_id", p.id).maybeSingle();
      if (existing) {
        await supabase.from("parti_oylari").update({ oy_sayisi: v }).eq("id", existing.id);
      } else {
        await supabase.from("parti_oylari").insert({ sandik_id: sId!, parti_id: p.id, oy_sayisi: v });
      }
    }
    setBusy(false);
    toast.success("Veriler kaydedildi");
    load();
  };

  if (!profile?.assigned_school_id) {
    return (
      <AppShell title="Müşahit Paneli" nav={[]}>
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          Size atanmış bir okul bulunmuyor. Süperadmin ile iletişime geçin.
        </CardContent></Card>
      </AppShell>
    );
  }

  return (
    <AppShell title="Müşahit Paneli" nav={[]}>
      <div className="space-y-4 max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <School className="w-5 h-5 text-primary" /> Atanan Sandık
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-semibold">{okul?.ad}</p>
            <p className="text-sm text-muted-foreground">{ilAd} / {ilceAd}</p>
            <div className="mt-2 flex gap-2 flex-wrap">
              <Badge variant="secondary">Giriş Hakkı: {profile.login_count}/3</Badge>
              {readonly && <Badge variant="outline"><Lock className="w-3 h-3 mr-1" /> Salt Okunur (başka kullanıcı girdi)</Badge>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Sandık Verileri</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <fieldset disabled={readonly} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Toplam Seçmen</Label>
                  <Input type="number" value={form.toplam_secmen} onChange={(e) => setForm({ ...form, toplam_secmen: parseInt(e.target.value) || 0 })} />
                </div>
                <div>
                  <Label>Kullanılan Oy</Label>
                  <Input type="number" value={form.kullanilan_oy} onChange={(e) => setForm({ ...form, kullanilan_oy: parseInt(e.target.value) || 0 })} />
                </div>
              </div>
              <div>
                <Label>Geçersiz Oy</Label>
                <Input type="number" value={form.gecersiz_oy} onChange={(e) => setForm({ ...form, gecersiz_oy: parseInt(e.target.value) || 0 })} />
              </div>

              <div className="space-y-2">
                <Label>Parti Oyları</Label>
                {partiler.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Süperadmin henüz parti tanımlamadı.</p>
                ) : partiler.map((p) => (
                  <div key={p.id} className="flex items-center gap-2">
                    <span className="w-9 h-9 rounded flex items-center justify-center text-xs font-bold text-white overflow-hidden shrink-0" style={{ backgroundColor: (p as any).logo_url ? "hsl(var(--muted))" : (p.renk || "#3b82f6") }}>
                      {(p as any).logo_url ? (
                        <img src={(p as any).logo_url} alt={p.ad} className="w-full h-full object-contain" />
                      ) : (
                        (p.kisaltma || p.ad).slice(0, 3).toUpperCase()
                      )}
                    </span>
                    <span className="flex-1 text-sm font-medium truncate">{p.ad}</span>
                    <Input className="w-24" type="number" value={form.oylar[p.id] ?? 0} onChange={(e) => setForm({ ...form, oylar: { ...form.oylar, [p.id]: parseInt(e.target.value) || 0 } })} />
                  </div>
                ))}
              </div>

              <div className={`p-3 rounded-lg text-sm ${hata ? "bg-destructive/10 text-destructive" : "bg-muted"}`}>
                <div className="flex justify-between"><span>Parti Oyları Toplamı:</span><span className="font-medium">{tParti}</span></div>
                <div className="flex justify-between"><span>+ Geçersiz Oy:</span><span className="font-medium">{form.gecersiz_oy}</span></div>
                <div className="flex justify-between border-t pt-1 mt-1"><span>Toplam:</span><span className="font-medium">{tParti + form.gecersiz_oy}</span></div>
                <div className="flex justify-between"><span>Kullanılan Oy:</span><span className="font-medium">{form.kullanilan_oy}</span></div>
                <div className="flex justify-between font-semibold mt-1"><span>Fark:</span><span>{fark}</span></div>
                {hata && <p className="mt-2">⚠ Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz!</p>}
              </div>

              <Button onClick={submit} disabled={busy || hata} className="w-full">
                <Save className="w-4 h-4 mr-2" /> Kaydet
              </Button>
              {sandikId && !readonly && (
                <p className="text-xs text-success flex items-center gap-1 justify-center">
                  <CheckCircle2 className="w-3 h-3" /> Daha önce kaydetmiş bulunuyorsunuz, güncelleyebilirsiniz.
                </p>
              )}
            </fieldset>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
};

export default MusahitPanel;
