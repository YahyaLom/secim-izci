-- Table
CREATE TABLE IF NOT EXISTS public.musahit_yonetici_okul (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  okul_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, okul_id)
);

CREATE INDEX IF NOT EXISTS musahit_yonetici_okul_user_idx ON public.musahit_yonetici_okul(user_id);
CREATE INDEX IF NOT EXISTS musahit_yonetici_okul_okul_idx ON public.musahit_yonetici_okul(okul_id);

ALTER TABLE public.musahit_yonetici_okul ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "self read myo" ON public.musahit_yonetici_okul;
CREATE POLICY "self read myo" ON public.musahit_yonetici_okul
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'superadmin'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );

DROP POLICY IF EXISTS "superadmin manage myo" ON public.musahit_yonetici_okul;
CREATE POLICY "superadmin manage myo" ON public.musahit_yonetici_okul
  FOR ALL USING (public.has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'::app_role));

-- Helper function
CREATE OR REPLACE FUNCTION public.is_yonetici_for_sandik(_user_id uuid, _sandik_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.sandiklar s
    JOIN public.musahit_yonetici_okul myo ON myo.okul_id = s.okul_id
    WHERE s.id = _sandik_id AND myo.user_id = _user_id
  );
$$;

-- sandik_sonuclari policies for yonetici
DROP POLICY IF EXISTS "yonetici insert sandik_sonuclari" ON public.sandik_sonuclari;
CREATE POLICY "yonetici insert sandik_sonuclari" ON public.sandik_sonuclari
  FOR INSERT WITH CHECK (
    public.has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND public.is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

DROP POLICY IF EXISTS "yonetici update sandik_sonuclari" ON public.sandik_sonuclari;
CREATE POLICY "yonetici update sandik_sonuclari" ON public.sandik_sonuclari
  FOR UPDATE USING (
    public.has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND public.is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

DROP POLICY IF EXISTS "yonetici delete sandik_sonuclari" ON public.sandik_sonuclari;
CREATE POLICY "yonetici delete sandik_sonuclari" ON public.sandik_sonuclari
  FOR DELETE USING (
    public.has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND public.is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

-- parti_oylari policies for yonetici
DROP POLICY IF EXISTS "yonetici insert parti_oylari" ON public.parti_oylari;
CREATE POLICY "yonetici insert parti_oylari" ON public.parti_oylari
  FOR INSERT WITH CHECK (
    public.has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND public.is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

DROP POLICY IF EXISTS "yonetici update parti_oylari" ON public.parti_oylari;
CREATE POLICY "yonetici update parti_oylari" ON public.parti_oylari
  FOR UPDATE USING (
    public.has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND public.is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

DROP POLICY IF EXISTS "yonetici delete parti_oylari" ON public.parti_oylari;
CREATE POLICY "yonetici delete parti_oylari" ON public.parti_oylari
  FOR DELETE USING (
    public.has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND public.is_yonetici_for_sandik(auth.uid(), sandik_id)
  );

-- sandiklar policy: yönetici toplam_secmen güncelleyebilir
DROP POLICY IF EXISTS "yonetici update sandiklar" ON public.sandiklar;
CREATE POLICY "yonetici update sandiklar" ON public.sandiklar
  FOR UPDATE USING (
    public.has_role(auth.uid(), 'musahit_yonetici'::app_role)
    AND EXISTS (
      SELECT 1 FROM public.musahit_yonetici_okul myo
      WHERE myo.okul_id = sandiklar.okul_id AND myo.user_id = auth.uid()
    )
  );