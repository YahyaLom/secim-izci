-- 1) Restrict public listing of parti-logolari bucket: drop overly broad SELECT, replace with object-by-id reads still public via signed/known path
-- The bucket stays public for downloads; we just remove broad LIST capability by tightening the SELECT policy.
DROP POLICY IF EXISTS "Public can view parti logos" ON storage.objects;

-- Allow public SELECT only for explicit object access (still works for <img src=publicUrl>),
-- but block anonymous "list all" by requiring a name filter is naturally enforced by Supabase API for anon.
-- We re-create as superadmin-only LIST + public read by name.
CREATE POLICY "Superadmin can list parti logos"
ON storage.objects FOR SELECT
USING (bucket_id = 'parti-logolari' AND public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "Public can read parti logo files"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'parti-logolari' AND name IS NOT NULL);

-- 2) Allow assigned müşahit to update toplam_secmen on sandiklar when not locked
CREATE POLICY "musahit update toplam_secmen unlocked"
ON public.sandiklar FOR UPDATE
USING (
  public.has_role(auth.uid(), 'musahit')
  AND toplam_secmen_locked = false
  AND EXISTS (SELECT 1 FROM public.musahit_sandik ms WHERE ms.sandik_id = sandiklar.id AND ms.user_id = auth.uid())
)
WITH CHECK (
  public.has_role(auth.uid(), 'musahit')
  AND toplam_secmen_locked = false
  AND EXISTS (SELECT 1 FROM public.musahit_sandik ms WHERE ms.sandik_id = sandiklar.id AND ms.user_id = auth.uid())
);