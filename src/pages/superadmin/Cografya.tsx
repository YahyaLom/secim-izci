import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ChevronRight, Plus, Trash2, ArrowLeft, School, MapPin } from "lucide-react";

interface Il { id: string; ad: string; plaka: number | null; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Okul { id: string; ad: string; ilce_id: string; toplam_secmen: number | null; }

type View = "il" | "ilce" | "okul";

const Cografya = () => {
  const [view, setView] = useState<View>("il");
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [okullar, setOkullar] = useState<Okul[]>([]);
  const [selIl, setSelIl] = useState<Il | null>(null);
  const [selIlce, setSelIlce] = useState<Ilce | null>(null);
  const [filter, setFilter] = useState("");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ad: "", toplam_secmen: 0, ilce_id: "" });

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

  useEffect(() => { loadIller(); }, []);

  const openIl = async (il: Il) => { setSelIl(il); await loadIlceler(il.id); setView("ilce"); setFilter(""); };
  const openIlce = async (ilce: Ilce) => { setSelIlce(ilce); await loadOkullar(ilce.id); setView("okul"); setFilter(""); };

  const saveIlce = async () => {
    if (!form.ad.trim() || !selIl) return;
    const { error } = await supabase.from("ilceler").insert({ ad: form.ad, il_id: selIl.id });
    if (error) return toast.error(error.message);
    toast.success("İlçe eklendi");
    setOpen(false); setForm({ ad: "", toplam_secmen: 0, ilce_id: "" });
    loadIlceler(selIl.id);
  };
  const saveOkul = async () => {
    if (!form.ad.trim() || !selIlce) return;
    const { error } = await supabase.from("okullar").insert({ ad: form.ad, ilce_id: selIlce.id, toplam_secmen: form.toplam_secmen });
    if (error) return toast.error(error.message);
    toast.success("Okul eklendi");
    setOpen(false); setForm({ ad: "", toplam_secmen: 0, ilce_id: "" });
    loadOkullar(selIlce.id);
  };
  const removeIlce = async (id: string) => {
    if (!confirm("İlçe ve içindeki okullar silinsin mi?")) return;
    await supabase.from("ilceler").delete().eq("id", id);
    if (selIl) loadIlceler(selIl.id);
  };
  const removeOkul = async (id: string) => {
    if (!confirm("Okul silinsin mi?")) return;
    await supabase.from("okullar").delete().eq("id", id);
    if (selIlce) loadOkullar(selIlce.id);
  };

  if (view === "il") {
    const filtered = iller.filter((i) => i.ad.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold">İller (81)</h2>
        <Input placeholder="İl ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((il) => (
            <button key={il.id} onClick={() => openIl(il)} className="flex items-center justify-between p-3 bg-card border rounded-lg hover:border-primary hover:shadow-soft transition-all text-left">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-md gradient-hero text-primary-foreground font-bold flex items-center justify-center text-sm">{il.plaka}</span>
                <span className="font-medium">{il.ad}</span>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (view === "ilce") {
    const filtered = ilceler.filter((i) => i.ad.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => setView("il")}><ArrowLeft className="w-4 h-4 mr-1" /> İller</Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <Button onClick={() => { setForm({ ad: "", toplam_secmen: 0, ilce_id: "" }); setOpen(true); }}><Plus className="w-4 h-4 mr-1" /> İlçe Ekle</Button>
            <DialogContent>
              <DialogHeader><DialogTitle>{selIl?.ad} — Yeni İlçe</DialogTitle></DialogHeader>
              <div><Label>İlçe Adı</Label><Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} /></div>
              <DialogFooter><Button onClick={saveIlce}>Kaydet</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <h2 className="text-xl font-semibold flex items-center gap-2"><MapPin className="w-5 h-5 text-primary" /> {selIl?.ad} İlçeleri</h2>
        <Input placeholder="İlçe ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        {filtered.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz ilçe eklenmedi.</CardContent></Card>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {filtered.map((ilce) => (
              <div key={ilce.id} className="flex items-center justify-between p-3 bg-card border rounded-lg">
                <button className="flex-1 text-left font-medium" onClick={() => openIlce(ilce)}>{ilce.ad}</button>
                <Button size="icon" variant="ghost" onClick={() => removeIlce(ilce.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                <Button size="icon" variant="ghost" onClick={() => openIlce(ilce)}><ChevronRight className="w-4 h-4" /></Button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // okul view
  const filtered = okullar.filter((o) => o.ad.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Button variant="ghost" size="sm" onClick={() => setView("ilce")}><ArrowLeft className="w-4 h-4 mr-1" /> {selIl?.ad} İlçeleri</Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <Button onClick={() => { setForm({ ad: "", toplam_secmen: 0, ilce_id: "" }); setOpen(true); }}><Plus className="w-4 h-4 mr-1" /> Okul Ekle</Button>
          <DialogContent>
            <DialogHeader><DialogTitle>{selIlce?.ad} — Yeni Okul</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Okul / Sandık Adı</Label><Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} /></div>
              <div><Label>Toplam Seçmen Sayısı</Label><Input type="number" value={form.toplam_secmen} onChange={(e) => setForm({ ...form, toplam_secmen: parseInt(e.target.value) || 0 })} /></div>
            </div>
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
            <div key={o.id} className="flex items-center justify-between p-3 bg-card border rounded-lg">
              <div>
                <p className="font-medium">{o.ad}</p>
                <p className="text-xs text-muted-foreground">Seçmen: {o.toplam_secmen ?? 0}</p>
              </div>
              <Button size="icon" variant="ghost" onClick={() => removeOkul(o.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
export default Cografya;
