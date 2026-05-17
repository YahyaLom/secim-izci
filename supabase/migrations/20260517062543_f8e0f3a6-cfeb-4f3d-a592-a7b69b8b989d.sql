ALTER TABLE public.meclis_kapasite ADD COLUMN IF NOT EXISTS secim_turu public.secim_turu NOT NULL DEFAULT 'meclis';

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
    (NEW.id, 'il_meclis',     NULL, NULL),
    (NEW.id, 'milletvekili',  NULL, NULL)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $function$;

INSERT INTO public.parti_secim_kapsam (parti_id, secim_turu, il_id, ilce_id)
SELECT p.id, 'il_meclis'::public.secim_turu, NULL, NULL
FROM public.partiler p
WHERE NOT EXISTS (
  SELECT 1 FROM public.parti_secim_kapsam k
  WHERE k.parti_id = p.id AND k.secim_turu = 'il_meclis'
);