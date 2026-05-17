import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, Upload, ImageIcon, Building2 } from "lucide-react";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; logo_url: string | null; }
interface Il { id: string; ad: string; }
interface Ilce { id: string; ad: string; il_id: string; }
interface BAday {
  id: string;
  parti_id: string;
  secim_turu: "il_belediye" | "ilce_belediye";
  il_id: string | null;
  ilce_id: string | null;
  ad: string;
  foto_url: string | null;
}

const MAX_FOTO_BYTES = 1024 * 1024;

const BelediyeAdayListesi = () => {
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [adaylar, setAdaylar] = useState<BAday[]>([]);
  const [tur, setTur] = useState<"il_belediye" | "ilce_belediye">("il_belediye");
  const [filterIl, setFilterIl] = useState<string>("");

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BAday | null>(null);
  const [form, setForm] = useState({
    parti_id: "",
    il_id: "",
    ilce_id: "",
    ad: "",
    foto_url: null as string | null,
  });
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    const [{ data: p }, { data: il }, { data: ic }, { data: a }] = await Promise.all([
      supabase.from("partiler").select("id,ad,kisaltma,renk,logo_url").order("sira"),
      supabase.from("iller").select("id,ad").order("ad"),
      supabase.from("ilceler").select("id,ad,il_id").order("ad"),
      supabase.from("belediye_adaylari" as any).select("*"),
    ]);
    setPartiler((p ?? []) as any);
    setIller((il ?? []) as any);
    setIlceler((ic ?? []) as any);
    setAdaylar((a ?? []) as any);
  };
  useEffect(() => { load(); }, []);

  const partiMap = useMemo(() => new Map(partiler.map((p) => [p.id, p])), [partiler]);
  const ilMap = useMemo(() => new Map(iller.map((i) => [i.id, i])), [iller]);
  const ilceMap = useMemo(() => new Map(ilceler.map((i) => [i.id, i])), [ilceler]);

  const filtered = useMemo(() => {
    return adaylar
      .filter((a) => a.secim_turu === tur)
      .filter((a) => {
        if (!filterIl) return true;
        if (tur === "il_belediye") return a.il_id === filterIl;
        const ic = a.ilce_id ? ilceMap.get(a.ilce_id) : null;
        return ic?.il_id === filterIl;
      })
      .sort((a, b) => {
        const aLoc = tur === "il_belediye" ? ilMap.get(a.il_id!)?.ad : ilceMap.get(a.ilce_id!)?.ad;
        const bLoc = tur === "il_belediye" ? ilMap.get(b.il_id!)?.ad : ilceMap.get(b.ilce_id!)?.ad;
        return (aLoc ?? "").localeCompare(bLoc ?? "", "tr");
      });
  }, [adaylar, tur, filterIl, ilMap, ilceMap]);

  const openCreate = () => {
    setEditing(null);
    setForm({ parti_id: "", il_id: filterIl || "", ilce_id: "", ad: "", foto_url: null });
    setOpen(true);
  };

  const openEdit = (a: BAday) => {
    setEditing(a);
    const ic = a.ilce_id ? ilceMap.get(a.ilce_id) : null;
    setForm({
      parti_id: a.parti_id,
      il_id: a.il_id ?? ic?.il_id ?? "",
      ilce_id: a.ilce_id ?? "",
      ad: a.ad,
      foto_url: a.foto_url,
    });
    setOpen(true);
  };

  const handleFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Sadece görsel dosya");
    if (file.size > MAX_FOTO_BYTES) return toast.error("Foto en fazla 1 MB olmalı");
    setUploading(true);
    const ext = file.name.split(".").pop() || "png";
    const path = `belediye/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("aday-fotolari").upload(path, file, { upsert: false });
    if (upErr) { setUploading(false); return toast.error(upErr.message); }
    const { data: pub } = supabase.storage.from("aday-fotolari").getPublicUrl(path);
    setForm((f) => ({ ...f, foto_url: pub.publicUrl }));
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const save = async () => {
    if (!form.parti_id) return toast.error("Parti seçin");
    if (!form.ad.trim()) return toast.error("Aday adı zorunlu");
    if (tur === "il_belediye" && !form.il_id) return toast.error("İl seçin");
    if (tur === "ilce_belediye" && !form.ilce_id) return toast.error("İlçe seçin");

    const payload: any = {
      parti_id: form.parti_id,
      secim_turu: tur,
      il_id: tur === "il_belediye" ? form.il_id : null,
      ilce_id: tur === "ilce_belediye" ? form.ilce_id : null,
      ad: form.ad.trim(),
      foto_url: form.foto_url,
    };

    if (editing) {
      const { error } = await supabase.from("belediye_adaylari" as any).update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from("belediye_adaylari" as any).insert(payload);
      if (error) return toast.error(error.message);
    }
    toast.success(editing ? "Güncellendi" : "Eklendi");
    setOpen(false);
    load();
  };

  const remove = async (a: BAday) => {
    if (!confirm(`${a.ad} silinsin mi?`)) return;
    const { error } = await supabase.from("belediye_adaylari" as any).delete().eq("id", a.id);
    if (error) return toast.error(error.message);
    toast.success("Silindi");
    load();
  };

  const ilceForIl = useMemo(
    () => ilceler.filter((i) => i.il_id === form.il_id).sort((a, b) => a.ad.localeCompare(b.ad, "tr")),
    [ilceler, form.il_id],
  );

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Her parti için il/ilçe bazında belediye başkan adayı tanımlayın. Sonuç ekranında parti logosu yerine adayın foto ve adı gösterilir.
      </p>

      <Tabs value={tur} onValueChange={(v) => setTur(v as any)}>
        <TabsList>
          <TabsTrigger value="il_belediye">İl Belediye</TabsTrigger>
          <TabsTrigger value="ilce_belediye">İlçe Belediye</TabsTrigger>
        </TabsList>

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <Label className="text-xs">İl filtre:</Label>
          <select
            className="h-9 px-2 rounded-md border bg-background text-sm min-w-[180px]"
            value={filterIl}
            onChange={(e) => setFilterIl(e.target.value)}
          >
            <option value="">Tümü</option>
            {iller.map((i) => <option key={i.id} value={i.id}>{i.ad}</option>)}
          </select>
          <div className="ml-auto">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm" onClick={openCreate}><Plus className="w-4 h-4 mr-1" /> Aday Ekle</Button>
              </DialogTrigger>
              <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editing ? "Belediye Adayını Düzenle" : `Yeni ${tur === "il_belediye" ? "İl" : "İlçe"} Belediye Adayı`}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label>Foto (max 1 MB)</Label>
                    <div className="flex items-center gap-3 mt-1">
                      <Avatar className="w-16 h-16">
                        {form.foto_url ? <AvatarImage src={form.foto_url} /> : null}
                        <AvatarFallback><ImageIcon className="w-5 h-5" /></AvatarFallback>
                      </Avatar>
                      <div className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                          <Upload className="w-4 h-4 mr-1" /> {uploading ? "Yükleniyor..." : "Foto Seç"}
                        </Button>
                        {form.foto_url && (
                          <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, foto_url: null })}>Kaldır</Button>
                        )}
                      </div>
                      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFoto} />
                    </div>
                  </div>
                  <div>
                    <Label>Parti</Label>
                    <select
                      className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                      value={form.parti_id}
                      onChange={(e) => setForm({ ...form, parti_id: e.target.value })}
                    >
                      <option value="">— Seçin —</option>
                      {partiler.map((p) => <option key={p.id} value={p.id}>{p.ad}</option>)}
                    </select>
                  </div>
                  <div>
                    <Label>İl</Label>
                    <select
                      className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                      value={form.il_id}
                      onChange={(e) => setForm({ ...form, il_id: e.target.value, ilce_id: "" })}
                    >
                      <option value="">— Seçin —</option>
                      {iller.map((i) => <option key={i.id} value={i.id}>{i.ad}</option>)}
                    </select>
                  </div>
                  {tur === "ilce_belediye" && (
                    <div>
                      <Label>İlçe</Label>
                      <select
                        className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                        value={form.ilce_id}
                        onChange={(e) => setForm({ ...form, ilce_id: e.target.value })}
                        disabled={!form.il_id}
                      >
                        <option value="">— Seçin —</option>
                        {ilceForIl.map((i) => <option key={i.id} value={i.id}>{i.ad}</option>)}
                      </select>
                    </div>
                  )}
                  <div><Label>Aday Adı</Label><Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} /></div>
                </div>
                <DialogFooter><Button onClick={save} disabled={uploading}>Kaydet</Button></DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <TabsContent value={tur} className="mt-3">
          {filtered.length === 0 ? (
            <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz aday eklenmedi.</CardContent></Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((a) => {
                const p = partiMap.get(a.parti_id);
                const loc = tur === "il_belediye"
                  ? ilMap.get(a.il_id!)?.ad
                  : `${ilMap.get(ilceMap.get(a.ilce_id!)?.il_id ?? "")?.ad ?? "?"} › ${ilceMap.get(a.ilce_id!)?.ad ?? "?"}`;
                return (
                  <Card key={a.id}>
                    <CardHeader className="flex flex-row items-start justify-between pb-2 gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative">
                          <Avatar className="w-14 h-14">
                            {a.foto_url ? <AvatarImage src={a.foto_url} /> : null}
                            <AvatarFallback>{a.ad.split(" ").map((s) => s[0]).slice(0, 2).join("")}</AvatarFallback>
                          </Avatar>
                          {p && (
                            <div
                              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-2 border-background flex items-center justify-center overflow-hidden text-white text-[8px] font-bold"
                              style={{ backgroundColor: p.logo_url ? "white" : (p.renk ?? "#3b82f6") }}
                              title={p.ad}
                            >
                              {p.logo_url ? <img src={p.logo_url} alt="" className="w-full h-full object-contain" /> : (p.kisaltma || p.ad).slice(0, 2)}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="text-sm truncate">{a.ad}</CardTitle>
                          <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3" /> {loc}
                          </p>
                          {p && (
                            <Badge variant="secondary" className="text-[10px] mt-1 gap-1">
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.renk ?? "#888" }} />
                              {p.kisaltma || p.ad}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(a)}><Pencil className="w-3.5 h-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => remove(a)}><Trash2 className="w-3.5 h-3.5 text-destructive" /></Button>
                      </div>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default BelediyeAdayListesi;
