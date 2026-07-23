
-- ISTANBUL: use temp sira values to avoid unique(il_id,sira) conflicts
UPDATE public.secim_bolgeleri SET sira=101 WHERE id='6fb98557-66aa-4d1b-985b-66c8f373cf63';
UPDATE public.secim_bolgeleri SET sira=102 WHERE id='41fbc829-4414-4982-b7dc-bd9a3155bd5b';
UPDATE public.secim_bolgeleri SET sira=103 WHERE id='a9bd321e-ab1f-4db8-a2f6-c5fa8f9021a1';

UPDATE public.secim_bolgeleri SET ad='İstanbul 1. Bölge', sira=1, vekil_sayisi=35 WHERE id='6fb98557-66aa-4d1b-985b-66c8f373cf63';
UPDATE public.secim_bolgeleri SET ad='İstanbul 2. Bölge', sira=2, vekil_sayisi=27 WHERE id='41fbc829-4414-4982-b7dc-bd9a3155bd5b';
UPDATE public.secim_bolgeleri SET ad='İstanbul 3. Bölge', sira=3, vekil_sayisi=36 WHERE id='a9bd321e-ab1f-4db8-a2f6-c5fa8f9021a1';

UPDATE public.ilce_bolge SET bolge_id='41fbc829-4414-4982-b7dc-bd9a3155bd5b'
WHERE ilce_id IN (SELECT il.id FROM public.ilceler il JOIN public.iller i ON i.id=il.il_id
  WHERE i.ad='İstanbul' AND il.ad IN ('Beşiktaş','Beyoğlu','Fatih'));

UPDATE public.ilce_bolge SET bolge_id='a9bd321e-ab1f-4db8-a2f6-c5fa8f9021a1'
WHERE ilce_id IN (SELECT il.id FROM public.ilceler il JOIN public.iller i ON i.id=il.il_id
  WHERE i.ad='İstanbul' AND il.ad IN ('Arnavutköy','Avcılar'));

-- ANKARA
UPDATE public.secim_bolgeleri SET vekil_sayisi=13 WHERE id='f8739537-4098-4b6b-b03c-9a81358953a7';
UPDATE public.secim_bolgeleri SET vekil_sayisi=11 WHERE id='d9f7d876-9a92-4b24-90a4-7693c2b1ad54';

INSERT INTO public.secim_bolgeleri (id, il_id, ad, sira, vekil_sayisi)
SELECT '3a3a3a3a-0000-0000-0000-000000000003'::uuid, i.id, 'Ankara 3. Bölge', 3, 12
FROM public.iller i WHERE i.ad='Ankara';

INSERT INTO public.ilce_bolge (ilce_id, bolge_id)
SELECT il.id, 'f8739537-4098-4b6b-b03c-9a81358953a7'
FROM public.ilceler il JOIN public.iller i ON i.id=il.il_id
WHERE i.ad='Ankara' AND il.ad IN ('Çankaya','Mamak','Gölbaşı','Gölbaşi','Polatlı','Polatli','Elmadağ','Bala','Haymana','Şereflikoçhisar','Evren')
ON CONFLICT (ilce_id) DO UPDATE SET bolge_id=EXCLUDED.bolge_id;

INSERT INTO public.ilce_bolge (ilce_id, bolge_id)
SELECT il.id, 'd9f7d876-9a92-4b24-90a4-7693c2b1ad54'
FROM public.ilceler il JOIN public.iller i ON i.id=il.il_id
WHERE i.ad='Ankara' AND il.ad IN ('Keçiören','Altındağ','Altindağ','Pursaklar','Çubuk','Kahramankazan','Akyurt','Kızılcahamam','Kizilcahamam','Kalecik','Çamlıdere','Çamlidere','Güdül')
ON CONFLICT (ilce_id) DO UPDATE SET bolge_id=EXCLUDED.bolge_id;

INSERT INTO public.ilce_bolge (ilce_id, bolge_id)
SELECT il.id, '3a3a3a3a-0000-0000-0000-000000000003'::uuid
FROM public.ilceler il JOIN public.iller i ON i.id=il.il_id
WHERE i.ad='Ankara' AND il.ad IN ('Yenimahalle','Etimesgut','Sincan','Beypazarı','Beypazari','Nallıhan','Nallihan','Ayaş')
ON CONFLICT (ilce_id) DO UPDATE SET bolge_id=EXCLUDED.bolge_id;

-- IZMIR remaps
UPDATE public.ilce_bolge SET bolge_id='8a9d9baa-8415-4b9b-81be-bbd336dfd693'
WHERE ilce_id IN (SELECT il.id FROM public.ilceler il JOIN public.iller i ON i.id=il.il_id
  WHERE i.ad='İzmir' AND il.ad IN ('Karaburun','Selçuk','Torbalı','Torbali','Urla'));

UPDATE public.ilce_bolge SET bolge_id='6c3a0952-12b1-4c73-99da-75a64f899682'
WHERE ilce_id IN (SELECT il.id FROM public.ilceler il JOIN public.iller i ON i.id=il.il_id
  WHERE i.ad='İzmir' AND il.ad IN ('Bornova','Karşıyaka','Karşiyaka','Menemen'));

-- BURSA
INSERT INTO public.secim_bolgeleri (id, il_id, ad, sira, vekil_sayisi)
SELECT 'b0000001-0000-0000-0000-000000000001'::uuid, i.id, 'Bursa 1. Bölge', 1, 10 FROM public.iller i WHERE i.ad='Bursa'
UNION ALL
SELECT 'b0000002-0000-0000-0000-000000000002'::uuid, i.id, 'Bursa 2. Bölge', 2, 10 FROM public.iller i WHERE i.ad='Bursa';

INSERT INTO public.ilce_bolge (ilce_id, bolge_id)
SELECT il.id, 'b0000001-0000-0000-0000-000000000001'::uuid
FROM public.ilceler il JOIN public.iller i ON i.id=il.il_id
WHERE i.ad='Bursa' AND il.ad IN ('Büyükorhan','Harmancık','Harmancik','Karacabey','Keles','Mudanya','Mustafakemalpaşa','Nilüfer','Orhaneli','Osmangazi')
ON CONFLICT (ilce_id) DO UPDATE SET bolge_id=EXCLUDED.bolge_id;

INSERT INTO public.ilce_bolge (ilce_id, bolge_id)
SELECT il.id, 'b0000002-0000-0000-0000-000000000002'::uuid
FROM public.ilceler il JOIN public.iller i ON i.id=il.il_id
WHERE i.ad='Bursa' AND il.ad IN ('Gemlik','Gürsu','İnegöl','İznik','Kestel','Orhangazi','Yenişehir','Yıldırım')
ON CONFLICT (ilce_id) DO UPDATE SET bolge_id=EXCLUDED.bolge_id;
