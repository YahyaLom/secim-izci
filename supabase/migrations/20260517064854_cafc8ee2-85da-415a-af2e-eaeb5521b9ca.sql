
CREATE TABLE public.belediye_adaylari (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  parti_id UUID NOT NULL,
  secim_turu public.secim_turu NOT NULL,
  il_id UUID,
  ilce_id UUID,
  ad TEXT NOT NULL,
  foto_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT belediye_aday_tur_check CHECK (secim_turu IN ('il_belediye','ilce_belediye')),
  CONSTRAINT belediye_aday_konum_check CHECK (
    (secim_turu = 'il_belediye' AND il_id IS NOT NULL AND ilce_id IS NULL)
    OR (secim_turu = 'ilce_belediye' AND ilce_id IS NOT NULL AND il_id IS NULL)
  )
);

CREATE UNIQUE INDEX belediye_aday_il_unique ON public.belediye_adaylari (parti_id, il_id) WHERE secim_turu = 'il_belediye';
CREATE UNIQUE INDEX belediye_aday_ilce_unique ON public.belediye_adaylari (parti_id, ilce_id) WHERE secim_turu = 'ilce_belediye';

ALTER TABLE public.belediye_adaylari ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read belediye_adaylari" ON public.belediye_adaylari
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "superadmin manage belediye_adaylari" ON public.belediye_adaylari
  FOR ALL USING (public.has_role(auth.uid(), 'superadmin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'::public.app_role));

CREATE TRIGGER belediye_adaylari_updated_at
  BEFORE UPDATE ON public.belediye_adaylari
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
