import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, Upload, ImageIcon, Globe, MapPin } from "lucide-react";
import { SECIM_TURLERI, YEREL_TURLERI, SecimTuru, secimKisa, KapsamRow } from "@/lib/secim";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Kapsam yönetiminde gözüken seçim türleri (yerel + milletvekili).
// Cumhurbaşkanlığı parti değil, aday üzerinden olduğu için listede yok.
const PARTI_TURLERI = SECIM_TURLERI.filter(
  (t) => YEREL_TURLERI.includes(t.value) || t.value === "milletvekili",
);

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; logo_url: string | null; ittifak_id: string | null; }
interface Ittifak { id: string; ad: string; kisaltma: string | null; renk: string | null; }
interface Il { id: string; ad: string; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Aday { id: string; ad: string; secim_turu: string; }
interface AdayParti { aday_id: string; parti_id: string; }

const MAX_LOGO_BYTES = 300 * 1024;

const Partiler = () => {
  const [list, setList] = useState<Parti[]>([]);
  const [kapsam, setKapsam] = useState<KapsamRow[]>([]);
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [ittifaklar, setIttifaklar] = useState<Ittifak[]>([]);
  const [adaylar, setAdaylar] = useState<Aday[]>([]);
  const [adayPartileri, setAdayPartileri] = useState<AdayParti[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Parti | null>(null);
  const [form, setForm] = useState({ ad: "", kisaltma: "", renk: "#3b82f6", sira: 0, logo_url: "" as string | null, ittifak_id: "none" as string });
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Kapsam dialog
  const [scopeParti, setScopeParti] = useState<Parti | null>(null);

  const load = async () => {
    const [{ data: pa }, { data: kp }, { data: il }, { data: ilc }, { data: it }, { data: ad }, { data: ap }] = await Promise.all([
      supabase.from("partiler").select("*").order("sira"),
      supabase.from("parti_secim_kapsam").select("*"),
      supabase.from("iller").select("*").order("plaka"),
      supabase.from("ilceler").select("*"),
      supabase.from("ittifaklar").select("*").order("ad"),
      supabase.from("adaylar").select("id, ad, secim_turu"),
      supabase.from("aday_partileri").select("aday_id, parti_id"),
    ]);
    setList(pa ?? []);
    setKapsam((kp ?? []) as any);
    setIller((il ?? []) as any);
    setIlceler((ilc ?? []) as any);
    setIttifaklar((it ?? []) as any);
    setAdaylar((ad ?? []) as any);
    setAdayPartileri((ap ?? []) as any);
  };
  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm({ ad: "", kisaltma: "", renk: "#3b82f6", sira: list.length, logo_url: null, ittifak_id: "none" }); setOpen(true); };
  const openEdit = (p: Parti) => { setEditing(p); setForm({ ad: p.ad, kisaltma: p.kisaltma ?? "", renk: p.renk ?? "#3b82f6", sira: p.sira ?? 0, logo_url: p.logo_url, ittifak_id: p.ittifak_id ?? "none" }); setOpen(true); };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Sadece görsel dosya yükleyebilirsiniz");
    if (file.size > MAX_LOGO_BYTES) return toast.error(`Logo en fazla ${MAX_LOGO_BYTES / 1024} KB olabilir.`);
    setUploading(true);
    const ext = file.name.split(".").pop() || "png";
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("parti-logolari").upload(path, file, { cacheControl: "3600", upsert: false });
    if (upErr) { setUploading(false); return toast.error(upErr.message); }
    const { data: pub } = supabase.storage.from("parti-logolari").getPublicUrl(path);
    setForm((f) => ({ ...f, logo_url: pub.publicUrl }));
    setUploading(false);
    toast.success("Logo yüklendi");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const save = async () => {
    if (!form.ad.trim()) return toast.error("Parti adı zorunlu");
    const payload: any = {
      ad: form.ad, kisaltma: form.kisaltma, renk: form.renk, sira: form.sira, logo_url: form.logo_url,
      ittifak_id: form.ittifak_id === "none" ? null : form.ittifak_id,
    };
    if (editing) {
      const { error } = await supabase.from("partiler").update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Parti güncellendi");
    } else {
      const { error } = await supabase.from("partiler").insert(payload);
      if (error) return toast.error(error.message);
      toast.success("Parti eklendi (varsayılan seçim türlerinde Türkiye geneli kapsam atandı)");
    }
    setOpen(false);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Parti silinsin mi? Tüm oy kayıtları ve kapsam ayarları da silinecek.")) return;
    await supabase.from("parti_secim_kapsam").delete().eq("parti_id", id);
    const { error } = await supabase.from("partiler").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Silindi");
    load();
  };

  // ========== Kapsam helpers ==========
  const partiKapsam = (parti_id: string) => kapsam.filter((k) => k.parti_id === parti_id);
  const kapsamOzet = (parti_id: string) => {
    const sums: string[] = [];
    for (const t of SECIM_TURLERI) {
      if (t.value === "cumhurbaskanligi") {
        // Cumhurbaşkanlığı parti-kapsam tablosunda yok; aday_partileri üzerinden bakılır.
        const desteklenenAdayIds = adayPartileri
          .filter((ap) => ap.parti_id === parti_id)
          .map((ap) => ap.aday_id);
        const adaylarDesteklenen = adaylar.filter(
          (a) => a.secim_turu === "cumhurbaskanligi" && desteklenenAdayIds.includes(a.id),
        );
        if (adaylarDesteklenen.length === 0) sums.push(`${t.kisa}: yok`);
        else sums.push(`${t.kisa}: var (${adaylarDesteklenen.map((a) => a.ad).join(", ")})`);
        continue;
      }
      const rows = kapsam.filter((k) => k.parti_id === parti_id && k.secim_turu === t.value);
      if (rows.length === 0) sums.push(`${t.kisa}: yok`);
      else if (rows.some((r) => r.il_id === null && r.ilce_id === null)) sums.push(`${t.kisa}: 🇹🇷`);
      else {
        const ilCount = new Set(rows.filter((r) => r.il_id && !r.ilce_id).map((r) => r.il_id)).size;
        const ilceCount = rows.filter((r) => r.ilce_id).length;
        sums.push(`${t.kisa}: ${ilCount} il${ilceCount ? ` + ${ilceCount} ilçe` : ""}`);
      }
    }
    return sums;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl sm:text-2xl font-semibold">Partiler</h2>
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
                <Label>İttifak (opsiyonel)</Label>
                <Select value={form.ittifak_id} onValueChange={(v) => setForm({ ...form, ittifak_id: v })}>
                  <SelectTrigger><SelectValue placeholder="İttifaksız" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">İttifaksız</SelectItem>
                    {ittifaklar.map((i) => <SelectItem key={i.id} value={i.id}>{i.ad}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground mt-1">Genel seçimde %7 ülke barajı için kullanılır. Bir ittifak üyesi parti, ittifakı barajı geçtiyse vekil hesabına dahil edilir (kendi oyu ile).</p>
              </div>
              <div>
                <Label>Parti Logosu (max 300 KB)</Label>
                <div className="flex items-center gap-3 mt-1">
                  <div className="w-14 h-14 rounded-lg border bg-muted flex items-center justify-center overflow-hidden shrink-0">
                    {form.logo_url ? <img src={form.logo_url} alt="" className="w-full h-full object-contain" /> : <ImageIcon className="w-5 h-5 text-muted-foreground" />}
                  </div>
                  <div className="flex-1 flex gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                      <Upload className="w-4 h-4 mr-1" /> {uploading ? "Yükleniyor..." : "Logo Seç"}
                    </Button>
                    {form.logo_url && <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, logo_url: null })}>Kaldır</Button>}
                  </div>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                </div>
                {!editing && <p className="text-xs text-muted-foreground mt-2">📌 Yeni parti otomatik olarak 3 seçim türünde Türkiye geneli kapsama eklenir. Sonradan kapsamı düzenleyebilirsiniz.</p>}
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
              <CardHeader className="flex flex-row items-center justify-between pb-2 gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold overflow-hidden shrink-0" style={{ backgroundColor: p.logo_url ? "transparent" : (p.renk ?? "#3b82f6") }}>
                    {p.logo_url ? <img src={p.logo_url} alt={p.ad} className="w-full h-full object-contain" /> : (p.kisaltma || p.ad).slice(0, 3).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="text-base truncate">{p.ad}</CardTitle>
                    <p className="text-xs text-muted-foreground">{p.kisaltma || "—"}</p>
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button size="icon" variant="ghost" onClick={() => setScopeParti(p)} title="Seçim Kapsamı"><MapPin className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => openEdit(p)}><Pencil className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => remove(p.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex flex-wrap gap-1">
                  {kapsamOzet(p.id).map((s, i) => <Badge key={i} variant="secondary" className="text-[10px]">{s}</Badge>)}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {scopeParti && (
        <KapsamDialog
          parti={scopeParti}
          rows={partiKapsam(scopeParti.id)}
          iller={iller}
          ilceler={ilceler}
          onClose={() => { setScopeParti(null); load(); }}
        />
      )}
    </div>
  );
};

// ============= Kapsam dialog =============
const KapsamDialog = ({ parti, rows, iller, ilceler, onClose }: {
  parti: Parti; rows: KapsamRow[]; iller: Il[]; ilceler: Ilce[]; onClose: () => void;
}) => {
  const [tab, setTab] = useState<SecimTuru>("il_belediye");
  const [busy, setBusy] = useState(false);
  // local state per tur: { allTurkey: bool, ilIds: Set, ilceIds: Set }
  type TurState = { allTurkey: boolean; ilIds: Set<string>; ilceIds: Set<string> };
  const buildInit = (): Partial<Record<SecimTuru, TurState>> => {
    const r: Partial<Record<SecimTuru, TurState>> = {
      il_belediye: { allTurkey: false, ilIds: new Set(), ilceIds: new Set() },
      ilce_belediye: { allTurkey: false, ilIds: new Set(), ilceIds: new Set() },
      meclis: { allTurkey: false, ilIds: new Set(), ilceIds: new Set() },
      milletvekili: { allTurkey: false, ilIds: new Set(), ilceIds: new Set() },
    };
    for (const row of rows) {
      const s = r[row.secim_turu];
      if (!s) continue;
      if (row.il_id === null && row.ilce_id === null) s.allTurkey = true;
      else if (row.ilce_id) s.ilceIds.add(row.ilce_id);
      else if (row.il_id) s.ilIds.add(row.il_id);
    }
    return r;
  };
  const [state, setState] = useState<Partial<Record<SecimTuru, TurState>>>(buildInit);
  const cur = state[tab];

  const setCur = (patch: Partial<TurState>) => setState((prev) => ({ ...prev, [tab]: { ...prev[tab], ...patch } }));

  const ilceByIl = useMemo(() => {
    const m: Record<string, Ilce[]> = {};
    ilceler.forEach((i) => { (m[i.il_id] = m[i.il_id] || []).push(i); });
    return m;
  }, [ilceler]);

  const save = async () => {
    setBusy(true);
    // strategy: delete all rows for parti, re-insert from state
    await supabase.from("parti_secim_kapsam").delete().eq("parti_id", parti.id);
    const inserts: any[] = [];
    for (const t of PARTI_TURLERI) {
      const s = state[t.value];
      if (!s) continue;
      if (s.allTurkey) {
        inserts.push({ parti_id: parti.id, secim_turu: t.value, il_id: null, ilce_id: null });
      } else {
        s.ilIds.forEach((il) => inserts.push({ parti_id: parti.id, secim_turu: t.value, il_id: il, ilce_id: null }));
        s.ilceIds.forEach((ilce) => {
          const il = ilceler.find((x) => x.id === ilce)?.il_id ?? null;
          inserts.push({ parti_id: parti.id, secim_turu: t.value, il_id: il, ilce_id: ilce });
        });
      }
    }
    if (inserts.length > 0) {
      const { error } = await supabase.from("parti_secim_kapsam").insert(inserts);
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    setBusy(false);
    toast.success("Kapsam güncellendi");
    onClose();
  };

  const toggleIl = (id: string) => {
    const s = new Set(cur.ilIds);
    s.has(id) ? s.delete(id) : s.add(id);
    setCur({ ilIds: s });
  };
  const toggleIlce = (id: string) => {
    const s = new Set(cur.ilceIds);
    s.has(id) ? s.delete(id) : s.add(id);
    setCur({ ilceIds: s });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-base">{parti.ad} — Seçim Kapsamı</DialogTitle>
          <p className="text-xs text-muted-foreground">Her seçim türü için ayrı belirleyin. "Tüm Türkiye" açıksa il/ilçe seçimi göz ardı edilir.</p>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => setTab(v as SecimTuru)} className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid w-full h-auto" style={{ gridTemplateColumns: `repeat(${PARTI_TURLERI.length}, minmax(0, 1fr))` }}>
            {PARTI_TURLERI.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="text-xs sm:text-sm py-2">{t.kisa}</TabsTrigger>
            ))}
          </TabsList>
          <div className="mt-3 space-y-3 overflow-y-auto pr-1 flex-1">
            <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/40">
              <div className="flex items-center gap-2"><Globe className="w-4 h-4" /><span className="text-sm font-medium">Tüm Türkiye</span></div>
              <Switch checked={cur.allTurkey} onCheckedChange={(v) => setCur({ allTurkey: v })} />
            </div>
            {!cur.allTurkey && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">İl seçerek o ildeki tüm sandıkları kapsa. İlin altındaki tek tek ilçeleri seçerek daraltabilirsin (il işaretliyse il bütünüyle seçilidir).</p>
                <div className="space-y-1">
                  {iller.map((il) => {
                    const ilSelected = cur.ilIds.has(il.id);
                    const childIlceler = ilceByIl[il.id] ?? [];
                    const ilceSelectedCount = childIlceler.filter((i) => cur.ilceIds.has(i.id)).length;
                    return (
                      <details key={il.id} className="rounded border bg-background">
                        <summary className="cursor-pointer p-2 flex items-center justify-between text-sm">
                          <label className="flex items-center gap-2 cursor-pointer" onClick={(e) => e.stopPropagation()}>
                            <Checkbox checked={ilSelected} onCheckedChange={() => toggleIl(il.id)} />
                            <span className="font-medium">{il.ad}</span>
                            {ilSelected && <Badge variant="secondary" className="text-[10px]">il bütünüyle</Badge>}
                            {!ilSelected && ilceSelectedCount > 0 && <Badge variant="outline" className="text-[10px]">{ilceSelectedCount} ilçe</Badge>}
                          </label>
                          <span className="text-xs text-muted-foreground">{childIlceler.length} ilçe</span>
                        </summary>
                        {!ilSelected && (
                          <div className="p-2 pt-0 grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-48 overflow-y-auto">
                            {childIlceler.map((i) => (
                              <label key={i.id} className="flex items-center gap-2 text-xs p-1 rounded hover:bg-muted cursor-pointer">
                                <Checkbox checked={cur.ilceIds.has(i.id)} onCheckedChange={() => toggleIlce(i.id)} />
                                <span className="truncate">{i.ad}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </details>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </Tabs>
        <DialogFooter className="flex-row gap-2 mt-3">
          <Button variant="outline" onClick={onClose} className="flex-1 sm:flex-none">İptal</Button>
          <Button onClick={save} disabled={busy} className="flex-1 sm:flex-none">Kaydet</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default Partiler;
