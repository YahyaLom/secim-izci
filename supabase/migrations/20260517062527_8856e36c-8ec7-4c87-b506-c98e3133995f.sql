ALTER TABLE public.iller ADD COLUMN IF NOT EXISTS buyuksehir BOOLEAN NOT NULL DEFAULT false;
ALTER TYPE public.secim_turu ADD VALUE IF NOT EXISTS 'il_meclis';