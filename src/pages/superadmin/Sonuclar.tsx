import { useEffect, useMemo, useState } from "react";
import { Routes, Route, useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { NumberInput } from "@/components/NumberInput";
import { toast } from "sonner";
import { Pencil, ArrowLeft } from "lucide-react";

interface Parti { id: string; ad: string; kisaltma: string | null; renk: string | null; sira: number | null; logo_url?: string | null; }
interface Il { id: string; ad: string; }
interface Ilce { id: string; ad: string; il_id: string; }
interface Okul { id: string; ad: string; ilce_id: string; }
interface Sandik { id: string; okul_id: string; sandik_no: string; toplam_secmen: number; }
interface Sonuc { id: string; sandik_id: string; kullanilan_oy: number; gecersiz_oy: number; giren_user_id: string | null; }

const SandikListesi = () => {
  const navigate = useNavigate();
  const [iller, setIller] = useState<Il[]>([]);
  const [ilceler, setIlceler] = useState<Ilce[]>([]);
  const [okullar, setOkullar] = useState<Okul[]>([]);
  const [sandiklar, setSandiklar] = useState<Sandik[]>([]);
  const [sonuclar, setSonuclar] = useState<Sonuc[]>([]);
  const [profiles, setProfiles] = useState<Record<string, { username: string; full_name: string | null }>>({});
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      const [il, ilc, ok, sa, so, pr] = await Promise.all([
        supabase.from("iller").select("*").order("plaka"),
        supabase.from("ilceler").select("*"),
        supabase.from("okullar").select("*"),
        supabase.from("sandiklar").select("*"),
        supabase.from("sandik_sonuclari").select("*"),
        supabase.from("profiles").select("user_id, username, full_name"),
      ]);
      setIller((il.data ?? []) as any); setIlceler((ilc.data ?? []) as any); setOkullar((ok.data ?? []) as any);
      setSandiklar((sa.data ?? []) as any); setSonuclar((so.data ?? []) as any);
      const map: Record<string, any> = {};
      (pr.data ?? []).forEach((p: any) => { map[p.user_id] = { username: p.username, full_name: p.full_name }; });
      setProfiles(map);
    })();
  }, []);

  const okulMap = useMemo(() => Object.fromEntries(okullar.map((o) => [o.id, o])), [okullar]);
  const ilceMap = useMemo(() => Object.fromEntries(ilceler.map((i) => [i.id, i])), [ilceler]);
  const ilMap = useMemo(() => Object.fromEntries(iller.map((i) => [i.id, i])), [iller]);
  const sonucBySandik = useMemo(() => Object.fromEntries(sonuclar.map((s) => [s.sandik_id, s])), [sonuclar]);

  const filtered = useMemo(() => {
    const q = search.toLocaleLowerCase("tr");
    const list = sandiklar.filter((s) => {
      const o = okulMap[s.okul_id];
      const i = o ? ilceMap[o.ilce_id] : undefined;
      const il = i ? ilMap[i.il_id] : undefined;
      const text = `${s.sandik_no} ${o?.ad ?? ""} ${i?.ad ?? ""} ${il?.ad ?? ""}`.toLocaleLowerCase("tr");
      return q ? text.includes(q) : true;
    });
    return list.slice(0, 200);
  }, [sandiklar, okulMap, ilceMap, ilMap, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-semibold">Sandık Sonuçları ({filtered.length})</h2>
        <input
          className="px-3 py-2 border rounded-lg bg-background text-sm w-full sm:w-80"
          placeholder="Sandık no, okul, ilçe veya il ara..."
          value={search} onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <p className="text-xs text-muted-foreground">Yalnızca süperadmin oy verilerini düzenleyebilir.</p>
      <div className="grid gap-2">
        {filtered.map((s) => {
          const o = okulMap[s.okul_id]; const i = o ? ilceMap[o.ilce_id] : undefined; const il = i ? ilMap[i.il_id] : undefined;
          const son = sonucBySandik[s.id];
          const giren = son?.giren_user_id ? profiles[son.giren_user_id] : null;
          return (
            <Card key={s.id}>
              <CardContent className="py-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-sm truncate">{il?.ad} / {i?.ad} / {o?.ad}</p>
                  <p className="text-xs text-muted-foreground break-words">
                    Sandık #{s.sandik_no} · Seçmen: {s.toplam_secmen}
                    {son ? <> · Kullanılan: {son.kullanilan_oy} · Geçersiz: {son.gecersiz_oy}{giren && <> · Giren: {giren.full_name || giren.username}</>}</> : <> · <span className="text-warning">Veri girilmedi</span></>}
                  </p>
                </div>
                <Button size="sm" variant="outline" className="shrink-0" onClick={() => navigate(`/superadmin/sonuclar/${s.id}`)}>
                  <Pencil className="w-3 h-3 sm:mr-1" /><span className="hidden sm:inline">Düzenle</span>
                </Button>
              </CardContent>
            </Card>
          );
        })}
        {filtered.length === 0 && <p className="text-sm text-muted-foreground">Sandık bulunamadı.</p>}
      </div>
    </div>
  );
};

const SandikDuzenle = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sandik, setSandik] = useState<Sandik | null>(null);
  const [partiler, setPartiler] = useState<Parti[]>([]);
  const [sonucId, setSonucId] = useState<string | null>(null);
  const [form, setForm] = useState({ kullanilan_oy: 0, gecersiz_oy: 0, oylar: {} as Record<string, number> });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const [{ data: s }, { data: pa }] = await Promise.all([
        supabase.from("sandiklar").select("*").eq("id", id).maybeSingle(),
        supabase.from("partiler").select("*").order("sira"),
      ]);
      setSandik((s as any) ?? null);
      setPartiler((pa ?? []) as any);
      const oylarMap: Record<string, number> = {};
      (pa ?? []).forEach((p: any) => { oylarMap[p.id] = 0; });
      const { data: son } = await supabase.from("sandik_sonuclari").select("*").eq("sandik_id", id).maybeSingle();
      if (son) {
        setSonucId(son.id);
        const { data: ov } = await supabase.from("parti_oylari").select("*").eq("sandik_id", id);
        (ov ?? []).forEach((x: any) => { oylarMap[x.parti_id] = x.oy_sayisi; });
        setForm({ kullanilan_oy: son.kullanilan_oy, gecersiz_oy: son.gecersiz_oy, oylar: oylarMap });
      } else {
        setForm({ kullanilan_oy: 0, gecersiz_oy: 0, oylar: oylarMap });
      }
    })();
  }, [id]);

  const tParti = useMemo(() => Object.values(form.oylar).reduce((a, b) => a + b, 0), [form.oylar]);
  const hata = tParti + form.gecersiz_oy > form.kullanilan_oy;
  const tsHata = !!sandik && sandik.toplam_secmen > 0 && form.kullanilan_oy > sandik.toplam_secmen;

  const save = async () => {
    if (!sandik) return;
    if (hata) return toast.error("Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz.");
    if (tsHata) return toast.error(`Kullanılan oy, toplam seçmen sayısını (${sandik.toplam_secmen}) geçemez.`);
    setBusy(true);
    let sId = sonucId;
    if (!sId) {
      const { data, error } = await supabase.from("sandik_sonuclari").insert({
        sandik_id: sandik.id, kullanilan_oy: form.kullanilan_oy, gecersiz_oy: form.gecersiz_oy,
      }).select().single();
      if (error || !data) { setBusy(false); return toast.error(error?.message || "Hata"); }
      sId = data.id; setSonucId(data.id);
    } else {
      const { error } = await supabase.from("sandik_sonuclari").update({
        kullanilan_oy: form.kullanilan_oy, gecersiz_oy: form.gecersiz_oy,
      }).eq("id", sId);
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    for (const p of partiler) {
      const v = form.oylar[p.id] ?? 0;
      const { data: existing } = await supabase.from("parti_oylari").select("id").eq("sandik_id", sandik.id).eq("parti_id", p.id).maybeSingle();
      if (existing) await supabase.from("parti_oylari").update({ oy_sayisi: v }).eq("id", existing.id);
      else await supabase.from("parti_oylari").insert({ sandik_id: sandik.id, parti_id: p.id, oy_sayisi: v });
    }
    setBusy(false);
    toast.success("Güncellendi");
    navigate("/superadmin/sonuclar");
  };

  if (!sandik) return <p className="text-muted-foreground">Yükleniyor...</p>;

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <Button variant="ghost" size="sm" onClick={() => navigate("/superadmin/sonuclar")}><ArrowLeft className="w-4 h-4 mr-1" /> Sonuçlar</Button>
      <Card>
        <CardHeader><CardTitle className="text-base">Sandık #{sandik.sandik_no}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Toplam Seçmen</Label><NumberInput value={sandik.toplam_secmen} onChange={() => {}} disabled /></div>
            <div><Label>Kullanılan Oy</Label><NumberInput value={form.kullanilan_oy} onChange={(v) => setForm({ ...form, kullanilan_oy: v })} /></div>
          </div>
          <div><Label>Geçersiz Oy</Label><NumberInput value={form.gecersiz_oy} onChange={(v) => setForm({ ...form, gecersiz_oy: v })} /></div>
          <div className="space-y-2">
            <Label>Parti Oyları</Label>
            {partiler.map((p) => (
              <div key={p.id} className="flex items-center gap-2">
                <span className="w-9 h-9 rounded flex items-center justify-center text-xs font-bold text-white overflow-hidden shrink-0" style={{ backgroundColor: p.logo_url ? "hsl(var(--muted))" : (p.renk || "#3b82f6") }}>
                  {p.logo_url ? <img src={p.logo_url} alt={p.ad} className="w-full h-full object-contain" /> : (p.kisaltma || p.ad).slice(0, 3).toUpperCase()}
                </span>
                <span className="flex-1 text-sm truncate">{p.ad}</span>
                <NumberInput className="w-28" value={form.oylar[p.id] ?? 0} onChange={(v) => setForm({ ...form, oylar: { ...form.oylar, [p.id]: v } })} />
              </div>
            ))}
          </div>
          {(hata || tsHata) && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              {hata && <p>⚠ Parti oyları + geçersiz oy, kullanılan oydan büyük olamaz!</p>}
              {tsHata && <p>⚠ Kullanılan oy toplam seçmeni geçemez!</p>}
            </div>
          )}
          <Button onClick={save} disabled={busy || hata || tsHata} className="w-full">Kaydet</Button>
        </CardContent>
      </Card>
    </div>
  );
};

const Sonuclar = () => (
  <Routes>
    <Route index element={<SandikListesi />} />
    <Route path=":id" element={<SandikDuzenle />} />
  </Routes>
);

export default Sonuclar;
