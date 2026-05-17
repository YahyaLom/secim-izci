import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NumberInput } from "@/components/NumberInput";
import { toast } from "sonner";
import { ChevronRight, Plus, Trash2, ArrowLeft, School, MapPin, Vote, Lock } from "lucide-react";

interface Il { id: string; ad: string; plaka: number | null; milletvekili_sayisi: number; buyuksehir: boolean; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Okul { id: string; ad: string; ilce_id: string; }
interface Sandik { id: string; okul_id: string; sandik_no: string; toplam_secmen: number; toplam_secmen_locked: boolean; }

type View = "il" | "ilce" | "okul" | "sandik";

const Cografya = () => {
  const [view, setView] = useState<View>("il");
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [okullar, setOkullar] = useState<Okul[]>([]);
  const [sandiklar, setSandiklar] = useState<Sandik[]>([]);
  const [selIl, setSelIl] = useState<Il | null>(null);
  const [selIlce, setSelIlce] = useState<Ilce | null>(null);
  const [selOkul, setSelOkul] = useState<Okul | null>(null);
  const [filter, setFilter] = useState("");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ad: "", sandik_no: "", toplam_secmen: 0, toplam_secmen_locked: false });

  const loadIller = async () => {
    const { data } = await supabase.from("iller").select("*").order("plaka");
    setIller(data ?? []);
  };
  const loadIlceler = async (ilId: string) => {
    const { data } = await supabase.from("ilceler").select("*").eq("il_id", ilId).order("ad");
    setIlceler(data ?? []);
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
    const updateMv = async (il: Il, val: number) => {
      setIller((prev) => prev.map((x) => x.id === il.id ? { ...x, milletvekili_sayisi: val } : x));
      const { error } = await supabase.from("iller").update({ milletvekili_sayisi: val }).eq("id", il.id);
      if (error) toast.error(error.message);
    };
    const toggleBuyuksehir = async (il: Il, val: boolean) => {
      setIller((prev) => prev.map((x) => x.id === il.id ? { ...x, buyuksehir: val } : x));
      const { error } = await supabase.from("iller").update({ buyuksehir: val } as any).eq("id", il.id);
      if (error) {
        toast.error(error.message);
      } else {
        toast.success(`${il.ad} ${val ? "büyükşehir" : "büyükşehir değil"} olarak işaretlendi`);
      }
    };
    const toplamMv = iller.reduce((a, i) => a + (i.milletvekili_sayisi || 0), 0);
    const buyukCount = iller.filter((i) => i.buyuksehir).length;
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-2xl font-semibold">İller (81)</h2>
          <div className="flex gap-2 flex-wrap">
            <Badge variant="secondary" className="text-xs">Toplam Milletvekili: <strong className="ml-1">{toplamMv}</strong></Badge>
            <Badge variant="outline" className="text-xs">Büyükşehir: <strong className="ml-1">{buyukCount}</strong></Badge>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Her ilin sağındaki kutudan milletvekili sayısını girebilirsiniz. <strong>Büyükşehir</strong> anahtarı
          il'in büyükşehir olup olmadığını belirler — büyükşehir olmayan illerde ayrıca "İl Genel Meclis Üyesi" oyu girilir.
        </p>
        <Input placeholder="İl ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((il) => (
            <div key={il.id} className="flex items-center gap-2 p-2 bg-card border rounded-lg hover:border-primary hover:shadow-soft transition-all">
              <button onClick={() => openIl(il)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
                <span className="w-10 h-10 rounded-md gradient-hero text-primary-foreground font-bold flex items-center justify-center text-sm shrink-0">{il.plaka}</span>
                <span className="font-medium truncate">
                  {il.ad}
                  {il.buyuksehir && <Badge variant="secondary" className="ml-2 text-[9px] px-1 py-0">BŞ</Badge>}
                </span>
              </button>
              <div className="flex items-center gap-1 shrink-0" title="Büyükşehir mi?">
                <span className="text-[10px] text-muted-foreground">BŞ</span>
                <Switch checked={!!il.buyuksehir} onCheckedChange={(v) => toggleBuyuksehir(il, v)} />
              </div>
              <div className="flex items-center gap-1 shrink-0" title="Milletvekili sayısı">
                <Vote className="w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  type="number"
                  min={0}
                  value={il.milletvekili_sayisi ?? 0}
                  onChange={(e) => {
                    const v = parseInt(e.target.value || "0", 10);
                    setIller((prev) => prev.map((x) => x.id === il.id ? { ...x, milletvekili_sayisi: isNaN(v) ? 0 : v } : x));
                  }}
                  onBlur={(e) => {
                    const v = parseInt(e.target.value || "0", 10);
                    updateMv(il, isNaN(v) ? 0 : v);
                  }}
                  className="h-8 w-14 text-center text-xs px-1"
                />
              </div>
              <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => openIl(il)}>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---------- ILCE ----------
  if (view === "ilce") {
    const filtered = ilceler.filter((i) => i.ad.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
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
        <Input placeholder="İlçe ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        {filtered.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz ilçe eklenmedi.</CardContent></Card>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {filtered.map((ilce) => (
              <div key={ilce.id} className="flex items-center gap-1 p-2 sm:p-3 bg-card border rounded-lg">
                <button className="flex-1 text-left font-medium min-w-0 truncate text-sm sm:text-base py-1" onClick={() => openIlce(ilce)}>{ilce.ad}</button>
                <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => removeIlce(ilce.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => openIlce(ilce)}><ChevronRight className="w-4 h-4" /></Button>
              </div>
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
