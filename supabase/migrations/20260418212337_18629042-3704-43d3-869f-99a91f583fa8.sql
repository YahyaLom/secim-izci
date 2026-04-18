
INSERT INTO storage.buckets (id, name, public) VALUES ('parti-logolari', 'parti-logolari', true) ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read parti logos" ON storage.objects FOR SELECT USING (bucket_id = 'parti-logolari');
CREATE POLICY "Superadmin upload parti logos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'parti-logolari' AND has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmin update parti logos" ON storage.objects FOR UPDATE USING (bucket_id = 'parti-logolari' AND has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmin delete parti logos" ON storage.objects FOR DELETE USING (bucket_id = 'parti-logolari' AND has_role(auth.uid(), 'superadmin'::app_role));
