CREATE TABLE public.marka_ayarlari (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  anahtar text NOT NULL UNIQUE,
  ad text NOT NULL,
  kisa_ad text NOT NULL,
  renk text NOT NULL DEFAULT '#3b82f6',
  logo_url text,
  kare_logo_url text,
  sira integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.marka_ayarlari TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marka_ayarlari TO authenticated;
GRANT ALL ON public.marka_ayarlari TO service_role;

ALTER TABLE public.marka_ayarlari ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Markalari herkes gorebilir" ON public.marka_ayarlari FOR SELECT USING (true);
CREATE POLICY "Sadece superadmin marka yonetir" ON public.marka_ayarlari FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'superadmin')) WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

CREATE TRIGGER update_marka_ayarlari_updated_at BEFORE UPDATE ON public.marka_ayarlari
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.marka_ayarlari (anahtar, ad, kisa_ad, renk, sira) VALUES
  ('iyi', 'İYİ Parti', 'İYİ Parti', '#4bb3e5', 1),
  ('anahtar', 'Anahtar Parti', 'Anahtar Parti', '#00a19a', 2),
  ('bbp', 'Büyük Birlik Partisi', 'BBP', '#c8102e', 3),
  ('yeni', 'Yeni Parti', 'Yeni Parti', '#1e40af', 4);

ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS aktif_marka text NOT NULL DEFAULT 'iyi';