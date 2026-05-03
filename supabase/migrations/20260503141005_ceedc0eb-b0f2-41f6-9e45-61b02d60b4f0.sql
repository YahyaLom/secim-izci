-- partiler.ittifak_id
ALTER TABLE public.partiler
  ADD COLUMN IF NOT EXISTS ittifak_id uuid REFERENCES public.ittifaklar(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_partiler_ittifak ON public.partiler(ittifak_id);

-- iller.milletvekili_sayisi
ALTER TABLE public.iller
  ADD COLUMN IF NOT EXISTS milletvekili_sayisi integer NOT NULL DEFAULT 0;

-- meclis_kapasite
CREATE TABLE IF NOT EXISTS public.meclis_kapasite (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  il_id uuid REFERENCES public.iller(id) ON DELETE CASCADE,
  ilce_id uuid REFERENCES public.ilceler(id) ON DELETE CASCADE,
  toplam_uye integer NOT NULL DEFAULT 0,
  kontenjan_override integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT meclis_kapasite_xor CHECK (
    (il_id IS NOT NULL AND ilce_id IS NULL) OR
    (il_id IS NULL AND ilce_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_meclis_kapasite_il
  ON public.meclis_kapasite(il_id) WHERE il_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_meclis_kapasite_ilce
  ON public.meclis_kapasite(ilce_id) WHERE ilce_id IS NOT NULL;

ALTER TABLE public.meclis_kapasite ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read meclis_kapasite"
  ON public.meclis_kapasite FOR SELECT TO authenticated USING (true);

CREATE POLICY "superadmin manage meclis_kapasite"
  ON public.meclis_kapasite FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'::public.app_role));

CREATE TRIGGER trg_meclis_kapasite_updated_at
  BEFORE UPDATE ON public.meclis_kapasite
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- parti_default_kapsam trigger'ını güncelle
CREATE OR REPLACE FUNCTION public.parti_default_kapsam()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.parti_secim_kapsam (parti_id, secim_turu, il_id, ilce_id) VALUES
    (NEW.id, 'il_belediye',   NULL, NULL),
    (NEW.id, 'ilce_belediye', NULL, NULL),
    (NEW.id, 'meclis',        NULL, NULL),
    (NEW.id, 'milletvekili',  NULL, NULL)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $function$;

-- Mevcut tüm partiler için milletvekili kapsamını ekle
INSERT INTO public.parti_secim_kapsam (parti_id, secim_turu, il_id, ilce_id)
SELECT id, 'milletvekili'::public.secim_turu, NULL, NULL FROM public.partiler
ON CONFLICT DO NOTHING;