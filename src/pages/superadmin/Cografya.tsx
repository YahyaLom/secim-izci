import { useEffect, useMemo, useState } from "react";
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
import { InfoPanel } from "@/components/InfoPanel";
import { ChevronRight, Plus, Trash2, ArrowLeft, School, MapPin, Vote, Lock, Calculator, Users2, Pencil, RotateCcw, Map as MapIcon } from "lucide-react";
import { uyeSayisiNonBuyuksehir, uyeSayisiBuyuksehirIlce, kontenjanSayisi } from "@/lib/meclis";

interface Il { id: string; ad: string; plaka: number | null; milletvekili_sayisi: number; buyuksehir: boolean; nufus: number; }
interface Ilce { id: string; ad: string; il_id: string; nufus: number; }
interface Okul { id: string; ad: string; ilce_id: string; }
interface Sandik { id: string; okul_id: string; sandik_no: string; toplam_secmen: number; toplam_secmen_locked: boolean; }
interface MeclisKap {
  id: string;
  secim_turu: "meclis" | "il_meclis";
  il_id: string | null;
  ilce_id: string | null;
  toplam_uye: number;
  kontenjan: number;
  manuel: boolean;
}
interface Bolge { id: string; il_id: string; ad: string; sira: number; vekil_sayisi: number; }
interface IlceBolge { ilce_id: string; bolge_id: string; }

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

  const [kapasite, setKapasite] = useState<MeclisKap[]>([]);
  const [editKap, setEditKap] = useState<{ ilce: Ilce; toplam: number; kontenjan: number } | null>(null);
  const [bolgeler, setBolgeler] = useState<Bolge[]>([]);
  const [ilceBolge, setIlceBolge] = useState<IlceBolge[]>([]);
  const [bolgeDialog, setBolgeDialog] = useState<Il | null>(null);

  const loadIller = async () => {
    const { data } = await supabase.from("iller").select("*").order("plaka");
    setIller((data ?? []) as any);
  };
  const loadIlceler = async (ilId: string) => {
    const { data } = await supabase.from("ilceler").select("*").eq("il_id", ilId).order("ad");
    setIlceler((data ?? []) as any);
  };
  const loadOkullar = async (ilceId: string) => {
    const { data } = await supabase.from("okullar").select("*").eq("ilce_id", ilceId).order("ad");
    setOkullar(data ?? []);
  };
  const loadSandiklar = async (okulId: string) => {
    const { data } = await supabase.from("sandiklar").select("*").eq("okul_id", okulId).order("sandik_no");
    setSandiklar(data ?? []);
  };
  const loadKapasite = async () => {
    const { data } = await supabase.from("meclis_kapasite").select("id, secim_turu, il_id, ilce_id, toplam_uye, kontenjan, manuel");
    setKapasite((data ?? []) as any);
  };
  const loadBolgeler = async () => {
    const [{ data: b }, { data: ib }] = await Promise.all([
      supabase.from("secim_bolgeleri" as any).select("*").order("sira"),
      supabase.from("ilce_bolge" as any).select("*"),
    ]);
    setBolgeler((b ?? []) as any);
    setIlceBolge((ib ?? []) as any);
  };

  useEffect(() => { loadIller(); loadKapasite(); loadBolgeler(); }, []);

  const bolgelerForIl = (ilId: string) => bolgeler.filter((b) => b.il_id === ilId).sort((a, b) => a.sira - b.sira);

  const otomatikIlceUye = (ilceNufus: number, ilBuyuksehir: boolean) =>
    ilBuyuksehir ? uyeSayisiBuyuksehirIlce(ilceNufus) : uyeSayisiNonBuyuksehir(ilceNufus);

  const kapasiteByKey = useMemo(() => {
    const m: Record<string, MeclisKap> = {};
    kapasite.forEach((k) => {
      m[`${k.secim_turu}:${k.il_id ?? ""}:${k.ilce_id ?? ""}`] = k;
    });
    return m;
  }, [kapasite]);

  const upsertKap = async (
    secim_turu: "meclis" | "il_meclis",
    il_id: string | null,
    ilce_id: string | null,
    toplam_uye: number,
    kontenjan: number,
    manuel: boolean,
  ) => {
    const existing = kapasiteByKey[`${secim_turu}:${il_id ?? ""}:${ilce_id ?? ""}`];
    if (existing) {
      await supabase.from("meclis_kapasite").update({ toplam_uye, kontenjan, manuel } as any).eq("id", existing.id);
    } else {
      await supabase.from("meclis_kapasite").insert({ secim_turu, il_id, ilce_id, toplam_uye, kontenjan, manuel } as any);
    }
  };

  const recalcAllForIl = async (il: Il) => {
    const { data: ilces } = await supabase.from("ilceler").select("id, nufus").eq("il_id", il.id);
    const list = (ilces ?? []) as { id: string; nufus: number }[];
    let toplamBSKontribusyon = 0;
    for (const ic of list) {
      const otoUye = otomatikIlceUye(ic.nufus || 0, il.buyuksehir);
      const otoKont = il.buyuksehir ? 0 : kontenjanSayisi(otoUye);
      const existing = kapasiteByKey[`meclis::${ic.id}`];
      if (!existing?.manuel) {
        await upsertKap("meclis", null, ic.id, otoUye, otoKont, false);
      }
      toplamBSKontribusyon += uyeSayisiBuyuksehirIlce(ic.nufus || 0);
    }
    const ilMeclisExisting = kapasiteByKey[`il_meclis:${il.id}:`];
    if (!ilMeclisExisting?.manuel) {
      const ilMeclisUye = il.buyuksehir ? toplamBSKontribusyon : uyeSayisiNonBuyuksehir(il.nufus || 0);
      await upsertKap("il_meclis", il.id, null, ilMeclisUye, 0, false);
    }
  };

  const recalcAll = async () => {
    toast.info("Tüm iller için hesaplanıyor...");
    for (const il of iller) await recalcAllForIl(il);
    await loadKapasite();
    toast.success("Tüm meclis üye sayıları güncellendi (manuel olanlar korundu).");
  };
  const recalcOneIl = async (il: Il) => {
    await recalcAllForIl(il);
    await loadKapasite();
    toast.success(`${il.ad} için meclis üye sayıları güncellendi.`);
  };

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
      toplam_secmen_locked: form.toplam_secmen > 0,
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
    const updateNufus = async (il: Il, val: number) => {
      setIller((prev) => prev.map((x) => x.id === il.id ? { ...x, nufus: val } : x));
      const { error } = await supabase.from("iller").update({ nufus: val } as any).eq("id", il.id);
      if (error) toast.error(error.message);
    };
    const toggleBuyuksehir = async (il: Il, val: boolean) => {
      setIller((prev) => prev.map((x) => x.id === il.id ? { ...x, buyuksehir: val } : x));
      const { error } = await supabase.from("iller").update({ buyuksehir: val } as any).eq("id", il.id);
      if (error) toast.error(error.message);
      else toast.success(`${il.ad} ${val ? "büyükşehir" : "büyükşehir değil"} olarak işaretlendi`);
    };
    const toplamMv = iller.reduce((a, i) => a + (i.milletvekili_sayisi || 0), 0);
    const buyukCount = iller.filter((i) => i.buyuksehir).length;
    const toplamNufus = iller.reduce((a, i) => a + (i.nufus || 0), 0);
    return (
      <div className="space-y-4">
        <InfoPanel title="İller sayfası — değerler ne anlama geliyor?">
          <p>Türkiye'nin 81 ili. Her satırdaki alanlar:</p>
          <ul>
            <li><strong>Plaka rozeti:</strong> İlin plaka numarası. Adına tıklayınca ilçelere geçilir.</li>
            <li><strong>BŞ anahtarı:</strong> "Büyükşehir" mi? Açıksa yerel seçimde <strong>3 başlık</strong> (Büyükşehir Belediye + İlçe Belediye + İlçe Meclisi), kapalıysa <strong>4 başlık</strong> (İl Belediye + İlçe Belediye + İlçe Meclisi + İl Genel Meclisi) girilir.</li>
            <li><strong>Nüfus:</strong> İlin toplam nüfusu. İl vekil sayısını ve yerel meclis üye sayılarını hesaplarken kullanılır.</li>
            <li><strong>Milletvekili sayısı:</strong> Genel seçimde o ilden çıkacak toplam vekil (YSK'nın belirlediği).</li>
            <li><strong>Harita simgesi:</strong> Yalnızca çok bölgeli iller (İstanbul/Ankara/İzmir/Bursa) için görünür; seçim bölgelerini düzenler.</li>
            <li><strong>Toplam MV rozeti:</strong> 81 ilin milletvekili toplamı (600 olmalı).</li>
            <li><strong>"Meclis Üye Sayılarını Hesapla":</strong> İlçe nüfuslarına göre tüm ilçe meclisleri ve il genel meclisi otomatik günceller. Elle girdiğiniz (manuel) değerler korunur.</li>
          </ul>
        </InfoPanel>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-2xl font-semibold">İller (81)</h2>
          <div className="flex gap-2 flex-wrap items-center">
            <Badge variant="secondary" className="text-xs">Toplam MV: <strong className="ml-1">{toplamMv}</strong></Badge>
            <Badge variant="outline" className="text-xs">Büyükşehir: <strong className="ml-1">{buyukCount}</strong></Badge>
            <Badge variant="outline" className="text-xs">Nüfus: <strong className="ml-1">{toplamNufus.toLocaleString("tr")}</strong></Badge>
            <Button size="sm" onClick={recalcAll}>
              <Calculator className="w-4 h-4 mr-1" /> Meclis Üye Sayılarını Hesapla
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Her ilin sağında <strong>BŞ</strong> (büyükşehir) anahtarı, nüfus ve milletvekili sayısı bulunur.
          "Meclis Üye Sayılarını Hesapla" butonu, ilçe nüfuslarına göre tüm ilçe meclislerini ve il genel meclisini günceller (manuel olanlar korunur).
        </p>
        <Input placeholder="İl ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((il) => (
            <div key={il.id} className="flex items-center gap-2 p-2 bg-card border rounded-lg hover:border-primary transition-all">
              <button onClick={() => openIl(il)} className="flex items-center gap-2 flex-1 min-w-0 text-left">
                <span className="w-9 h-9 rounded-md gradient-hero text-primary-foreground font-bold flex items-center justify-center text-xs shrink-0">{il.plaka}</span>
                <span className="font-medium truncate text-sm">
                  {il.ad}
                  {il.buyuksehir && <Badge variant="secondary" className="ml-1 text-[9px] px-1 py-0">BŞ</Badge>}
                  {bolgelerForIl(il.id).length > 1 && <Badge variant="outline" className="ml-1 text-[9px] px-1 py-0">{bolgelerForIl(il.id).length} Bölge</Badge>}
                </span>
              </button>
              <Switch checked={!!il.buyuksehir} onCheckedChange={(v) => toggleBuyuksehir(il, v)} title="Büyükşehir mi?" />
              <Input
                type="number" min={0} value={il.nufus ?? 0}
                onChange={(e) => {
                  const v = parseInt(e.target.value || "0", 10);
                  setIller((prev) => prev.map((x) => x.id === il.id ? { ...x, nufus: isNaN(v) ? 0 : v } : x));
                }}
                onBlur={(e) => {
                  const v = parseInt(e.target.value || "0", 10);
                  updateNufus(il, isNaN(v) ? 0 : v);
                }}
                className="h-8 w-24 text-center text-xs px-1" title="Nüfus" />
              <Input
                type="number" min={0} value={il.milletvekili_sayisi ?? 0}
                onChange={(e) => {
                  const v = parseInt(e.target.value || "0", 10);
                  setIller((prev) => prev.map((x) => x.id === il.id ? { ...x, milletvekili_sayisi: isNaN(v) ? 0 : v } : x));
                }}
                onBlur={(e) => {
                  const v = parseInt(e.target.value || "0", 10);
                  updateMv(il, isNaN(v) ? 0 : v);
                }}
                className="h-8 w-12 text-center text-xs px-1" title="Milletvekili sayısı" />
              {bolgelerForIl(il.id).length > 0 && (
                <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" title="Seçim bölgelerini düzenle" onClick={() => setBolgeDialog(il)}>
                  <MapIcon className="w-4 h-4 text-primary" />
                </Button>
              )}
              <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => openIl(il)}>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </Button>
            </div>
          ))}
        </div>
        <BolgeDialog
          il={bolgeDialog}
          bolgeler={bolgeDialog ? bolgelerForIl(bolgeDialog.id) : []}
          ilceBolge={ilceBolge}
          onClose={() => setBolgeDialog(null)}
          reload={loadBolgeler}
        />
      </div>
    );
  }

  // ---------- ILCE ----------
  if (view === "ilce") {
    const filtered = ilceler.filter((i) => i.ad.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
    const updateIlceNufus = async (ilce: Ilce, val: number) => {
      setIlceler((prev) => prev.map((x) => x.id === ilce.id ? { ...x, nufus: val } : x));
      const { error } = await supabase.from("ilceler").update({ nufus: val } as any).eq("id", ilce.id);
      if (error) toast.error(error.message);
    };
    const ilMeclisKap = selIl ? kapasiteByKey[`il_meclis:${selIl.id}:`] : undefined;
    return (
      <div className="space-y-4">
        <InfoPanel title="İlçeler sayfası — değerler ne anlama geliyor?">
          <ul>
            <li><strong>Nüfus:</strong> İlçenin nüfusu. Meclis üye sayısı ve kontenjan buradan hesaplanır.</li>
            <li><strong>Meclis Üye Sayısı:</strong> İlçe belediye meclisi üye sayısı. Nüfusa göre otomatik hesaplanır; el ile değiştirirseniz "manuel" olarak işaretlenir ve otomatik hesap onu bir daha ezmez.</li>
            <li><strong>Kontenjan:</strong> Yalnızca büyükşehir olmayan illerin ilçelerinde vardır; kazanan partiye ekstra verilen koltuk sayısı.</li>
            <li><strong>İl Genel Meclisi:</strong> Büyükşehir olmayan illerde, üstteki bilgi kartında görünür; ilçelerin nüfusuna göre hesaplanan il genel meclisi üye toplamıdır.</li>
            <li><strong>Okullar:</strong> İlçe adına tıklayarak okul ve sandıkları yönetebilirsiniz.</li>
          </ul>
        </InfoPanel>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => setView("il")}><ArrowLeft className="w-4 h-4 mr-1" /> İller</Button>
          <div className="flex gap-2 flex-wrap">
            {selIl && (
              <Button variant="secondary" size="sm" onClick={() => recalcOneIl(selIl)}>
                <Calculator className="w-4 h-4 mr-1" /> Üyeleri Hesapla
              </Button>
            )}
            <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
              <Button onClick={() => { resetForm(); setOpen(true); }}><Plus className="w-4 h-4 mr-1" /> İlçe Ekle</Button>
              <DialogContent>
                <DialogHeader><DialogTitle>{selIl?.ad} — Yeni İlçe</DialogTitle></DialogHeader>
                <div><Label>İlçe Adı</Label><Input value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} /></div>
                <DialogFooter><Button onClick={saveIlce}>Kaydet</Button></DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
        <h2 className="text-xl font-semibold flex items-center gap-2"><MapPin className="w-5 h-5 text-primary" /> {selIl?.ad} İlçeleri ({ilceler.length})</h2>
        {selIl && (
          <Card className="bg-muted/40">
            <CardContent className="py-3 text-xs flex items-center justify-between flex-wrap gap-2">
              <span>
                <strong>{selIl.ad}</strong> · Nüfus: {(selIl.nufus || 0).toLocaleString("tr")} ·{" "}
                {selIl.buyuksehir ? "Büyükşehir" : "Büyükşehir değil"}
              </span>
              <span>
                İl Genel Meclisi: <strong>{ilMeclisKap?.toplam_uye ?? 0}</strong> üye
                {ilMeclisKap?.manuel && <Badge variant="outline" className="ml-1 text-[9px]">manuel</Badge>}
                {selIl.buyuksehir && <span className="ml-1 text-muted-foreground">(ilçelerden toplam)</span>}
              </span>
            </CardContent>
          </Card>
        )}
        <Input placeholder="İlçe ara..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        {filtered.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-muted-foreground">Henüz ilçe eklenmedi.</CardContent></Card>
        ) : (
          <div className="grid gap-2">
            {filtered.map((ilce) => {
              const kap = kapasiteByKey[`meclis::${ilce.id}`];
              const otoUye = selIl ? otomatikIlceUye(ilce.nufus || 0, selIl.buyuksehir) : 0;
              const otoKont = selIl?.buyuksehir ? 0 : kontenjanSayisi(otoUye);
              const uye = kap?.toplam_uye ?? otoUye;
              const kont = kap?.kontenjan ?? otoKont;
              return (
                <div key={ilce.id} className="flex items-center gap-2 p-2 sm:p-3 bg-card border rounded-lg flex-wrap">
                  <button className="flex-1 text-left font-medium min-w-[140px] truncate text-sm sm:text-base py-1" onClick={() => openIlce(ilce)}>{ilce.ad}</button>
                  <div className="flex items-center gap-1 shrink-0" title="Nüfus">
                    <Users2 className="w-3.5 h-3.5 text-muted-foreground" />
                    <Input
                      type="number" min={0} value={ilce.nufus ?? 0}
                      onChange={(e) => {
                        const v = parseInt(e.target.value || "0", 10);
                        setIlceler((prev) => prev.map((x) => x.id === ilce.id ? { ...x, nufus: isNaN(v) ? 0 : v } : x));
                      }}
                      onBlur={(e) => {
                        const v = parseInt(e.target.value || "0", 10);
                        updateIlceNufus(ilce, isNaN(v) ? 0 : v);
                      }}
                      className="h-8 w-24 text-center text-xs px-1" />
                  </div>
                  <div className="flex items-center gap-1 text-xs shrink-0 px-2 py-1 rounded bg-muted">
                    <span title="Meclis üye sayısı">Üye: <strong>{uye}</strong></span>
                    {kont > 0 && <span title="Kontenjan">· Kont: <strong>{kont}</strong></span>}
                    {kap?.manuel && <Badge variant="outline" className="ml-1 text-[9px] px-1">manuel</Badge>}
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" title="Manuel düzenle"
                    onClick={() => setEditKap({ ilce, toplam: uye, kontenjan: kont })}>
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  {kap?.manuel && (
                    <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" title="Otomatiğe çevir"
                      onClick={async () => {
                        await upsertKap("meclis", null, ilce.id, otoUye, otoKont, false);
                        await loadKapasite();
                        toast.success("Otomatik hesaplamaya çevrildi.");
                      }}>
                      <RotateCcw className="w-3.5 h-3.5" />
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => removeIlce(ilce.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => openIlce(ilce)}><ChevronRight className="w-4 h-4" /></Button>
                </div>
              );
            })}
          </div>
        )}
        <Dialog open={!!editKap} onOpenChange={(o) => !o && setEditKap(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editKap?.ilce.ad} — Manuel Meclis Üye Sayısı</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Toplam Üye</Label>
                <NumberInput value={editKap?.toplam ?? 0} onChange={(v) => editKap && setEditKap({ ...editKap, toplam: v })} />
              </div>
              <div>
                <Label>Kontenjan (1. partiye verilir; büyükşehir ilçelerinde 0)</Label>
                <NumberInput value={editKap?.kontenjan ?? 0} onChange={(v) => editKap && setEditKap({ ...editKap, kontenjan: v })} />
              </div>
              <p className="text-xs text-muted-foreground">
                Kaydedince <strong>manuel</strong> olarak işaretlenir; toplu yeniden hesaplamada korunur.
              </p>
            </div>
            <DialogFooter>
              <Button onClick={async () => {
                if (!editKap) return;
                await upsertKap("meclis", null, editKap.ilce.id, editKap.toplam, editKap.kontenjan, true);
                await loadKapasite();
                setEditKap(null);
                toast.success("Manuel meclis sayısı kaydedildi.");
              }}>Kaydet</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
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

// -----------------------------------------------------------------------------
// BolgeDialog: Seçim çevresi (bölge) vekil sayısı ve ilçe atamalarını yönetir.
// -----------------------------------------------------------------------------
const BolgeDialog = ({ il, bolgeler, ilceBolge, onClose, reload }: {
  il: Il | null;
  bolgeler: Bolge[];
  ilceBolge: IlceBolge[];
  onClose: () => void;
  reload: () => void;
}) => {
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [localVekil, setLocalVekil] = useState<Record<string, number>>({});
  const [localAtama, setLocalAtama] = useState<Record<string, string>>({}); // ilce_id -> bolge_id

  useEffect(() => {
    if (!il) return;
    (async () => {
      const { data } = await supabase.from("ilceler").select("*").eq("il_id", il.id).order("ad");
      setIlceler((data ?? []) as any);
    })();
    setLocalVekil(Object.fromEntries(bolgeler.map((b) => [b.id, b.vekil_sayisi])));
    setLocalAtama(Object.fromEntries(ilceBolge.map((r) => [r.ilce_id, r.bolge_id])));
  }, [il, bolgeler, ilceBolge]);

  const save = async () => {
    if (!il) return;
    for (const b of bolgeler) {
      await supabase.from("secim_bolgeleri" as any).update({ vekil_sayisi: localVekil[b.id] ?? 0 }).eq("id", b.id);
    }
    for (const ilce of ilceler) {
      const bid = localAtama[ilce.id];
      if (!bid) continue;
      const { data: ex } = await supabase.from("ilce_bolge" as any).select("ilce_id").eq("ilce_id", ilce.id).maybeSingle();
      if (ex) await supabase.from("ilce_bolge" as any).update({ bolge_id: bid }).eq("ilce_id", ilce.id);
      else await supabase.from("ilce_bolge" as any).insert({ ilce_id: ilce.id, bolge_id: bid });
    }
    toast.success("Bölge yapılandırması kaydedildi");
    reload();
    onClose();
  };

  return (
    <Dialog open={!!il} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{il?.ad} · Seçim Bölgeleri</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label className="text-xs">Bölge Vekil Sayıları</Label>
            <div className="grid gap-2 mt-2">
              {bolgeler.map((b) => (
                <div key={b.id} className="flex items-center gap-2">
                  <span className="text-sm flex-1">{b.sira}. Bölge — {b.ad}</span>
                  <Input
                    type="number" min={0} value={localVekil[b.id] ?? 0}
                    onChange={(e) => setLocalVekil((p) => ({ ...p, [b.id]: parseInt(e.target.value || "0", 10) }))}
                    className="h-8 w-24 text-center"
                  />
                  <span className="text-xs text-muted-foreground">vekil</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <Label className="text-xs">İlçe → Bölge Atamaları</Label>
            <div className="grid gap-1 mt-2 max-h-80 overflow-y-auto">
              {ilceler.map((ilce) => (
                <div key={ilce.id} className="flex items-center gap-2">
                  <span className="text-sm flex-1 truncate">{ilce.ad}</span>
                  <select
                    value={localAtama[ilce.id] ?? ""}
                    onChange={(e) => setLocalAtama((p) => ({ ...p, [ilce.id]: e.target.value }))}
                    className="h-8 rounded border bg-background px-2 text-xs"
                  >
                    <option value="">— Seçiniz —</option>
                    {bolgeler.map((b) => (
                      <option key={b.id} value={b.id}>{b.sira}. Bölge</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>İptal</Button>
          <Button onClick={save}>Kaydet</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
