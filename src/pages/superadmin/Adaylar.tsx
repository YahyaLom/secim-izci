import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, Upload, ImageIcon, User, Users, Building2 } from "lucide-react";
import { SECIM_TURLERI, PARTI_OYU_TURLERI, SecimTuru, secimKisa } from "@/lib/secim";
import BelediyeAdayListesi from "@/components/BelediyeAdayListesi";
import { InfoPanel } from "@/components/InfoPanel";

/** İttifak için seçilebilir türler: parti oyu olan tüm seçim türleri. */
const ITTIFAK_TURLERI = SECIM_TURLERI.filter((t) => PARTI_OYU_TURLERI.includes(t.value));

interface Ittifak { id: string; ad: string; kisaltma: string | null; renk: string | null; secim_turu: SecimTuru; }
interface IttifakParti { id: string; ittifak_id: string; parti_id: string; secim_turu: SecimTuru; }
interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; logo_url: string | null; }
interface Aday {
  id: string;
  ad: string;
  foto_url: string | null;
  ittifak_id: string | null;
  bagimsiz: boolean;
  sira: number | null;
  secim_turu: string;
  renk: string | null;
  il_id?: string | null;
}
interface AdayParti { id: string; aday_id: string; parti_id: string; }
interface Il { id: string; ad: string; }

const MAX_FOTO_BYTES = 1024 * 1024; // 1 MB

const Adaylar = () => {
  const [tab, setTab] = useState<"adaylar" | "ittifaklar" | "belediye">("adaylar");
  const [adaylar, setAdaylar] = useState<Aday[]>([]);
  const [ittifaklar, setIttifaklar] = useState<Ittifak[]>([]);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [adayPartileri, setAdayPartileri] = useState<AdayParti[]>([]);
  const [ittifakPartileri, setIttifakPartileri] = useState<IttifakParti[]>([]);
  const [iller, setIller] = useState<Il[]>([]);

  const load = async () => {
    const [{ data: a }, { data: i }, { data: p }, { data: ap }, { data: ip }, { data: il }] = await Promise.all([
      supabase.from("adaylar").select("*").order("sira"),
      supabase.from("ittifaklar").select("*").order("ad"),
      supabase.from("partiler").select("id,ad,kisaltma,renk,logo_url").order("sira"),
      supabase.from("aday_partileri").select("*"),
      supabase.from("ittifak_partileri" as any).select("*"),
      supabase.from("iller").select("id, ad").order("ad"),
    ]);
    setAdaylar((a ?? []) as any);
    setIttifaklar((i ?? []) as any);
    setPartiler((p ?? []) as any);
    setAdayPartileri((ap ?? []) as any);
    setIttifakPartileri((ip ?? []) as any);
    setIller((il ?? []) as any);
  };
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      <h2 className="text-xl sm:text-2xl font-semibold">Adaylar &amp; İttifaklar</h2>
      <p className="text-sm text-muted-foreground">
        Cumhurbaşkanlığı (Genel Seçim) modu için adayları ve ittifakları buradan yönetin. Bir aday birden fazla partiyi temsil edebilir.
      </p>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList>
          <TabsTrigger value="adaylar"><User className="w-4 h-4 mr-1" /> Adaylar</TabsTrigger>
          <TabsTrigger value="ittifaklar"><Users className="w-4 h-4 mr-1" /> İttifaklar</TabsTrigger>
          <TabsTrigger value="belediye"><Building2 className="w-4 h-4 mr-1" /> Belediye Adayları</TabsTrigger>
        </TabsList>
        <TabsContent value="adaylar" className="mt-4">
          <AdayListesi
            adaylar={adaylar}
            ittifaklar={ittifaklar}
            partiler={partiler}
            adayPartileri={adayPartileri}
            iller={iller}
            reload={load}
          />
        </TabsContent>
        <TabsContent value="ittifaklar" className="mt-4">
          <IttifakListesi ittifaklar={ittifaklar} partiler={partiler} ittifakPartileri={ittifakPartileri} reload={load} />
        </TabsContent>
        <TabsContent value="belediye" className="mt-4">
          <BelediyeAdayListesi />
        </TabsContent>
      </Tabs>
    </div>
  );
};

// =================== ADAY LİSTESİ ===================
const AdayListesi = ({ adaylar, ittifaklar, partiler, adayPartileri, iller, reload }: {
  adaylar: Aday[];
  ittifaklar: Ittifak[];
  partiler: Parti[];
  adayPartileri: AdayParti[];
  iller: Il[];
  reload: () => void;
}) => {
  const [aktifTur, setAktifTur] = useState<"cumhurbaskanligi" | "milletvekili">("cumhurbaskanligi");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Aday | null>(null);
  const [form, setForm] = useState({
    ad: "",
    foto_url: null as string | null,
    ittifak_id: null as string | null,
    bagimsiz: false,
    sira: 0,
    renk: null as string | null,
    parti_ids: new Set<string>(),
    secim_turu: "cumhurbaskanligi" as "cumhurbaskanligi" | "milletvekili",
    il_id: null as string | null,
  });
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const partiMap = useMemo(() => new Map(partiler.map((p) => [p.id, p])), [partiler]);
  const ittifakMap = useMemo(() => new Map(ittifaklar.map((i) => [i.id, i])), [ittifaklar]);
  const ilMap = useMemo(() => new Map(iller.map((i) => [i.id, i])), [iller]);

  const adayPartiIds = (aday_id: string) =>
    adayPartileri.filter((ap) => ap.aday_id === aday_id).map((ap) => ap.parti_id);

  const openCreate = () => {
    setEditing(null);
    const isMv = aktifTur === "milletvekili";
    setForm({
      ad: "", foto_url: null, ittifak_id: null,
      bagimsiz: isMv, // milletvekili modunda otomatik bağımsız
      sira: adaylar.length, renk: null, parti_ids: new Set(),
      secim_turu: aktifTur, il_id: null,
    });
    setOpen(true);
  };

  const openEdit = (a: Aday) => {
    setEditing(a);
    setForm({
      ad: a.ad,
      foto_url: a.foto_url,
      ittifak_id: a.ittifak_id,
      bagimsiz: a.bagimsiz,
      sira: a.sira ?? 0,
      renk: a.renk ?? null,
      parti_ids: new Set(adayPartiIds(a.id)),
      secim_turu: (a.secim_turu === "milletvekili" ? "milletvekili" : "cumhurbaskanligi"),
      il_id: a.il_id ?? null,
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
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("aday-fotolari").upload(path, file, { upsert: false });
    if (upErr) { setUploading(false); return toast.error(upErr.message); }
    const { data: pub } = supabase.storage.from("aday-fotolari").getPublicUrl(path);
    setForm((f) => ({ ...f, foto_url: pub.publicUrl }));
    setUploading(false);
    toast.success("Foto yüklendi");
    if (fileRef.current) fileRef.current.value = "";
  };

  const togglePartiId = (id: string) => {
    setForm((f) => {
      const s = new Set(f.parti_ids);
      s.has(id) ? s.delete(id) : s.add(id);
      return { ...f, parti_ids: s };
    });
  };

  const save = async () => {
    if (!form.ad.trim()) return toast.error("Aday adı zorunlu");
    if (form.secim_turu === "milletvekili" && !form.il_id) return toast.error("Milletvekili bağımsız adayı için il seçin");
    const payload: any = {
      ad: form.ad,
      foto_url: form.foto_url,
      ittifak_id: form.bagimsiz ? null : form.ittifak_id,
      bagimsiz: form.bagimsiz,
      sira: form.sira,
      renk: form.renk,
      secim_turu: form.secim_turu,
      il_id: form.secim_turu === "milletvekili" ? form.il_id : null,
    };
    let aday_id = editing?.id;
    if (editing) {
      const { error } = await supabase.from("adaylar").update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
    } else {
      const { data, error } = await supabase.from("adaylar").insert(payload).select("id").single();
      if (error) return toast.error(error.message);
      aday_id = data.id;
    }
    // partileri senkronize et
    if (aday_id) {
      await supabase.from("aday_partileri").delete().eq("aday_id", aday_id);
      const partiIdsArr = Array.from(form.parti_ids);
      if (!form.bagimsiz && partiIdsArr.length > 0) {
        const inserts = partiIdsArr.map((pid) => ({ aday_id: aday_id!, parti_id: pid }));
        const { error } = await supabase.from("aday_partileri").insert(inserts);
        if (error) return toast.error(error.message);
      }
    }
    toast.success(editing ? "Aday güncellendi" : "Aday eklendi");
    setOpen(false);
    reload();
  };

  const remove = async (a: Aday) => {
    if (!confirm(`${a.ad} silinsin mi? Tüm oy kayıtları da silinecek.`)) return;
    const { error } = await supabase.from("adaylar").delete().eq("id", a.id);
    if (error) return toast.error(error.message);
    toast.success("Silindi");
    reload();
  };

  return (
    <div className="space-y-3">
      <InfoPanel title="Adaylar sayfası — neler yapabilirsiniz?">
        <p>
          Bu sayfada üç ayrı yönetim sekmesi bulunur:
        </p>
        <ul>
          <li>
            <strong>Adaylar:</strong> Cumhurbaşkanlığı adayları ve milletvekili
            <strong> bağımsız</strong> adayları burada tanımlanır. Cumhurbaşkanı adayı için
            <strong> renk</strong> tanımlarsanız, sonuç ekranlarında (harita, kartlar) o adayın
            oylarında bu renk kullanılır. <strong>Foto</strong> (max 1 MB) sonuç kartlarında ve
            aday listelerinde gösterilir.
          </li>
          <li>
            <strong>İttifaklar:</strong> Milletvekili ve yerel seçimlerde partilerin oluşturduğu
            ittifaklar. Bir ittifakın toplam oyu ülke genelinde <strong>%7 barajı</strong>nı
            geçerse D'Hondt hesabına dahil olur; il/ilçe haritasında ittifak önde ise ilgili yer
            <strong> ittifak rengiyle</strong> boyanır.
          </li>
          <li>
            <strong>Belediye Başkan Adayları:</strong> İl / ilçe belediye başkan adayları partisi ve
            fotoğrafıyla tanımlanır. Sonuç detay ekranlarında partisinin logosu küçük bir rozet
            olarak aday fotoğrafının üstünde görünür.
          </li>
        </ul>
        <p>
          <strong>Bağımsız</strong> milletvekili adayları %7 barajından muaftır; sadece
          seçildikleri il için D'Hondt hesabına girer.
        </p>
      </InfoPanel>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-md border p-0.5 bg-muted/40">
          <button
            type="button"
            className={`px-3 py-1 text-xs rounded ${aktifTur === "cumhurbaskanligi" ? "bg-background shadow-sm font-medium" : "text-muted-foreground"}`}
            onClick={() => setAktifTur("cumhurbaskanligi")}
          >Cumhurbaşkanlığı</button>
          <button
            type="button"
            className={`px-3 py-1 text-xs rounded ${aktifTur === "milletvekili" ? "bg-background shadow-sm font-medium" : "text-muted-foreground"}`}
            onClick={() => setAktifTur("milletvekili")}
          >Milletvekili (Bağımsız)</button>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}><Plus className="w-4 h-4 mr-1" /> Aday Ekle</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing ? "Adayı Düzenle" : "Yeni Aday"}</DialogTitle></DialogHeader>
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
              <div><Label>Aday Adı</Label><Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} /></div>
              <div><Label>Sıra</Label><Input type="number" value={form.sira} onChange={(e) => setForm({ ...form, sira: parseInt(e.target.value) || 0 })} /></div>

              <div>
                <Label>Seçim Türü</Label>
                <select
                  className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                  value={form.secim_turu}
                  onChange={(e) => {
                    const v = e.target.value as "cumhurbaskanligi" | "milletvekili";
                    setForm({
                      ...form,
                      secim_turu: v,
                      bagimsiz: v === "milletvekili" ? true : form.bagimsiz,
                      ittifak_id: v === "milletvekili" ? null : form.ittifak_id,
                      parti_ids: v === "milletvekili" ? new Set() : form.parti_ids,
                      il_id: v === "milletvekili" ? form.il_id : null,
                    });
                  }}
                >
                  <option value="cumhurbaskanligi">Cumhurbaşkanlığı</option>
                  <option value="milletvekili">Milletvekili (Bağımsız)</option>
                </select>
              </div>

              {form.secim_turu === "milletvekili" && (
                <div>
                  <Label>İl (zorunlu)</Label>
                  <select
                    className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                    value={form.il_id ?? ""}
                    onChange={(e) => setForm({ ...form, il_id: e.target.value || null })}
                  >
                    <option value="">— İl seçin —</option>
                    {iller.map((i) => <option key={i.id} value={i.id}>{i.ad}</option>)}
                  </select>
                  <p className="text-xs text-muted-foreground mt-1">
                    Bağımsız milletvekili adayları il seçim çevresinde yarışır; %7 barajına tabi değildir.
                  </p>
                </div>
              )}

              <div>
                <Label>Aday Rengi (opsiyonel)</Label>
                <p className="text-xs text-muted-foreground mb-1">
                  Atanırsa sonuçlarda bu renk kullanılır. Boş bırakılırsa ittifak/parti rengi uygulanır.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.renk ?? "#3b82f6"}
                    onChange={(e) => setForm({ ...form, renk: e.target.value })}
                    className="w-12 h-10 rounded border bg-background cursor-pointer"
                  />
                  <Input
                    value={form.renk ?? ""}
                    placeholder="#3b82f6"
                    onChange={(e) => setForm({ ...form, renk: e.target.value || null })}
                  />
                  {form.renk && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, renk: null })}>
                      Sıfırla
                    </Button>
                  )}
                </div>
              </div>

              {form.secim_turu === "cumhurbaskanligi" && (
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/40">
                  <Label htmlFor="bagimsiz" className="cursor-pointer">Bağımsız Aday</Label>
                  <Switch id="bagimsiz" checked={form.bagimsiz} onCheckedChange={(v) => setForm({ ...form, bagimsiz: v, ittifak_id: v ? null : form.ittifak_id, parti_ids: v ? new Set() : form.parti_ids })} />
                </div>
              )}

              {form.secim_turu === "cumhurbaskanligi" && !form.bagimsiz && (
                <>
                  <div>
                    <Label>İttifak (opsiyonel)</Label>
                    <select
                      className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                      value={form.ittifak_id ?? ""}
                      onChange={(e) => setForm({ ...form, ittifak_id: e.target.value || null })}
                    >
                      <option value="">— Yok —</option>
                      {ittifaklar.map((i) => <option key={i.id} value={i.id}>{i.ad}</option>)}
                    </select>
                  </div>
                  <div>
                    <Label>Destekleyen Partiler</Label>
                    <div className="border rounded-md p-2 max-h-48 overflow-y-auto space-y-1 mt-1">
                      {partiler.length === 0 ? (
                        <p className="text-xs text-muted-foreground p-2">Henüz parti yok</p>
                      ) : partiler.map((p) => (
                        <label key={p.id} className="flex items-center gap-2 p-1 rounded hover:bg-muted cursor-pointer text-sm">
                          <Checkbox checked={form.parti_ids.has(p.id)} onCheckedChange={() => togglePartiId(p.id)} />
                          <div className="w-6 h-6 rounded flex items-center justify-center text-white text-[10px] font-bold overflow-hidden shrink-0" style={{ backgroundColor: p.logo_url ? "transparent" : (p.renk ?? "#3b82f6") }}>
                            {p.logo_url ? <img src={p.logo_url} alt="" className="w-full h-full object-contain" /> : (p.kisaltma || p.ad).slice(0, 2)}
                          </div>
                          <span>{p.ad}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
            <DialogFooter><Button onClick={save} disabled={uploading}>Kaydet</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {adaylar.filter((a) => a.secim_turu === aktifTur).length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          {aktifTur === "milletvekili" ? "Bu türde bağımsız aday eklenmedi." : "Henüz aday eklenmedi."}
        </CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {adaylar.filter((a) => (a.secim_turu === aktifTur)).map((a) => {
            const partis = adayPartiIds(a.id).map((pid) => partiMap.get(pid)).filter(Boolean) as Parti[];
            const ittifak = a.ittifak_id ? ittifakMap.get(a.ittifak_id) : null;
            const il = a.il_id ? ilMap.get(a.il_id) : null;
            return (
              <Card key={a.id}>
                <CardHeader className="flex flex-row items-start justify-between pb-2 gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="w-14 h-14">
                      {a.foto_url ? <AvatarImage src={a.foto_url} /> : null}
                      <AvatarFallback>{a.ad.split(" ").map((s) => s[0]).slice(0, 2).join("")}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <CardTitle className="text-base truncate">{a.ad}</CardTitle>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {a.bagimsiz && <Badge variant="outline" className="text-[10px]">Bağımsız</Badge>}
                        {ittifak && (
                          <Badge className="text-[10px]" style={{ backgroundColor: ittifak.renk ?? undefined }} title={ittifak.ad}>
                            {ittifak.kisaltma || ittifak.ad}
                          </Badge>
                        )}
                        {il && <Badge variant="secondary" className="text-[10px]">{il.ad}</Badge>}
                        {a.renk && (
                          <Badge variant="outline" className="text-[10px] gap-1">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: a.renk }} />
                            Özel renk
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(a)}><Pencil className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => remove(a)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  {partis.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {partis.map((p) => (
                        <Badge key={p.id} variant="secondary" className="text-[10px] gap-1">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.renk ?? "#3b82f6" }} />
                          {p.kisaltma || p.ad}
                        </Badge>
                      ))}
                    </div>
                  ) : !a.bagimsiz ? (
                    <p className="text-xs text-muted-foreground">Parti seçilmemiş</p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

// =================== İTTİFAK LİSTESİ ===================
const IttifakListesi = ({ ittifaklar, partiler, ittifakPartileri, reload }: {
  ittifaklar: Ittifak[];
  partiler: Parti[];
  ittifakPartileri: IttifakParti[];
  reload: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Ittifak | null>(null);
  const [form, setForm] = useState({
    ad: "",
    kisaltma: "",
    renk: "#3b82f6",
    secim_turu: "milletvekili" as SecimTuru,
    parti_ids: new Set<string>(),
  });

  const linksByIttifak = useMemo(() => {
    const m: Record<string, IttifakParti[]> = {};
    ittifakPartileri.forEach((l) => { (m[l.ittifak_id] ||= []).push(l); });
    return m;
  }, [ittifakPartileri]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ad: "", kisaltma: "", renk: "#3b82f6", secim_turu: "milletvekili", parti_ids: new Set() });
    setOpen(true);
  };
  const openEdit = (i: Ittifak) => {
    setEditing(i);
    const memberIds = (linksByIttifak[i.id] ?? []).map((l) => l.parti_id);
    setForm({
      ad: i.ad,
      kisaltma: i.kisaltma ?? "",
      renk: i.renk ?? "#3b82f6",
      secim_turu: (i.secim_turu ?? "milletvekili") as SecimTuru,
      parti_ids: new Set(memberIds),
    });
    setOpen(true);
  };

  const togglePartiId = (id: string) => {
    setForm((f) => {
      const s = new Set(f.parti_ids);
      s.has(id) ? s.delete(id) : s.add(id);
      return { ...f, parti_ids: s };
    });
  };

  const save = async () => {
    if (!form.ad.trim()) return toast.error("İttifak adı zorunlu");
    const payload = {
      ad: form.ad,
      kisaltma: form.kisaltma || null,
      renk: form.renk,
      secim_turu: form.secim_turu,
    };
    let ittifak_id = editing?.id;
    if (editing) {
      const { error } = await supabase.from("ittifaklar").update(payload as any).eq("id", editing.id);
      if (error) return toast.error(error.message);
    } else {
      const { data, error } = await supabase.from("ittifaklar").insert(payload as any).select("id").single();
      if (error) return toast.error(error.message);
      ittifak_id = (data as any).id;
    }
    if (ittifak_id) {
      // Bu ittifakın bu seçim türündeki üyelerini sil + yeniden ekle
      await supabase
        .from("ittifak_partileri" as any)
        .delete()
        .eq("ittifak_id", ittifak_id)
        .eq("secim_turu", form.secim_turu);
      const partiIdsArr = Array.from(form.parti_ids);
      if (partiIdsArr.length > 0) {
        // Aynı parti aynı seçim türünde başka bir ittifakta varsa onu da kaldır
        await supabase
          .from("ittifak_partileri" as any)
          .delete()
          .in("parti_id", partiIdsArr)
          .eq("secim_turu", form.secim_turu);
        const inserts = partiIdsArr.map((pid) => ({
          ittifak_id, parti_id: pid, secim_turu: form.secim_turu,
        }));
        const { error } = await supabase.from("ittifak_partileri" as any).insert(inserts as any);
        if (error) return toast.error(error.message);
      }
    }
    toast.success(editing ? "Güncellendi" : "Eklendi");
    setOpen(false);
    reload();
  };

  const remove = async (i: Ittifak) => {
    if (!confirm(`${i.ad} silinsin mi? Bu ittifaka bağlı adaylar bağımsız hale gelir.`)) return;
    const { error } = await supabase.from("ittifaklar").delete().eq("id", i.id);
    if (error) return toast.error(error.message);
    toast.success("Silindi");
    reload();
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreate}><Plus className="w-4 h-4 mr-1" /> İttifak Ekle</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing ? "İttifakı Düzenle" : "Yeni İttifak"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Ad</Label><Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} placeholder="Örn: Cumhur İttifakı" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Kısaltma</Label><Input value={form.kisaltma} onChange={(e) => setForm({ ...form, kisaltma: e.target.value })} /></div>
                <div><Label>Renk</Label><Input type="color" value={form.renk} onChange={(e) => setForm({ ...form, renk: e.target.value })} /></div>
              </div>
              <div>
                <Label>Seçim Türü</Label>
                <select
                  className="w-full h-10 px-3 rounded-md border bg-background text-sm"
                  value={form.secim_turu}
                  onChange={(e) => setForm({ ...form, secim_turu: e.target.value as SecimTuru })}
                >
                  {ITTIFAK_TURLERI.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <p className="text-xs text-muted-foreground mt-1">İttifak yalnızca seçilen seçim türü için geçerlidir. Aynı parti farklı seçim türlerinde farklı ittifaklarda olabilir.</p>
              </div>
              <div>
                <Label>İttifaktaki Partiler</Label>
                <div className="border rounded-md p-2 max-h-56 overflow-y-auto space-y-1 mt-1">
                  {partiler.length === 0 ? (
                    <p className="text-xs text-muted-foreground p-2">Henüz parti yok</p>
                  ) : partiler.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 p-1 rounded hover:bg-muted cursor-pointer text-sm">
                      <Checkbox checked={form.parti_ids.has(p.id)} onCheckedChange={() => togglePartiId(p.id)} />
                      <div className="w-6 h-6 rounded flex items-center justify-center text-white text-[10px] font-bold overflow-hidden shrink-0" style={{ backgroundColor: p.logo_url ? "transparent" : (p.renk ?? "#3b82f6") }}>
                        {p.logo_url ? <img src={p.logo_url} alt="" className="w-full h-full object-contain" /> : (p.kisaltma || p.ad).slice(0, 2)}
                      </div>
                      <span>{p.ad}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter><Button onClick={save}>Kaydet</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {ittifaklar.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz ittifak eklenmedi.</CardContent></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {ittifaklar.map((i) => {
            const members = (linksByIttifak[i.id] ?? []).map((l) => partiler.find((p) => p.id === l.parti_id)).filter(Boolean) as Parti[];
            return (
              <Card key={i.id}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg shrink-0" style={{ backgroundColor: i.renk ?? "#3b82f6" }} />
                    <div className="min-w-0">
                      <CardTitle className="text-base truncate">{i.ad}</CardTitle>
                      <p className="text-xs text-muted-foreground">{i.kisaltma || "—"} · {secimKisa((i.secim_turu ?? "milletvekili") as SecimTuru)}</p>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(i)}><Pencil className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => remove(i)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  {members.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {members.map((p) => (
                        <Badge key={p.id} variant="secondary" className="text-[10px] gap-1">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.renk ?? "#3b82f6" }} />
                          {p.kisaltma || p.ad}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Henüz parti eklenmemiş</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Adaylar;