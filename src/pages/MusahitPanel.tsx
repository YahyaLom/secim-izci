import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NumberInput } from "@/components/NumberInput";
import { toast } from "sonner";
import { CheckCircle2, Lock, School, Save, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; logo_url?: string | null; }
interface SandikInfo {
  id: string; sandik_no: string; toplam_secmen: number; toplam_secmen_locked: boolean;
  okul_ad: string; ilce_ad: string; il_ad: string;
}

const MusahitPanel = () => {
  const { profile, user } = useAuth();
  const [sandiklar, setSandiklar] = useState<SandikInfo[]>([]);
  const [selSandikId, setSelSandikId] = useState<string | null>(null);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [sonucId, setSonucId] = useState<string | null>(null);
  const [form, setForm] = useState({ toplam_secmen: 0, kullanilan_oy: 0, gecersiz_oy: 0, oylar: {} as Record<string, number> });
  const [busy, setBusy] = useState(false);
  const [readonly, setReadonly] = useState(false);

  // Load assigned sandıklar + partiler once
  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: ms }, { data: pa }] = await Promise.all([
        supabase
          .from("musahit_sandik")
          .select("sandik_id, sandiklar(id, sandik_no, toplam_secmen, toplam_secmen_locked, okullar(ad, ilceler(ad, iller(ad))))")
          .eq("user_id", user.id),
        supabase.from("partiler").select("*").order("sira"),
      ]);
      const list: SandikInfo[] = (ms ?? []).map((row: any) => ({
        id: row.sandiklar.id,
        sandik_no: row.sandiklar.sandik_no,
        toplam_secmen: row.sandiklar.toplam_secmen ?? 0,
        toplam_secmen_locked: !!row.sandiklar.toplam_secmen_locked,
        okul_ad: row.sandiklar.okullar?.ad ?? "",
        ilce_ad: row.sandiklar.okullar?.ilceler?.ad ?? "",
        il_ad: row.sandiklar.okullar?.ilceler?.iller?.ad ?? "",
      }));
      list.sort((a, b) => a.sandik_no.localeCompare(b.sandik_no, "tr"));
      setSandiklar(list);
      setPartiler(pa ?? []);
      if (list.length > 0 && !selSandikId) setSelSandikId(list[0].id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const selSandik = useMemo(() => sandiklar.find((s) => s.id === selSandikId) ?? null, [sandiklar, selSandikId]);

  // Load sonuç + oylar for selected sandık
  const loadSonuc = async () => {
    if (!selSandik || !user) return;
    const { data: s } = await supabase.from("sandik_sonuclari").select("*").eq("sandik_id", selSandik.id).maybeSingle();
    const oylarMap: Record<string, number> = {};
    partiler.forEach((p) => { oylarMap[p.id] = 0; });
    if (s) {
      setSonucId(s.id);
      const { data: ov } = await supabase.from("parti_oylari").select("*").eq("sandik_id", selSandik.id);
      (ov ?? []).forEach((x: any) => { oylarMap[x.parti_id] = x.oy_sayisi; });
      setForm({ toplam_secmen: selSandik.toplam_secmen, kullanilan_oy: s.kullanilan_oy, gecersiz_oy: s.gecersiz_oy, oylar: oylarMap });
      setReadonly(s.giren_user_id !== user.id);
    } else {
      setSonucId(null);
      setForm({ toplam_secmen: selSandik.toplam_secmen, kullanilan_oy: 0, gecersiz_oy: 0, oylar: oylarMap });
      setReadonly(false);
    }
  };
  useEffect(() => { loadSonuc(); /* eslint-disable-next-line */ }, [selSandikId, partiler.length]);

  const tParti = useMemo(() => Object.values(form.oylar).reduce((a, b) => a + b, 0), [form.oylar]);
  const fark = form.kullanilan_oy - (tParti + form.gecersiz_oy);
  const hata = tParti + form.gecersiz_oy > form.kullanilan_oy;
  const effectiveTS = selSandik?.toplam_secmen_locked ? (selSandik?.toplam_secmen ?? 0) : form.toplam_secmen;
  const tsHata = !!selSandik && effectiveTS > 0 && form.kullanilan_oy > effectiveTS;

  const submit = async () => {
    if (!user || !selSandik) return;
    if (hata) { toast.error("Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz."); return; }
    if (tsHata) { toast.error(`Kullanılan oy, toplam seçmen sayısını (${effectiveTS}) geçemez.`); return; }

    setBusy(true);
    if (!selSandik.toplam_secmen_locked && form.toplam_secmen !== selSandik.toplam_secmen) {
      const { error: tsErr } = await supabase.from("sandiklar").update({ toplam_secmen: form.toplam_secmen }).eq("id", selSandik.id);
      if (tsErr) { setBusy(false); toast.error(tsErr.message); return; }
      setSandiklar((prev) => prev.map((x) => x.id === selSandik.id ? { ...x, toplam_secmen: form.toplam_secmen } : x));
    }
    let sId = sonucId;
    if (!sId) {
      const { data, error } = await supabase.from("sandik_sonuclari").insert({
        sandik_id: selSandik.id,
        kullanilan_oy: form.kullanilan_oy,
        gecersiz_oy: form.gecersiz_oy,
        giren_user_id: user.id,
      }).select().single();
      if (error || !data) { setBusy(false); toast.error(error?.message || "Hata"); return; }
      sId = data.id; setSonucId(data.id);
    } else {
      const { error } = await supabase.from("sandik_sonuclari").update({
        kullanilan_oy: form.kullanilan_oy,
        gecersiz_oy: form.gecersiz_oy,
      }).eq("id", sId);
      if (error) { setBusy(false); toast.error(error.message); return; }
    }

    for (const p of partiler) {
      const v = form.oylar[p.id] ?? 0;
      const { data: existing } = await supabase.from("parti_oylari").select("id").eq("sandik_id", selSandik.id).eq("parti_id", p.id).maybeSingle();
      if (existing) {
        await supabase.from("parti_oylari").update({ oy_sayisi: v }).eq("id", existing.id);
      } else {
        await supabase.from("parti_oylari").insert({ sandik_id: selSandik.id, parti_id: p.id, oy_sayisi: v });
      }
    }
    setBusy(false);
    toast.success("Veriler kaydedildi");
    loadSonuc();
  };

  const removeAssignment = async (sandikId: string) => {
    if (!user) return;
    const { error } = await supabase
      .from("musahit_sandik")
      .delete()
      .eq("user_id", user.id)
      .eq("sandik_id", sandikId);
    if (error) { toast.error(error.message); return; }
    toast.success("Sandık listenizden kaldırıldı");
    const newList = sandiklar.filter((s) => s.id !== sandikId);
    setSandiklar(newList);
    if (selSandikId === sandikId) {
      setSelSandikId(newList[0]?.id ?? null);
      setSonucId(null);
    }
  };

  if (sandiklar.length === 0) {
    return (
      <AppShell title="Müşahit Paneli" nav={[]}>
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          Size atanmış bir sandık bulunmuyor. Süperadmin ile iletişime geçin.
        </CardContent></Card>
      </AppShell>
    );
  }

  return (
    <AppShell title="Müşahit Paneli" nav={[]}>
      <div className="space-y-4 max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <School className="w-5 h-5 text-primary" /> Sandıklarım ({sandiklar.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Sandık Seçin</Label>
              <Select value={selSandikId ?? undefined} onValueChange={setSelSandikId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {sandiklar.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      #{s.sandik_no} — {s.okul_ad} ({s.ilce_ad}/{s.il_ad})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selSandik && (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{selSandik.okul_ad} • Sandık #{selSandik.sandik_no}</p>
                    <p className="text-sm text-muted-foreground">{selSandik.il_ad} / {selSandik.ilce_ad}</p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" size="sm" className="shrink-0 text-destructive hover:text-destructive">
                        <Trash2 className="w-4 h-4 sm:mr-1" />
                        <span className="hidden sm:inline">Listemden Sil</span>
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Sandığı listenizden silmek istiyor musunuz?</AlertDialogTitle>
                        <AlertDialogDescription>
                          #{selSandik.sandik_no} — {selSandik.okul_ad} sandığı atamanız kaldırılacak. Girdiğiniz oy verileri silinmez, ancak bu sandığı tekrar göremez ve düzenleyemezsiniz. Yeniden eklenmesi için süperadmin ile iletişime geçmeniz gerekir.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                        <AlertDialogAction onClick={() => removeAssignment(selSandik.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                          Evet, Sil
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
                <div className="mt-2 flex gap-2 flex-wrap">
                  <Badge variant="secondary">Giriş: {profile?.login_count ?? 0}</Badge>
                  {readonly && <Badge variant="outline"><Lock className="w-3 h-3 mr-1" /> Salt Okunur</Badge>}
                  {selSandik.toplam_secmen_locked && <Badge variant="outline"><Lock className="w-3 h-3 mr-1" /> Seçmen sayısı kilitli</Badge>}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {selSandik && (
          <Card>
            <CardHeader><CardTitle>Sandık Verileri</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <fieldset disabled={readonly} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Toplam Seçmen</Label>
                    <NumberInput
                      value={form.toplam_secmen}
                      onChange={(v) => setForm({ ...form, toplam_secmen: v })}
                      disabled={selSandik.toplam_secmen_locked}
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {selSandik.toplam_secmen_locked ? "Süperadmin tarafından kilitlendi." : "Düzenleyebilirsiniz."}
                    </p>
                  </div>
                  <div>
                    <Label>Kullanılan Oy</Label>
                    <NumberInput value={form.kullanilan_oy} onChange={(v) => setForm({ ...form, kullanilan_oy: v })} />
                  </div>
                </div>
                <div>
                  <Label>Geçersiz Oy</Label>
                  <NumberInput value={form.gecersiz_oy} onChange={(v) => setForm({ ...form, gecersiz_oy: v })} />
                </div>

                <div className="space-y-2">
                  <Label>Parti Oyları</Label>
                  {partiler.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Süperadmin henüz parti tanımlamadı.</p>
                  ) : partiler.map((p) => (
                    <div key={p.id} className="flex items-center gap-2">
                      <span className="w-9 h-9 rounded flex items-center justify-center text-xs font-bold text-white overflow-hidden shrink-0" style={{ backgroundColor: p.logo_url ? "hsl(var(--muted))" : (p.renk || "#3b82f6") }}>
                        {p.logo_url ? (
                          <img src={p.logo_url} alt={p.ad} className="w-full h-full object-contain" />
                        ) : (
                          (p.kisaltma || p.ad).slice(0, 3).toUpperCase()
                        )}
                      </span>
                      <span className="flex-1 text-sm font-medium truncate">{p.ad}</span>
                      <NumberInput className="w-24" value={form.oylar[p.id] ?? 0} onChange={(v) => setForm({ ...form, oylar: { ...form.oylar, [p.id]: v } })} />
                    </div>
                  ))}
                </div>

                <div className={`p-3 rounded-lg text-sm ${(hata || tsHata) ? "bg-destructive/10 text-destructive" : "bg-muted"}`}>
                  <div className="flex justify-between"><span>Parti Oyları:</span><span className="font-medium">{tParti}</span></div>
                  <div className="flex justify-between"><span>+ Geçersiz Oy:</span><span className="font-medium">{form.gecersiz_oy}</span></div>
                  <div className="flex justify-between border-t pt-1 mt-1"><span>Toplam:</span><span className="font-medium">{tParti + form.gecersiz_oy}</span></div>
                  <div className="flex justify-between"><span>Kullanılan Oy:</span><span className="font-medium">{form.kullanilan_oy}</span></div>
                  <div className="flex justify-between font-semibold mt-1"><span>Fark:</span><span>{fark}</span></div>
                  {hata && <p className="mt-2">⚠ Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz!</p>}
                  {tsHata && <p className="mt-2">⚠ Kullanılan oy, toplam seçmen sayısını ({effectiveTS}) geçemez!</p>}
                </div>

                <Button onClick={submit} disabled={busy || hata || tsHata} className="w-full">
                  <Save className="w-4 h-4 mr-2" /> Kaydet
                </Button>
                {sonucId && !readonly && (
                  <p className="text-xs text-success flex items-center gap-1 justify-center">
                    <CheckCircle2 className="w-3 h-3" /> Bu sandık için kayıt mevcut. Güncelleyebilirsiniz.
                  </p>
                )}
              </fieldset>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
};

export default MusahitPanel;
