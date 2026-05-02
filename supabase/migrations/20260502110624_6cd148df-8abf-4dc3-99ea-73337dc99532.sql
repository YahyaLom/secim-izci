ALTER TABLE public.app_settings 
  ADD COLUMN IF NOT EXISTS yerel_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS genel_enabled boolean NOT NULL DEFAULT false;

-- Aktif mod her zaman enabled olmalı; mevcut active_mode'a göre düzelt
UPDATE public.app_settings 
  SET yerel_enabled = true 
  WHERE active_mode = 'yerel';
UPDATE public.app_settings 
  SET genel_enabled = true 
  WHERE active_mode = 'genel';