
-- 1) Aynı seçim türünde bir parti tek bir ittifakta yer alabilir
ALTER TABLE public.ittifak_partileri
  DROP CONSTRAINT IF EXISTS ittifak_partileri_parti_secim_unique;
ALTER TABLE public.ittifak_partileri
  ADD CONSTRAINT ittifak_partileri_parti_secim_unique UNIQUE (parti_id, secim_turu);

-- 2) İttifak ortak oyları (sandık başına, milletvekili için)
CREATE TABLE IF NOT EXISTS public.ittifak_oylari (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sandik_id UUID NOT NULL REFERENCES public.sandiklar(id) ON DELETE CASCADE,
  ittifak_id UUID NOT NULL REFERENCES public.ittifaklar(id) ON DELETE CASCADE,
  secim_turu TEXT NOT NULL DEFAULT 'milletvekili',
  oy_sayisi INTEGER NOT NULL DEFAULT 0 CHECK (oy_sayisi >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (sandik_id, ittifak_id, secim_turu)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ittifak_oylari TO authenticated;
GRANT ALL ON public.ittifak_oylari TO service_role;

ALTER TABLE public.ittifak_oylari ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read ittifak_oylari"
  ON public.ittifak_oylari FOR SELECT TO authenticated USING (true);

CREATE POLICY "superadmin manage ittifak_oylari"
  ON public.ittifak_oylari FOR ALL
  USING (has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "musahit insert ittifak_oylari"
  ON public.ittifak_oylari FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'musahit'::app_role)
    AND EXISTS (SELECT 1 FROM public.musahit_sandik ms WHERE ms.sandik_id = ittifak_oylari.sandik_id AND ms.user_id = auth.uid())
  );

CREATE POLICY "musahit update ittifak_oylari"
  ON public.ittifak_oylari FOR UPDATE
  USING (
    has_role(auth.uid(), 'musahit'::app_role)
    AND EXISTS (SELECT 1 FROM public.musahit_sandik ms WHERE ms.sandik_id = ittifak_oylari.sandik_id AND ms.user_id = auth.uid())
  );

CREATE POLICY "yonetici insert ittifak_oylari"
  ON public.ittifak_oylari FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

CREATE POLICY "yonetici update ittifak_oylari"
  ON public.ittifak_oylari FOR UPDATE
  USING (
    has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

CREATE POLICY "yonetici delete ittifak_oylari"
  ON public.ittifak_oylari FOR DELETE
  USING (
    has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

CREATE TRIGGER update_ittifak_oylari_updated_at
  BEFORE UPDATE ON public.ittifak_oylari
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS ix_ittifak_oylari_sandik ON public.ittifak_oylari(sandik_id, secim_turu);
CREATE INDEX IF NOT EXISTS ix_ittifak_oylari_ittifak ON public.ittifak_oylari(ittifak_id, secim_turu);
