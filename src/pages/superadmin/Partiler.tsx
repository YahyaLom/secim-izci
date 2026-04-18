import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, Upload, ImageIcon } from "lucide-react";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; logo_url: string | null; }

const MAX_LOGO_BYTES = 300 * 1024; // 300 KB

const Partiler = () => {
  const [list, setList] = useState<Parti[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Parti | null>(null);
  const [form, setForm] = useState({ ad: "", kisaltma: "", renk: "#3b82f6", sira: 0, logo_url: "" as string | null });
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    const { data } = await supabase.from("partiler").select("*").order("sira");
    setList(data ?? []);
  };
  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm({ ad: "", kisaltma: "", renk: "#3b82f6", sira: list.length, logo_url: null }); setOpen(true); };
  const openEdit = (p: Parti) => { setEditing(p); setForm({ ad: p.ad, kisaltma: p.kisaltma ?? "", renk: p.renk ?? "#3b82f6", sira: p.sira ?? 0, logo_url: p.logo_url }); setOpen(true); };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Sadece görsel dosya yükleyebilirsiniz"); return; }
    if (file.size > MAX_LOGO_BYTES) { toast.error(`Logo en fazla ${MAX_LOGO_BYTES / 1024} KB olabilir. Lütfen sıkıştırılmış logo yükleyin.`); return; }

    setUploading(true);
    const ext = file.name.split(".").pop() || "png";
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("parti-logolari").upload(path, file, { cacheControl: "3600", upsert: false });
    if (upErr) { setUploading(false); toast.error(upErr.message); return; }
    const { data: pub } = supabase.storage.from("parti-logolari").getPublicUrl(path);
    setForm((f) => ({ ...f, logo_url: pub.publicUrl }));
    setUploading(false);
    toast.success("Logo yüklendi");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const save = async () => {
    if (!form.ad.trim()) { toast.error("Parti adı zorunlu"); return; }
    const payload = { ad: form.ad, kisaltma: form.kisaltma, renk: form.renk, sira: form.sira, logo_url: form.logo_url };
    if (editing) {
      const { error } = await supabase.from("partiler").update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Parti güncellendi");
    } else {
      const { error } = await supabase.from("partiler").insert(payload);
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

              <div>
                <Label>Parti Logosu (opsiyonel, max 300 KB)</Label>
                <div className="flex items-center gap-3 mt-1">
                  <div className="w-14 h-14 rounded-lg border bg-muted flex items-center justify-center overflow-hidden shrink-0">
                    {form.logo_url ? (
                      <img src={form.logo_url} alt="Logo önizleme" className="w-full h-full object-contain" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 flex gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                      <Upload className="w-4 h-4 mr-1" /> {uploading ? "Yükleniyor..." : "Logo Seç"}
                    </Button>
                    {form.logo_url && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, logo_url: null })}>
                        Kaldır
                      </Button>
                    )}
                  </div>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                </div>
                <p className="text-xs text-muted-foreground mt-1">Önerilen: kare PNG/JPG, ~128x128 px, sıkıştırılmış.</p>
              </div>
            </div>
            <DialogFooter><Button onClick={save} disabled={uploading}>Kaydet</Button></DialogFooter>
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
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold overflow-hidden" style={{ backgroundColor: p.logo_url ? "transparent" : (p.renk ?? "#3b82f6") }}>
                    {p.logo_url ? (
                      <img src={p.logo_url} alt={p.ad} className="w-full h-full object-contain" />
                    ) : (
                      (p.kisaltma || p.ad).slice(0, 3).toUpperCase()
                    )}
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
