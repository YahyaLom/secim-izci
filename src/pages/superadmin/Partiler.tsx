import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; logo_url: string | null; }

const Partiler = () => {
  const [list, setList] = useState<Parti[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Parti | null>(null);
  const [form, setForm] = useState({ ad: "", kisaltma: "", renk: "#3b82f6", sira: 0 });

  const load = async () => {
    const { data } = await supabase.from("partiler").select("*").order("sira");
    setList(data ?? []);
  };
  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm({ ad: "", kisaltma: "", renk: "#3b82f6", sira: list.length }); setOpen(true); };
  const openEdit = (p: Parti) => { setEditing(p); setForm({ ad: p.ad, kisaltma: p.kisaltma ?? "", renk: p.renk ?? "#3b82f6", sira: p.sira ?? 0 }); setOpen(true); };

  const save = async () => {
    if (!form.ad.trim()) { toast.error("Parti adı zorunlu"); return; }
    if (editing) {
      const { error } = await supabase.from("partiler").update(form).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Parti güncellendi");
    } else {
      const { error } = await supabase.from("partiler").insert(form);
      if (error) return toast.error(error.message);
      toast.success("Parti eklendi");
    }
    setOpen(false);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Parti silinsin mi? Tüm oy kayıtları da silinecek.")) return;
    const { error } = await supabase.from("partiler").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Silindi");
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Partiler</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}><Plus className="w-4 h-4 mr-1" /> Parti Ekle</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? "Partiyi Düzenle" : "Yeni Parti"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Parti Adı</Label><Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} /></div>
              <div><Label>Kısaltma</Label><Input value={form.kisaltma} onChange={(e) => setForm({ ...form, kisaltma: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Renk</Label><Input type="color" value={form.renk} onChange={(e) => setForm({ ...form, renk: e.target.value })} /></div>
                <div><Label>Sıra</Label><Input type="number" value={form.sira} onChange={(e) => setForm({ ...form, sira: parseInt(e.target.value) || 0 })} /></div>
              </div>
            </div>
            <DialogFooter><Button onClick={save}>Kaydet</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {list.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz parti eklenmedi.</CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((p) => (
            <Card key={p.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold" style={{ backgroundColor: p.renk ?? "#3b82f6" }}>
                    {(p.kisaltma || p.ad).slice(0, 3).toUpperCase()}
                  </div>
                  <div>
                    <CardTitle className="text-base">{p.ad}</CardTitle>
                    <p className="text-xs text-muted-foreground">{p.kisaltma || "—"}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" onClick={() => openEdit(p)}><Pencil className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(p.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
export default Partiler;
