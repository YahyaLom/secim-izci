-- parti_oylari: replace admin manage with superadmin-only manage
DROP POLICY IF EXISTS "admin manage parti_oylari" ON public.parti_oylari;
CREATE POLICY "superadmin manage parti_oylari"
ON public.parti_oylari
FOR ALL
USING (has_role(auth.uid(), 'superadmin'::app_role))
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

-- sandik_sonuclari: replace admin manage with superadmin-only manage
DROP POLICY IF EXISTS "admin manage sandik" ON public.sandik_sonuclari;
CREATE POLICY "superadmin manage sandik"
ON public.sandik_sonuclari
FOR ALL
USING (has_role(auth.uid(), 'superadmin'::app_role))
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));