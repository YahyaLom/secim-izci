
-- 1) Eksik trigger: oy bütünlüğü
DROP TRIGGER IF EXISTS trg_check_sandik_secmen ON public.sandik_sonuclari;
CREATE TRIGGER trg_check_sandik_secmen
  BEFORE INSERT OR UPDATE ON public.sandik_sonuclari
  FOR EACH ROW EXECUTE FUNCTION public.check_sandik_secmen();

-- 2) Bağımsız belediye başkan adayı desteği
ALTER TABLE public.belediye_adaylari
  ADD COLUMN IF NOT EXISTS bagimsiz boolean NOT NULL DEFAULT false;

ALTER TABLE public.belediye_adaylari
  ALTER COLUMN parti_id DROP NOT NULL;

ALTER TABLE public.belediye_adaylari
  DROP CONSTRAINT IF EXISTS belediye_adaylari_parti_or_bagimsiz_chk;
ALTER TABLE public.belediye_adaylari
  ADD CONSTRAINT belediye_adaylari_parti_or_bagimsiz_chk
  CHECK ((bagimsiz = true AND parti_id IS NULL) OR (bagimsiz = false AND parti_id IS NOT NULL));
