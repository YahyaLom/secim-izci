-- app_mode enum
DO $$ BEGIN
  CREATE TYPE public.app_mode AS ENUM ('yerel', 'genel');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- app_settings
CREATE TABLE IF NOT EXISTS public.app_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  active_mode public.app_mode NOT NULL DEFAULT 'yerel',
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (id, active_mode) VALUES (true, 'yerel')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth read app_settings" ON public.app_settings;
CREATE POLICY "auth read app_settings" ON public.app_settings
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "superadmin manage app_settings" ON public.app_settings;
CREATE POLICY "superadmin manage app_settings" ON public.app_settings
  FOR ALL USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

-- ittifaklar
CREATE TABLE IF NOT EXISTS public.ittifaklar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad text NOT NULL,
  kisaltma text,
  renk text DEFAULT '#3b82f6',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ittifaklar ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth read ittifaklar" ON public.ittifaklar;
CREATE POLICY "auth read ittifaklar" ON public.ittifaklar
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "superadmin manage ittifaklar" ON public.ittifaklar;
CREATE POLICY "superadmin manage ittifaklar" ON public.ittifaklar
  FOR ALL USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

-- adaylar
CREATE TABLE IF NOT EXISTS public.adaylar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad text NOT NULL,
  foto_url text,
  ittifak_id uuid REFERENCES public.ittifaklar(id) ON DELETE SET NULL,
  bagimsiz boolean NOT NULL DEFAULT false,
  secim_turu public.secim_turu NOT NULL DEFAULT 'cumhurbaskanligi'::public.secim_turu,
  sira integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.adaylar ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth read adaylar" ON public.adaylar;
CREATE POLICY "auth read adaylar" ON public.adaylar
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "superadmin manage adaylar" ON public.adaylar;
CREATE POLICY "superadmin manage adaylar" ON public.adaylar
  FOR ALL USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

-- aday_partileri
CREATE TABLE IF NOT EXISTS public.aday_partileri (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aday_id uuid NOT NULL REFERENCES public.adaylar(id) ON DELETE CASCADE,
  parti_id uuid NOT NULL REFERENCES public.partiler(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (aday_id, parti_id)
);
ALTER TABLE public.aday_partileri ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth read aday_partileri" ON public.aday_partileri;
CREATE POLICY "auth read aday_partileri" ON public.aday_partileri
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "superadmin manage aday_partileri" ON public.aday_partileri;
CREATE POLICY "superadmin manage aday_partileri" ON public.aday_partileri
  FOR ALL USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

-- aday_oylari
CREATE TABLE IF NOT EXISTS public.aday_oylari (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sandik_id uuid NOT NULL,
  aday_id uuid NOT NULL REFERENCES public.adaylar(id) ON DELETE CASCADE,
  oy_sayisi integer NOT NULL DEFAULT 0,
  secim_turu public.secim_turu NOT NULL DEFAULT 'cumhurbaskanligi'::public.secim_turu,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_aday_oylari_sandik ON public.aday_oylari(sandik_id);
CREATE INDEX IF NOT EXISTS idx_aday_oylari_aday ON public.aday_oylari(aday_id);
ALTER TABLE public.aday_oylari ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth read aday_oylari" ON public.aday_oylari;
CREATE POLICY "auth read aday_oylari" ON public.aday_oylari
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "superadmin manage aday_oylari" ON public.aday_oylari;
CREATE POLICY "superadmin manage aday_oylari" ON public.aday_oylari
  FOR ALL USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

DROP POLICY IF EXISTS "musahit insert aday_oylari" ON public.aday_oylari;
CREATE POLICY "musahit insert aday_oylari" ON public.aday_oylari
  FOR INSERT WITH CHECK (
    public.has_role(auth.uid(), 'musahit') AND EXISTS (
      SELECT 1 FROM public.musahit_sandik ms
      WHERE ms.sandik_id = aday_oylari.sandik_id AND ms.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "musahit update aday_oylari" ON public.aday_oylari;
CREATE POLICY "musahit update aday_oylari" ON public.aday_oylari
  FOR UPDATE USING (
    public.has_role(auth.uid(), 'musahit') AND EXISTS (
      SELECT 1 FROM public.musahit_sandik ms
      WHERE ms.sandik_id = aday_oylari.sandik_id AND ms.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "yonetici insert aday_oylari" ON public.aday_oylari;
CREATE POLICY "yonetici insert aday_oylari" ON public.aday_oylari
  FOR INSERT WITH CHECK (
    public.has_role(auth.uid(), 'musahit_yonetici')
    AND public.is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

DROP POLICY IF EXISTS "yonetici update aday_oylari" ON public.aday_oylari;
CREATE POLICY "yonetici update aday_oylari" ON public.aday_oylari
  FOR UPDATE USING (
    public.has_role(auth.uid(), 'musahit_yonetici')
    AND public.is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

DROP POLICY IF EXISTS "yonetici delete aday_oylari" ON public.aday_oylari;
CREATE POLICY "yonetici delete aday_oylari" ON public.aday_oylari
  FOR DELETE USING (
    public.has_role(auth.uid(), 'musahit_yonetici')
    AND public.is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

-- Storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('aday-fotolari', 'aday-fotolari', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Aday fotolari public read" ON storage.objects;
CREATE POLICY "Aday fotolari public read"
ON storage.objects FOR SELECT
USING (bucket_id = 'aday-fotolari');

DROP POLICY IF EXISTS "Superadmin upload aday fotolari" ON storage.objects;
CREATE POLICY "Superadmin upload aday fotolari"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'aday-fotolari' AND public.has_role(auth.uid(), 'superadmin'));

DROP POLICY IF EXISTS "Superadmin update aday fotolari" ON storage.objects;
CREATE POLICY "Superadmin update aday fotolari"
ON storage.objects FOR UPDATE
USING (bucket_id = 'aday-fotolari' AND public.has_role(auth.uid(), 'superadmin'));

DROP POLICY IF EXISTS "Superadmin delete aday fotolari" ON storage.objects;
CREATE POLICY "Superadmin delete aday fotolari"
ON storage.objects FOR DELETE
USING (bucket_id = 'aday-fotolari' AND public.has_role(auth.uid(), 'superadmin'));