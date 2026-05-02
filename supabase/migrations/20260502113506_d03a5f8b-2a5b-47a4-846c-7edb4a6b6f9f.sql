-- Add new role to enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'il_admin';

-- Create assignments table
CREATE TABLE IF NOT EXISTS public.il_admin_iller (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  il_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, il_id)
);

ALTER TABLE public.il_admin_iller ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read il_admin_iller"
  ON public.il_admin_iller FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "superadmin manage il_admin_iller"
  ON public.il_admin_iller FOR ALL
  USING (public.has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'::app_role));

CREATE INDEX IF NOT EXISTS idx_il_admin_iller_user ON public.il_admin_iller(user_id);
CREATE INDEX IF NOT EXISTS idx_il_admin_iller_il ON public.il_admin_iller(il_id);