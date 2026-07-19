ALTER TABLE public.adaylar ADD COLUMN IF NOT EXISTS il_id UUID NULL REFERENCES public.iller(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS adaylar_il_secim_idx ON public.adaylar(il_id, secim_turu);