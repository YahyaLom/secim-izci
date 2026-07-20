
-- 1. secim_bolgeleri tablosu
CREATE TABLE public.secim_bolgeleri (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  il_id UUID NOT NULL REFERENCES public.iller(id) ON DELETE CASCADE,
  ad TEXT NOT NULL,
  sira INTEGER NOT NULL,
  vekil_sayisi INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (il_id, sira)
);
GRANT SELECT ON public.secim_bolgeleri TO anon, authenticated;
GRANT ALL ON public.secim_bolgeleri TO service_role;
ALTER TABLE public.secim_bolgeleri ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Herkes okuyabilir" ON public.secim_bolgeleri FOR SELECT USING (true);
CREATE POLICY "Superadmin yazabilir" ON public.secim_bolgeleri FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'::app_role));
CREATE TRIGGER trg_secim_bolgeleri_updated BEFORE UPDATE ON public.secim_bolgeleri
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. ilce_bolge eşleme (1 ilçe → 1 bölge)
CREATE TABLE public.ilce_bolge (
  ilce_id UUID NOT NULL PRIMARY KEY REFERENCES public.ilceler(id) ON DELETE CASCADE,
  bolge_id UUID NOT NULL REFERENCES public.secim_bolgeleri(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.ilce_bolge(bolge_id);
GRANT SELECT ON public.ilce_bolge TO anon, authenticated;
GRANT ALL ON public.ilce_bolge TO service_role;
ALTER TABLE public.ilce_bolge ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Herkes okuyabilir" ON public.ilce_bolge FOR SELECT USING (true);
CREATE POLICY "Superadmin yazabilir" ON public.ilce_bolge FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'::app_role));

-- 3. adaylar.bolge_id (bağımsız mv adayı için)
ALTER TABLE public.adaylar
  ADD COLUMN bolge_id UUID NULL REFERENCES public.secim_bolgeleri(id) ON DELETE SET NULL;
CREATE INDEX ON public.adaylar(bolge_id);

-- 4. Seed bölgeler: İstanbul (3), Ankara (2), İzmir (2)
-- Not: vekil sayıları TÜİK 2023'e göre yaklaşık; superadmin sayfasından güncellenebilir.
INSERT INTO public.secim_bolgeleri (il_id, ad, sira, vekil_sayisi)
SELECT i.id, i.ad || ' 1. Bölge', 1, 0 FROM public.iller i
  WHERE LOWER(i.ad) IN ('istanbul','i̇stanbul','i̇̇stanbul') OR i.ad ILIKE 'İstanbul';
INSERT INTO public.secim_bolgeleri (il_id, ad, sira, vekil_sayisi)
SELECT i.id, i.ad || ' 2. Bölge', 2, 0 FROM public.iller i WHERE i.ad ILIKE 'İstanbul';
INSERT INTO public.secim_bolgeleri (il_id, ad, sira, vekil_sayisi)
SELECT i.id, i.ad || ' 3. Bölge', 3, 0 FROM public.iller i WHERE i.ad ILIKE 'İstanbul';

INSERT INTO public.secim_bolgeleri (il_id, ad, sira, vekil_sayisi)
SELECT i.id, i.ad || ' 1. Bölge', 1, 0 FROM public.iller i WHERE i.ad ILIKE 'Ankara';
INSERT INTO public.secim_bolgeleri (il_id, ad, sira, vekil_sayisi)
SELECT i.id, i.ad || ' 2. Bölge', 2, 0 FROM public.iller i WHERE i.ad ILIKE 'Ankara';

INSERT INTO public.secim_bolgeleri (il_id, ad, sira, vekil_sayisi)
SELECT i.id, i.ad || ' 1. Bölge', 1, 0 FROM public.iller i WHERE i.ad ILIKE 'İzmir';
INSERT INTO public.secim_bolgeleri (il_id, ad, sira, vekil_sayisi)
SELECT i.id, i.ad || ' 2. Bölge', 2, 0 FROM public.iller i WHERE i.ad ILIKE 'İzmir';
