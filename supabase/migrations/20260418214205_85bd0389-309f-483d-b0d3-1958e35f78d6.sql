-- 1) Reset existing test data
DELETE FROM public.parti_oylari;
DELETE FROM public.sandik_sonuclari;

-- 2) New: sandiklar table (each school can have multiple ballot boxes)
CREATE TABLE public.sandiklar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  okul_id uuid NOT NULL REFERENCES public.okullar(id) ON DELETE CASCADE,
  sandik_no text NOT NULL,
  toplam_secmen integer NOT NULL DEFAULT 0,
  toplam_secmen_locked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (okul_id, sandik_no)
);
ALTER TABLE public.sandiklar ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read sandiklar" ON public.sandiklar FOR SELECT TO authenticated USING (true);
CREATE POLICY "superadmin write sandiklar" ON public.sandiklar FOR ALL USING (has_role(auth.uid(), 'superadmin'::app_role)) WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));
CREATE TRIGGER trg_sandiklar_updated BEFORE UPDATE ON public.sandiklar FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) Many-to-many: musahit_sandik (a müşahit can be assigned to multiple sandık)
CREATE TABLE public.musahit_sandik (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sandik_id uuid NOT NULL REFERENCES public.sandiklar(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sandik_id)
);
ALTER TABLE public.musahit_sandik ENABLE ROW LEVEL SECURITY;
CREATE POLICY "self read musahit_sandik" ON public.musahit_sandik FOR SELECT USING (user_id = auth.uid() OR has_role(auth.uid(),'superadmin'::app_role) OR has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "superadmin manage musahit_sandik" ON public.musahit_sandik FOR ALL USING (has_role(auth.uid(),'superadmin'::app_role)) WITH CHECK (has_role(auth.uid(),'superadmin'::app_role));

-- 4) Replace sandik_sonuclari structure: keyed by sandik_id (not okul_id)
DROP TABLE IF EXISTS public.parti_oylari CASCADE;
DROP TABLE IF EXISTS public.sandik_sonuclari CASCADE;

CREATE TABLE public.sandik_sonuclari (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sandik_id uuid NOT NULL UNIQUE REFERENCES public.sandiklar(id) ON DELETE CASCADE,
  kullanilan_oy integer NOT NULL DEFAULT 0,
  gecersiz_oy integer NOT NULL DEFAULT 0,
  giren_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sandik_sonuclari ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read sandik" ON public.sandik_sonuclari FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin manage sandik" ON public.sandik_sonuclari FOR ALL USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'superadmin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'superadmin'::app_role));
CREATE POLICY "musahit insert assigned sandik" ON public.sandik_sonuclari FOR INSERT WITH CHECK (
  has_role(auth.uid(),'musahit'::app_role)
  AND giren_user_id = auth.uid()
  AND EXISTS (SELECT 1 FROM public.musahit_sandik ms WHERE ms.sandik_id = sandik_sonuclari.sandik_id AND ms.user_id = auth.uid())
);
CREATE POLICY "musahit update own sandik" ON public.sandik_sonuclari FOR UPDATE USING (
  has_role(auth.uid(),'musahit'::app_role)
  AND giren_user_id = auth.uid()
  AND EXISTS (SELECT 1 FROM public.musahit_sandik ms WHERE ms.sandik_id = sandik_sonuclari.sandik_id AND ms.user_id = auth.uid())
);
CREATE TRIGGER trg_sandik_sonuc_updated BEFORE UPDATE ON public.sandik_sonuclari FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.parti_oylari (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sandik_id uuid NOT NULL REFERENCES public.sandiklar(id) ON DELETE CASCADE,
  parti_id uuid NOT NULL REFERENCES public.partiler(id) ON DELETE CASCADE,
  oy_sayisi integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sandik_id, parti_id)
);
ALTER TABLE public.parti_oylari ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth read parti_oylari" ON public.parti_oylari FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin manage parti_oylari" ON public.parti_oylari FOR ALL USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'superadmin'::app_role)) WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'superadmin'::app_role));
CREATE POLICY "musahit insert parti_oylari" ON public.parti_oylari FOR INSERT WITH CHECK (
  has_role(auth.uid(),'musahit'::app_role)
  AND EXISTS (SELECT 1 FROM public.musahit_sandik ms WHERE ms.sandik_id = parti_oylari.sandik_id AND ms.user_id = auth.uid())
);
CREATE POLICY "musahit update parti_oylari" ON public.parti_oylari FOR UPDATE USING (
  has_role(auth.uid(),'musahit'::app_role)
  AND EXISTS (SELECT 1 FROM public.musahit_sandik ms WHERE ms.sandik_id = parti_oylari.sandik_id AND ms.user_id = auth.uid())
);

-- 5) Drop legacy assigned_school_id from profiles (replaced by musahit_sandik)
ALTER TABLE public.profiles DROP COLUMN IF EXISTS assigned_school_id;

-- 6) Validation trigger: kullanilan_oy <= sandik.toplam_secmen
CREATE OR REPLACE FUNCTION public.check_sandik_secmen()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE ts integer;
BEGIN
  SELECT toplam_secmen INTO ts FROM public.sandiklar WHERE id = NEW.sandik_id;
  IF ts IS NOT NULL AND ts > 0 AND NEW.kullanilan_oy > ts THEN
    RAISE EXCEPTION 'Kullanılan oy (%), toplam seçmenden (%) büyük olamaz', NEW.kullanilan_oy, ts;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_check_sandik_secmen
BEFORE INSERT OR UPDATE ON public.sandik_sonuclari
FOR EACH ROW EXECUTE FUNCTION public.check_sandik_secmen();