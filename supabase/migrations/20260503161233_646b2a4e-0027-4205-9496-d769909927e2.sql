
-- 1) Add secim_turu to ittifaklar (each ittifak belongs to one election type)
ALTER TABLE public.ittifaklar
  ADD COLUMN IF NOT EXISTS secim_turu public.secim_turu NOT NULL DEFAULT 'milletvekili'::public.secim_turu;

-- 2) Junction table: party-in-alliance per election type
CREATE TABLE IF NOT EXISTS public.ittifak_partileri (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ittifak_id uuid NOT NULL REFERENCES public.ittifaklar(id) ON DELETE CASCADE,
  parti_id uuid NOT NULL REFERENCES public.partiler(id) ON DELETE CASCADE,
  secim_turu public.secim_turu NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parti_id, secim_turu)
);

CREATE INDEX IF NOT EXISTS ittifak_partileri_ittifak_idx ON public.ittifak_partileri(ittifak_id);
CREATE INDEX IF NOT EXISTS ittifak_partileri_secim_idx ON public.ittifak_partileri(secim_turu);

ALTER TABLE public.ittifak_partileri ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth read ittifak_partileri" ON public.ittifak_partileri;
CREATE POLICY "auth read ittifak_partileri"
ON public.ittifak_partileri FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "superadmin manage ittifak_partileri" ON public.ittifak_partileri;
CREATE POLICY "superadmin manage ittifak_partileri"
ON public.ittifak_partileri FOR ALL
TO public
USING (has_role(auth.uid(), 'superadmin'::app_role))
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

-- 3) Migrate existing partiler.ittifak_id into junction.
--    We use the ittifak's own secim_turu (default 'milletvekili'). Skip on conflict.
INSERT INTO public.ittifak_partileri (ittifak_id, parti_id, secim_turu)
SELECT i.id, p.id, i.secim_turu
FROM public.partiler p
JOIN public.ittifaklar i ON i.id = p.ittifak_id
ON CONFLICT (parti_id, secim_turu) DO NOTHING;
