-- 1. Enum
DO $$ BEGIN
  CREATE TYPE public.secim_turu AS ENUM ('il_belediye', 'ilce_belediye', 'meclis');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. sandik_sonuclari: add secim_turu, drop old unique on sandik_id, add composite unique
ALTER TABLE public.sandik_sonuclari
  ADD COLUMN IF NOT EXISTS secim_turu public.secim_turu NOT NULL DEFAULT 'il_belediye';

DO $$ BEGIN
  ALTER TABLE public.sandik_sonuclari DROP CONSTRAINT IF EXISTS sandik_sonuclari_sandik_id_key;
EXCEPTION WHEN others THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.sandik_sonuclari
    ADD CONSTRAINT sandik_sonuclari_sandik_secim_unique UNIQUE (sandik_id, secim_turu);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. parti_oylari: add secim_turu, drop old unique on (sandik,parti), add composite
ALTER TABLE public.parti_oylari
  ADD COLUMN IF NOT EXISTS secim_turu public.secim_turu NOT NULL DEFAULT 'il_belediye';

DO $$ BEGIN
  ALTER TABLE public.parti_oylari DROP CONSTRAINT IF EXISTS parti_oylari_sandik_id_parti_id_key;
EXCEPTION WHEN others THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.parti_oylari
    ADD CONSTRAINT parti_oylari_sandik_parti_secim_unique UNIQUE (sandik_id, parti_id, secim_turu);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 4. parti_secim_kapsam table
CREATE TABLE IF NOT EXISTS public.parti_secim_kapsam (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  parti_id uuid NOT NULL,
  secim_turu public.secim_turu NOT NULL,
  il_id uuid NULL,
  ilce_id uuid NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS parti_secim_kapsam_parti_idx ON public.parti_secim_kapsam(parti_id);
CREATE INDEX IF NOT EXISTS parti_secim_kapsam_secim_idx ON public.parti_secim_kapsam(secim_turu);
CREATE INDEX IF NOT EXISTS parti_secim_kapsam_il_idx ON public.parti_secim_kapsam(il_id);
CREATE INDEX IF NOT EXISTS parti_secim_kapsam_ilce_idx ON public.parti_secim_kapsam(ilce_id);

ALTER TABLE public.parti_secim_kapsam ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth read parti_secim_kapsam" ON public.parti_secim_kapsam;
CREATE POLICY "auth read parti_secim_kapsam" ON public.parti_secim_kapsam
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "superadmin manage parti_secim_kapsam" ON public.parti_secim_kapsam;
CREATE POLICY "superadmin manage parti_secim_kapsam" ON public.parti_secim_kapsam
  FOR ALL USING (public.has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'::app_role));

-- 5. Backfill existing partiler: 3 türde Türkiye geneli kapsam (yoksa)
INSERT INTO public.parti_secim_kapsam (parti_id, secim_turu, il_id, ilce_id)
SELECT p.id, t.tur, NULL, NULL
FROM public.partiler p
CROSS JOIN (VALUES ('il_belediye'::public.secim_turu), ('ilce_belediye'::public.secim_turu), ('meclis'::public.secim_turu)) AS t(tur)
WHERE NOT EXISTS (
  SELECT 1 FROM public.parti_secim_kapsam k
  WHERE k.parti_id = p.id AND k.secim_turu = t.tur AND k.il_id IS NULL AND k.ilce_id IS NULL
);

-- 6. Trigger: yeni parti eklendiğinde 3 türde Türkiye geneli kapsam oluştur
CREATE OR REPLACE FUNCTION public.parti_default_kapsam()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.parti_secim_kapsam (parti_id, secim_turu, il_id, ilce_id) VALUES
    (NEW.id, 'il_belediye', NULL, NULL),
    (NEW.id, 'ilce_belediye', NULL, NULL),
    (NEW.id, 'meclis', NULL, NULL)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS partiler_default_kapsam_trg ON public.partiler;
CREATE TRIGGER partiler_default_kapsam_trg
  AFTER INSERT ON public.partiler
  FOR EACH ROW EXECUTE FUNCTION public.parti_default_kapsam();