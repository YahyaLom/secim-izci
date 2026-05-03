import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NumberInput } from "@/components/NumberInput";
import { toast } from "sonner";
import { ChevronRight, Plus, Trash2, ArrowLeft, School, MapPin, Vote, Lock, Save, Users2 } from "lucide-react";

interface Il { id: string; ad: string; plaka: number | null; milletvekili_sayisi?: number | null; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Okul { id: string; ad: string; ilce_id: string; }
interface Sandik { id: string; okul_id: string; sandik_no: string; toplam_secmen: number; toplam_secmen_locked: boolean; }
interface MeclisKap { id: string; il_id: string | null; ilce_id: string | null; toplam_uye: number; kontenjan_override: number | null; }

type View = "il" | "ilce" | "okul" | "sandik";

const Cografya = () => {
  const [view, setView] = useState<View>("il");
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [okullar, setOkullar] = useState<Okul[]>([]);
  const [sandiklar, setSandiklar] = useState<Sandik[]>([]);
  const [meclisKap, setMeclisKap] = useState<MeclisKap[]>([]);
  const [selIl, setSelIl] = useState<Il | null>(null);
  const [selIlce, setSelIlce] = useState<Ilce | null>(null);
  const [selOkul, setSelOkul] = useState<Okul | null>(null);
  const [filter, setFilter] = useState("");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ad: "", sandik_no: "", toplam_secmen: 0, toplam_secmen_locked: false });

  const loadIller = async () => {
    const { data } = await supabase.from("iller").select("*").order("plaka");
    setIller(data ?? []);
    const { data: kap } = await supabase.from("meclis_kapasite" as any).select("*");
    setMeclisKap((kap ?? []) as any);
  };
  const loadIlceler = async (ilId: string) => {
    const { data } = await supabase.from("ilceler").select("*").eq("il_id", ilId).order("ad");
    setIlceler(data ?? []);
    const { data: kap } = await supabase.from("meclis_kapasite" as any).select("*");
    setMeclisKap((kap ?? []) as any);
  };
  const loadOkullar = async (ilceId: string) => {
    const { data } = await supabase.from("okullar").select("*").eq("ilce_id", ilceId).order("ad");
    setOkullar(data ?? []);
  };
  const loadSandiklar = async (okulId: string) => {
    const { data } = await supabase.from("sandiklar").select("*").eq("okul_id", okulId).order("sandik_no");
    setSandiklar(data ?? []);
  };

  useEffect(() => { loadIller(); }, []);

  const openIl = async (il: Il) => { setSelIl(il); await loadIlceler(il.id); setView("ilce"); setFilter(""); };
  const openIlce = async (ilce: Ilce) => { setSelIlce(ilce); await loadOkullar(ilce.id); setView("okul"); setFilter(""); };
  const openOkul = async (okul: Okul) => { setSelOkul(okul); await loadSandiklar(okul.id); setView("sandik"); setFilter(""); };

  // ----- kapasite yardımcıları -----
  const ilKap = (ilId: string) => meclisKap.find((k) => k.il_id === ilId) || null;
  const ilceKap = (ilceId: string) => meclisKap.find((k) => k.ilce_id === ilceId) || null;

  const upsertKap = async (payload: { il_id?: string | null; ilce_id?: string | null; toplam_uye: number; kontenjan_override: number | null }) => {
    const existing = payload.il_id
      ? meclisKap.find((k) => k.il_id === payload.il_id)
      : meclisKap.find((k) => k.ilce_id === payload.ilce_id);
    if (existing) {
      const { error } = await supabase.from("meclis_kapasite" as any).update({ toplam_uye: payload.toplam_uye, kontenjan_override: payload.kontenjan_override }).eq("id", existing.id);
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from("meclis_kapasite" as any).insert({
        il_id: payload.il_id ?? null, ilce_id: payload.ilce_id ?? null,
        toplam_uye: payload.toplam_uye, kontenjan_override: payload.kontenjan_override,
      });
      if (error) return toast.error(error.message);
    }
    toast.success("Kapasite kaydedildi");
    const { data: kap } = await supabase.from("meclis_kapasite" as any).select("*");
    setMeclisKap((kap ?? []) as any);
  };

  const updateIlVekil = async (ilId: string, sayi: number) => {
    const { error } = await supabase.from("iller").update({ milletvekili_sayisi: sayi } as any).eq("id", ilId);
    if (error) return toast.error(error.message);
    toast.success("Milletvekili sayısı güncellendi");
    loadIller();
    if (selIl?.id === ilId) setSelIl({ ...selIl, milletvekili_sayisi: sayi });
  };

  const resetForm = () => setForm({ ad: "", sandik_no: "", toplam_secmen: 0, toplam_secmen_locked: false });

  const saveIlce = async () => {
    if (!form.ad.trim() || !selIl) return;
    const { error } = await supabase.from("ilceler").insert({ ad: form.ad, il_id: selIl.id });
    if (error) return toast.error(error.message);
    toast.success("İlçe eklendi");
    setOpen(false); resetForm();
    loadIlceler(selIl.id);
  };
  const saveOkul = async () => {
    if (!form.ad.trim() || !selIlce) return;
    const { error } = await supabase.from("okullar").insert({ ad: form.ad, ilce_id: selIlce.id });
    if (error) return toast.error(error.message);
    toast.success("Okul eklendi");
    setOpen(false); resetForm();
    loadOkullar(selIlce.id);
  };
  const saveSandik = async () => {
    if (!form.sandik_no.trim() || !selOkul) return;
    const { error } = await supabase.from("sandiklar").insert({
      okul_id: selOkul.id,
      sandik_no: form.sandik_no.trim(),
      toplam_secmen: form.toplam_secmen,
      toplam_secmen_locked: form.toplam_secmen > 0, // otomatik kilit
    });
    if (error) return toast.error(error.message);
    toast.success(form.toplam_secmen > 0 ? "Sandık eklendi (seçmen kilitli)" : "Sandık eklendi");
    setOpen(false); resetForm();
    loadSandiklar(selOkul.id);
  };
  const removeIlce = async (id: string) => {
    if (!confirm("İlçe ve içindeki tüm okul/sandıklar silinecek. Emin misiniz?")) return;
    await supabase.from("ilceler").delete().eq("id", id);
    if (selIl) loadIlceler(selIl.id);
  };
  const removeOkul = async (id: string) => {
    if (!confirm("Okul ve sandıkları silinecek. Emin misiniz?")) return;
    await supabase.from("okullar").delete().eq("id", id);
    if (selIlce) loadOkullar(selIlce.id);
  };
  const removeSandik = async (id: string) => {
    if (!confirm("Sandık silinsin mi?")) return;
    await supabase.from("sandiklar").delete().eq("id", id);
    if (selOkul) loadSandiklar(selOkul.id);
  };
  const toggleLock = async (s: Sandik) => {
    const { error } = await supabase.from("sandiklar").update({ toplam_secmen_locked: !s.toplam_secmen_locked }).eq("id", s.id);
    if (error) return toast.error(error.message);
    if (selOkul) loadSandiklar(selOkul.id);
  };

  // ---------- IL ----------
  if (view === "il") {
    const filtered = iller.filter((i) => i.ad.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold">İller (81)</h2>
        <p className="text-xs text-muted-foreground">Bir ile tıklayarak detaylarına girin. İl içinde milletvekili sayısı, il belediye meclisi kapasitesi ve ilçe meclis kapasiteleri yönetilir.</p>
        <Input placeholder="İl ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((il) => (
            <button key={il.id} onClick={() => openIl(il)} className="flex items-center justify-between p-3 bg-card border rounded-lg hover:border-primary hover:shadow-soft transition-all text-left">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-md gradient-hero text-primary-foreground font-bold flex items-center justify-center text-sm">{il.plaka}</span>
                <span className="font-medium">{il.ad}</span>
                {(il as any).milletvekili_sayisi > 0 && (
                  <span className="text-[10px] text-muted-foreground">· {(il as any).milletvekili_sayisi} vekil</span>
                )}
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ---------- ILCE ----------
  if (view === "ilce") {
    const filtered = ilceler.filter((i) => i.ad.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
    const ilK = selIl ? ilKap(selIl.id) : null;
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => setView("il")}><ArrowLeft className="w-4 h-4 mr-1" /> İller</Button>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
            <Button onClick={() => { resetForm(); setOpen(true); }}><Plus className="w-4 h-4 mr-1" /> İlçe Ekle</Button>
            <DialogContent>
              <DialogHeader><DialogTitle>{selIl?.ad} — Yeni İlçe</DialogTitle></DialogHeader>
              <div><Label>İlçe Adı</Label><Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} /></div>
              <DialogFooter><Button onClick={saveIlce}>Kaydet</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <h2 className="text-xl font-semibold flex items-center gap-2"><MapPin className="w-5 h-5 text-primary" /> {selIl?.ad} İlçeleri ({ilceler.length})</h2>

        {/* Kapasite kartı (il bazında) */}
        <Card className="border-primary/30">
          <CardContent className="pt-5 pb-5 grid gap-4 sm:grid-cols-2">
            <IlVekilEditor il={selIl!} onSave={updateIlVekil} />
            <KapasiteEditor
              title="İl Belediye Meclisi"
              hint="İl belediye meclisi toplam üye sayısı (yerel meclis hesabı için)"
              kap={ilK}
              onSave={(toplam, override) => upsertKap({ il_id: selIl!.id, toplam_uye: toplam, kontenjan_override: override })}
            />
          </CardContent>
        </Card>

        <Input placeholder="İlçe ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        {filtered.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz ilçe eklenmedi.</CardContent></Card>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {filtered.map((ilce) => (
              <IlceRow
                key={ilce.id}
                ilce={ilce}
                kap={ilceKap(ilce.id)}
                onOpen={() => openIlce(ilce)}
                onRemove={() => removeIlce(ilce.id)}
                onSaveKap={(toplam, override) => upsertKap({ ilce_id: ilce.id, toplam_uye: toplam, kontenjan_override: override })}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---------- OKUL ----------
  if (view === "okul") {
    const filtered = okullar.filter((o) => o.ad.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => setView("ilce")}><ArrowLeft className="w-4 h-4 mr-1" /> {selIl?.ad} İlçeleri</Button>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
            <Button onClick={() => { resetForm(); setOpen(true); }}><Plus className="w-4 h-4 mr-1" /> Okul Ekle</Button>
            <DialogContent>
              <DialogHeader><DialogTitle>{selIlce?.ad} — Yeni Okul</DialogTitle></DialogHeader>
              <div><Label>Okul Adı</Label><Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} /></div>
              <DialogFooter><Button onClick={saveOkul}>Kaydet</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <h2 className="text-xl font-semibold flex items-center gap-2"><School className="w-5 h-5 text-primary" /> {selIl?.ad} / {selIlce?.ad} Okulları</h2>
        <Input placeholder="Okul ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        {filtered.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz okul eklenmedi.</CardContent></Card>
        ) : (
          <div className="grid gap-2">
            {filtered.map((o) => (
              <div key={o.id} className="flex items-center p-2 sm:p-3 bg-card border rounded-lg gap-1">
                <button className="flex-1 text-left font-medium min-w-0 truncate text-sm sm:text-base py-1" onClick={() => openOkul(o)}>{o.ad}</button>
                <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => removeOkul(o.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => openOkul(o)}><ChevronRight className="w-4 h-4" /></Button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---------- SANDIK ----------
  const filtered = sandiklar.filter((s) => s.sandik_no.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Button variant="ghost" size="sm" onClick={() => setView("okul")}><ArrowLeft className="w-4 h-4 mr-1" /> Okullar</Button>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
          <Button onClick={() => { resetForm(); setOpen(true); }}><Plus className="w-4 h-4 mr-1" /> Sandık Ekle</Button>
          <DialogContent>
            <DialogHeader><DialogTitle>{selOkul?.ad} — Yeni Sandık</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Sandık No</Label><Input value={form.sandik_no} onChange={(e) => setForm({ ...form, sandik_no: e.target.value })} placeholder="Örn. 1001" /></div>
              <div>
                <Label>Toplam Seçmen Sayısı</Label>
                <NumberInput value={form.toplam_secmen} onChange={(v) => setForm({ ...form, toplam_secmen: v })} />
                <p className="text-xs text-muted-foreground mt-1">
                  Bir değer girerseniz otomatik kilitlenir ve müşahit değiştiremez. 0 bırakırsanız müşahit girer.
                </p>
              </div>
            </div>
            <DialogFooter><Button onClick={saveSandik}>Kaydet</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <h2 className="text-xl font-semibold flex items-center gap-2"><Vote className="w-5 h-5 text-primary" /> {selOkul?.ad} Sandıkları</h2>
      <Input placeholder="Sandık no ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
      {filtered.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz sandık eklenmedi.</CardContent></Card>
      ) : (
        <div className="grid gap-2">
          {filtered.map((s) => (
            <div key={s.id} className="flex items-center justify-between p-2 sm:p-3 bg-card border rounded-lg gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm sm:text-base">Sandık: <span className="font-mono">{s.sandik_no}</span></p>
                <p className="text-xs text-muted-foreground">
                  Seçmen: {s.toplam_secmen.toLocaleString("tr")}
                  {s.toplam_secmen_locked && <span className="ml-2 inline-flex items-center text-warning"><Lock className="w-3 h-3 mr-1" /> Kilitli</span>}
                </p>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => toggleLock(s)} title={s.toplam_secmen_locked ? "Kilidi aç" : "Kilitle"}>
                  <Lock className={`w-4 h-4 ${s.toplam_secmen_locked ? "text-warning" : "text-muted-foreground"}`} />
                </Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => removeSandik(s.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
export default Cografya;

/* ======================== Yardımcı Bileşenler ======================== */

const IlVekilEditor = ({ il, onSave }: { il: Il; onSave: (id: string, sayi: number) => void }) => {
  const [val, setVal] = useState<number>((il as any).milletvekili_sayisi ?? 0);
  useEffect(() => { setVal((il as any).milletvekili_sayisi ?? 0); }, [il]);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <Users2 className="w-3.5 h-3.5" /> Milletvekili Sayısı
      </div>
      <p className="text-[11px] text-muted-foreground">{il.ad} ilinin Meclis'te kaç vekil ile temsil edileceği (D'Hondt için).</p>
      <div className="flex items-center gap-2">
        <NumberInput value={val} onChange={setVal} />
        <Button size="sm" onClick={() => onSave(il.id, val)}><Save className="w-3.5 h-3.5 mr-1" /> Kaydet</Button>
      </div>
    </div>
  );
};

const KapasiteEditor = ({
  title, hint, kap, onSave,
}: {
  title: string;
  hint: string;
  kap: MeclisKap | null;
  onSave: (toplam: number, override: number | null) => void;
}) => {
  const [toplam, setToplam] = useState<number>(kap?.toplam_uye ?? 0);
  const [overrideOn, setOverrideOn] = useState<boolean>(kap?.kontenjan_override != null);
  const [override, setOverride] = useState<number>(kap?.kontenjan_override ?? 0);
  useEffect(() => {
    setToplam(kap?.toplam_uye ?? 0);
    setOverrideOn(kap?.kontenjan_override != null);
    setOverride(kap?.kontenjan_override ?? 0);
  }, [kap]);
  const otoKontenjan = Math.floor((toplam || 0) * 0.10);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <Vote className="w-3.5 h-3.5" /> {title}
      </div>
      <p className="text-[11px] text-muted-foreground">{hint}</p>
      <div className="flex items-center gap-2">
        <Label className="text-xs w-24">Toplam Üye</Label>
        <NumberInput value={toplam} onChange={setToplam} />
      </div>
      <div className="flex items-center gap-2">
        <Switch checked={overrideOn} onCheckedChange={setOverrideOn} />
        <span className="text-xs">Kontenjan override</span>
        <span className="text-[10px] text-muted-foreground ml-auto">Otomatik: {otoKontenjan}</span>
      </div>
      {overrideOn && (
        <div className="flex items-center gap-2">
          <Label className="text-xs w-24">Kontenjan</Label>
          <NumberInput value={override} onChange={setOverride} />
        </div>
      )}
      <Button size="sm" onClick={() => onSave(toplam, overrideOn ? override : null)} className="w-full">
        <Save className="w-3.5 h-3.5 mr-1" /> Kaydet
      </Button>
    </div>
  );
};

const IlceRow = ({
  ilce, kap, onOpen, onRemove, onSaveKap,
}: {
  ilce: Ilce;
  kap: MeclisKap | null;
  onOpen: () => void;
  onRemove: () => void;
  onSaveKap: (toplam: number, override: number | null) => void;
}) => {
  const [editOpen, setEditOpen] = useState(false);
  return (
    <div className="bg-card border rounded-lg">
      <div className="flex items-center gap-1 p-2 sm:p-3">
        <button className="flex-1 text-left font-medium min-w-0 truncate text-sm sm:text-base py-1" onClick={onOpen}>{ilce.ad}</button>
        <Button size="sm" variant="outline" className="h-8 px-2 text-xs shrink-0" onClick={() => setEditOpen((v) => !v)}>
          <Vote className="w-3.5 h-3.5 mr-1" />
          {kap ? `${kap.toplam_uye} üye` : "Meclis"}
        </Button>
        <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={onRemove}><Trash2 className="w-4 h-4 text-destructive" /></Button>
        <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={onOpen}><ChevronRight className="w-4 h-4" /></Button>
      </div>
      {editOpen && (
        <div className="border-t p-3 bg-muted/30">
          <KapasiteEditor
            title={`${ilce.ad} İlçe Belediye Meclisi`}
            hint="İlçe belediye meclisi toplam üye sayısı (yerel meclis hesabı için)"
            kap={kap}
            onSave={(t, o) => { onSaveKap(t, o); setEditOpen(false); }}
          />
        </div>
      )}
    </div>
  );
};
