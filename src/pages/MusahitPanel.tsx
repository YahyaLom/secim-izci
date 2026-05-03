import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AppShell } from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { NumberInput } from "@/components/NumberInput";
import { toast } from "sonner";
import { CheckCircle2, Lock, School, Save, ArrowLeft, ArrowRight } from "lucide-react";
import { SECIM_TURLERI, SecimTuru, secimLabel, secimKisa, KapsamRow, turleriForMode, modeLabel } from "@/lib/secim";
import { useAppMode } from "@/hooks/useAppMode";
import {
  Parti, Aday, Ittifak, AdayPartiLink, VotableItem,
  votablesForSandik, fetchOylarMap, upsertOy, loadAdayDataset,
} from "@/lib/secimVeri";

interface SandikInfo {
  id: string; sandik_no: string; toplam_secmen: number; toplam_secmen_locked: boolean;
  okul_ad: string; ilce_ad: string; il_ad: string; il_id: string; ilce_id: string;
}

const MusahitPanel = () => {
  const { profile, user } = useAuth();
  const { mode } = useAppMode();
  const aktifTurler = useMemo(() => turleriForMode(mode).map((v) => SECIM_TURLERI.find((x) => x.value === v)!), [mode]);
  const [sandiklar, setSandiklar] = useState<SandikInfo[]>([]);
  const [selSandikId, setSelSandikId] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [kapsam, setKapsam] = useState<KapsamRow[]>([]);
  const [adaylar, setAdaylar] = useState<Aday[]>([]);
  const [ittifaklar, setIttifaklar] = useState<Ittifak[]>([]);
  const [adayPartileri, setAdayPartileri] = useState<AdayPartiLink[]>([]);
  // form per seçim türü
  type FormState = { sonucId: string | null; kullanilan_oy: number; gecersiz_oy: number; oylar: Record<string, number>; readonly: boolean };
  const emptyForm = (): FormState => ({ sonucId: null, kullanilan_oy: 0, gecersiz_oy: 0, oylar: {}, readonly: false });
  const [forms, setForms] = useState<Partial<Record<SecimTuru, FormState>>>({});
  const [toplamSecmen, setToplamSecmen] = useState(0); // sandık ortak alanı
  const [busy, setBusy] = useState(false);

  // step modlar arası değişince sınırla
  useEffect(() => { if (step >= aktifTurler.length) setStep(0); }, [aktifTurler, step]);

  // Initial load
  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: ms }, { data: pa }, { data: kp }, adayDs] = await Promise.all([
        supabase
          .from("musahit_sandik")
          .select("sandik_id, sandiklar(id, sandik_no, toplam_secmen, toplam_secmen_locked, okullar(ad, ilceler(id, ad, iller(id, ad))))")
          .eq("user_id", user.id),
        supabase.from("partiler").select("*").order("sira"),
        supabase.from("parti_secim_kapsam").select("*"),
        loadAdayDataset(),
      ]);
      const list: SandikInfo[] = (ms ?? []).map((row: any) => ({
        id: row.sandiklar.id,
        sandik_no: row.sandiklar.sandik_no,
        toplam_secmen: row.sandiklar.toplam_secmen ?? 0,
        toplam_secmen_locked: !!row.sandiklar.toplam_secmen_locked,
        okul_ad: row.sandiklar.okullar?.ad ?? "",
        ilce_ad: row.sandiklar.okullar?.ilceler?.ad ?? "",
        ilce_id: row.sandiklar.okullar?.ilceler?.id ?? "",
        il_ad: row.sandiklar.okullar?.ilceler?.iller?.ad ?? "",
        il_id: row.sandiklar.okullar?.ilceler?.iller?.id ?? "",
      }));
      list.sort((a, b) => a.sandik_no.localeCompare(b.sandik_no, "tr"));
      setSandiklar(list);
      setPartiler((pa ?? []) as any);
      setKapsam((kp ?? []) as any);
      setAdaylar(adayDs.adaylar);
      setIttifaklar(adayDs.ittifaklar);
      setAdayPartileri(adayDs.adayPartileri);
      if (list.length > 0 && !selSandikId) setSelSandikId(list[0].id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const selSandik = useMemo(() => sandiklar.find((s) => s.id === selSandikId) ?? null, [sandiklar, selSandikId]);
  const aktifTur: SecimTuru = aktifTurler[step]?.value ?? aktifTurler[0]?.value ?? "il_belediye";
  const votables: VotableItem[] = useMemo(() => {
    if (!selSandik) return [];
    return votablesForSandik(aktifTur, {
      partiler, kapsam, adaylar, ittifaklar, adayPartileri,
      il_id: selSandik.il_id, ilce_id: selSandik.ilce_id,
    });
  }, [partiler, kapsam, adaylar, ittifaklar, adayPartileri, aktifTur, selSandik]);

  // Load tüm 3 türün sonuçları
  const loadAll = async () => {
    if (!selSandik || !user) return;
    setToplamSecmen(selSandik.toplam_secmen);
    const next: Partial<Record<SecimTuru, FormState>> = {};
    const { data: sons } = await supabase
      .from("sandik_sonuclari").select("*").eq("sandik_id", selSandik.id);
    for (const tur of aktifTurler) {
      const fState = emptyForm();
      const son = (sons ?? []).find((x: any) => x.secim_turu === tur.value);
      if (son) {
        fState.sonucId = son.id;
        fState.kullanilan_oy = son.kullanilan_oy;
        fState.gecersiz_oy = son.gecersiz_oy;
        fState.readonly = son.giren_user_id !== user.id;
      }
      fState.oylar = await fetchOylarMap(selSandik.id, tur.value);
      next[tur.value] = fState;
    }
    setForms(next);
  };
  useEffect(() => {
    if (selSandik && (partiler.length || adaylar.length)) loadAll();
    // eslint-disable-next-line
  }, [selSandikId, partiler.length, adaylar.length, mode]);

  const f = forms[aktifTur] ?? emptyForm();
  const setF = (patch: Partial<FormState>) => setForms((prev) => ({
    ...prev, [aktifTur]: { ...(prev[aktifTur] ?? emptyForm()), ...patch },
  }));

  const tOy = useMemo(() => votables.reduce((a, p) => a + (f.oylar[p.id] ?? 0), 0), [votables, f.oylar]);
  const fark = f.kullanilan_oy - (tOy + f.gecersiz_oy);
  const hata = tOy + f.gecersiz_oy > f.kullanilan_oy;
  const effectiveTS = selSandik?.toplam_secmen_locked ? (selSandik?.toplam_secmen ?? 0) : toplamSecmen;
  const tsHata = !!selSandik && effectiveTS > 0 && f.kullanilan_oy > effectiveTS;

  const submit = async () => {
    if (!user || !selSandik) return;
    if (hata) return toast.error("Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz.");
    if (tsHata) return toast.error(`Kullanılan oy, toplam seçmen sayısını (${effectiveTS}) geçemez.`);
    setBusy(true);
    // toplam_secmen güncelle (tek seferlik, ortak)
    if (!selSandik.toplam_secmen_locked && toplamSecmen !== selSandik.toplam_secmen) {
      const { error: tsErr } = await supabase.from("sandiklar").update({ toplam_secmen: toplamSecmen }).eq("id", selSandik.id);
      if (tsErr) { setBusy(false); return toast.error(tsErr.message); }
      setSandiklar((prev) => prev.map((x) => x.id === selSandik.id ? { ...x, toplam_secmen: toplamSecmen } : x));
    }
    let sId = f.sonucId;
    if (!sId) {
      const { data, error } = await supabase.from("sandik_sonuclari").insert({
        sandik_id: selSandik.id, secim_turu: aktifTur,
        kullanilan_oy: f.kullanilan_oy, gecersiz_oy: f.gecersiz_oy,
        giren_user_id: user.id,
      }).select().single();
      if (error || !data) { setBusy(false); return toast.error(error?.message || "Hata"); }
      sId = data.id; setF({ sonucId: data.id });
    } else {
      const { error } = await supabase.from("sandik_sonuclari").update({
        kullanilan_oy: f.kullanilan_oy, gecersiz_oy: f.gecersiz_oy,
      }).eq("id", sId);
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    for (const p of votables) {
      const v = f.oylar[p.id] ?? 0;
      const { error } = await upsertOy(selSandik.id, aktifTur, p.id, v);
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    setBusy(false);
    toast.success(`${secimLabel(aktifTur)} kaydedildi`);
    if (step < aktifTurler.length - 1) setStep(step + 1);
    else loadAll();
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
              <Badge variant="outline" className="ml-auto text-[10px]">{modeLabel(mode)}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Sandık Seçin</Label>
              <Select value={selSandikId ?? undefined} onValueChange={(v) => { setSelSandikId(v); setStep(0); }}>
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
                <p className="font-semibold truncate">{selSandik.okul_ad} • Sandık #{selSandik.sandik_no}</p>
                <p className="text-sm text-muted-foreground">{selSandik.il_ad} / {selSandik.ilce_ad}</p>
                <div className="mt-2 flex gap-2 flex-wrap">
                  <Badge variant="secondary">Giriş: {profile?.login_count ?? 0}</Badge>
                  {selSandik.toplam_secmen_locked && <Badge variant="outline"><Lock className="w-3 h-3 mr-1" /> Seçmen sayısı kilitli</Badge>}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {selSandik && (
          <>
            {/* Step indicator (yalnız 2+ tür varsa) */}
            {aktifTurler.length > 1 && (
              <Card>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center gap-1 sm:gap-2">
                    {aktifTurler.map((t, i) => {
                      const done = !!forms[t.value]?.sonucId;
                      const active = i === step;
                      return (
                        <button
                          key={t.value}
                          onClick={() => setStep(i)}
                          className={`flex-1 px-2 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-colors ${
                            active ? "bg-primary text-primary-foreground border-primary"
                            : done ? "bg-success/10 text-success border-success/30"
                            : "bg-muted border-border text-muted-foreground"
                          }`}
                        >
                          <span className="block text-[10px] sm:text-xs opacity-80">Adım {i + 1}</span>
                          <span className="block truncate">{t.kisa}</span>
                          {done && <CheckCircle2 className="w-3 h-3 inline-block mt-0.5" />}
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader><CardTitle className="text-base">{secimLabel(aktifTur)} — Oy Girişi</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <fieldset disabled={f.readonly} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Toplam Seçmen</Label>
                      <NumberInput
                        value={toplamSecmen}
                        onChange={setToplamSecmen}
                        disabled={selSandik.toplam_secmen_locked}
                      />
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {selSandik.toplam_secmen_locked ? "Kilitli." : "Sandığa ortak."}
                      </p>
                    </div>
                    <div>
                      <Label>Kullanılan Oy</Label>
                      <NumberInput value={f.kullanilan_oy} onChange={(v) => setF({ kullanilan_oy: v })} />
                    </div>
                  </div>
                  <div>
                    <Label>Geçersiz Oy ({secimKisa(aktifTur)})</Label>
                    <NumberInput value={f.gecersiz_oy} onChange={(v) => setF({ gecersiz_oy: v })} />
                  </div>

                  <div className="space-y-2">
                    <Label>{aktifTur === "cumhurbaskanligi" ? "Aday Oyları" : "Parti Oyları"}</Label>
                    {votables.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {aktifTur === "cumhurbaskanligi"
                          ? "Henüz aday eklenmemiş. Süperadmin ile iletişime geçin."
                          : "Bu sandık ve seçim türü için tanımlı parti yok."}
                      </p>
                    ) : votables.map((p) => (
                      <div key={p.id} className="flex items-center gap-2">
                        {p.kind === "aday" ? (
                          <Avatar className="w-10 h-10 shrink-0">
                            {p.logo_url ? <AvatarImage src={p.logo_url} /> : null}
                            <AvatarFallback>{p.ad.split(" ").map((s) => s[0]).slice(0, 2).join("")}</AvatarFallback>
                          </Avatar>
                        ) : (
                          <span className="w-9 h-9 rounded flex items-center justify-center text-xs font-bold text-white overflow-hidden shrink-0" style={{ backgroundColor: p.logo_url ? "hsl(var(--muted))" : (p.renk || "#3b82f6") }}>
                            {p.logo_url ? <img src={p.logo_url} alt={p.ad} className="w-full h-full object-contain" /> : (p.kisaltma || p.ad).slice(0, 3).toUpperCase()}
                          </span>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{p.ad}</p>
                          {p.kind === "aday" && p.ittifak_ad && (
                            <p className="text-[10px] text-muted-foreground truncate">{p.ittifak_ad}</p>
                          )}
                          {p.kind === "aday" && p.destekParti && p.destekParti.length > 0 && (
                            <div className="flex items-center gap-1 mt-1 flex-wrap">
                              {p.destekParti.map((dp) => (
                                <span
                                  key={dp.id}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border"
                                  style={{ borderColor: dp.renk ?? "hsl(var(--border))", color: dp.renk ?? undefined }}
                                  title={dp.ad}
                                >
                                  {dp.logo_url ? (
                                    <img src={dp.logo_url} alt="" className="w-3 h-3 object-contain" />
                                  ) : (
                                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dp.renk ?? "#3b82f6" }} />
                                  )}
                                  {dp.kisaltma || dp.ad}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <NumberInput className="w-24" value={f.oylar[p.id] ?? 0} onChange={(v) => setF({ oylar: { ...f.oylar, [p.id]: v } })} />
                      </div>
                    ))}
                  </div>

                  <div className={`p-3 rounded-lg text-sm ${(hata || tsHata) ? "bg-destructive/10 text-destructive" : "bg-muted"}`}>
                    <div className="flex justify-between"><span>{aktifTur === "cumhurbaskanligi" ? "Aday Oyları:" : "Parti Oyları:"}</span><span className="font-medium">{tOy}</span></div>
                    <div className="flex justify-between"><span>+ Geçersiz Oy:</span><span className="font-medium">{f.gecersiz_oy}</span></div>
                    <div className="flex justify-between border-t pt-1 mt-1"><span>Toplam:</span><span className="font-medium">{tOy + f.gecersiz_oy}</span></div>
                    <div className="flex justify-between"><span>Kullanılan Oy:</span><span className="font-medium">{f.kullanilan_oy}</span></div>
                    <div className="flex justify-between font-semibold mt-1"><span>Fark:</span><span>{fark}</span></div>
                    {hata && <p className="mt-2">⚠ Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz!</p>}
                    {tsHata && <p className="mt-2">⚠ Kullanılan oy toplam seçmeni ({effectiveTS}) geçemez!</p>}
                  </div>

                  {f.readonly && (
                    <div className="p-3 rounded-lg bg-warning/10 text-warning text-sm flex items-center gap-2">
                      <Lock className="w-4 h-4" /> Bu seçim için veriler başka bir kullanıcı tarafından girilmiş; salt okunur.
                    </div>
                  )}

                  <div className="flex gap-2">
                    {aktifTurler.length > 1 && (
                      <Button variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>
                        <ArrowLeft className="w-4 h-4 mr-1" /> Önceki
                      </Button>
                    )}
                    <Button onClick={submit} disabled={busy || hata || tsHata || f.readonly} className="flex-1">
                      <Save className="w-4 h-4 mr-2" /> Kaydet {step < aktifTurler.length - 1 && "& Sonraki"}
                      {step < aktifTurler.length - 1 && <ArrowRight className="w-4 h-4 ml-1" />}
                    </Button>
                  </div>
                </fieldset>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
};

export default MusahitPanel;
