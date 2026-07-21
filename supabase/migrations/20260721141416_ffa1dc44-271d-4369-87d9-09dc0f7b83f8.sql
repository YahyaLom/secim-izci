
-- Vekil sayılarını güncelle (YSK 2023)
UPDATE public.secim_bolgeleri SET vekil_sayisi = 35 WHERE ad = 'İstanbul 1. Bölge';
UPDATE public.secim_bolgeleri SET vekil_sayisi = 28 WHERE ad = 'İstanbul 2. Bölge';
UPDATE public.secim_bolgeleri SET vekil_sayisi = 35 WHERE ad = 'İstanbul 3. Bölge';
UPDATE public.secim_bolgeleri SET vekil_sayisi = 20 WHERE ad = 'Ankara 1. Bölge';
UPDATE public.secim_bolgeleri SET vekil_sayisi = 16 WHERE ad = 'Ankara 2. Bölge';
UPDATE public.secim_bolgeleri SET vekil_sayisi = 14 WHERE ad = 'İzmir 1. Bölge';
UPDATE public.secim_bolgeleri SET vekil_sayisi = 14 WHERE ad = 'İzmir 2. Bölge';

-- İlçe → Bölge eşlemeleri (DB'deki ad yazımına göre)
WITH b AS (
  SELECT id, ad FROM public.secim_bolgeleri
)
INSERT INTO public.ilce_bolge (ilce_id, bolge_id)
SELECT ic.id, b.id
FROM public.ilceler ic
JOIN public.iller il ON il.id = ic.il_id
JOIN b ON b.ad = CASE
  -- İstanbul 1. Bölge
  WHEN il.ad='İstanbul' AND ic.ad IN ('Bakirköy','Bahçelievler','Bağcilar','Başakşehir','Beşiktaş','Beyoğlu','Beylikdüzü','Büyükçekmece','Çatalca','Esenyurt','Fatih','Küçükçekmece','Silivri') THEN 'İstanbul 1. Bölge'
  -- İstanbul 2. Bölge
  WHEN il.ad='İstanbul' AND ic.ad IN ('Arnavutköy','Avcilar','Bayrampaşa','Esenler','Eyüpsultan','Gaziosmanpaşa','Güngören','Kağithane','Sariyer','Sultangazi','Şişli','Zeytinburnu') THEN 'İstanbul 2. Bölge'
  -- İstanbul 3. Bölge (Anadolu yakası)
  WHEN il.ad='İstanbul' AND ic.ad IN ('Adalar','Ataşehir','Beykoz','Çekmeköy','Kadiköy','Kartal','Maltepe','Pendik','Sancaktepe','Sultanbeyli','Şile','Tuzla','Ümraniye','Üsküdar') THEN 'İstanbul 3. Bölge'
  -- Ankara 1. Bölge (merkez)
  WHEN il.ad='Ankara' AND ic.ad IN ('Altindağ','Çankaya','Etimesgut','Gölbaşi','Keçiören','Mamak','Pursaklar','Sincan','Yenimahalle') THEN 'Ankara 1. Bölge'
  -- Ankara 2. Bölge (kırsal)
  WHEN il.ad='Ankara' AND ic.ad IN ('Akyurt','Ayaş','Bala','Beypazari','Çamlidere','Çubuk','Elmadağ','Evren','Güdül','Haymana','Kahramankazan','Kalecik','Kizilcahamam','Nallihan','Polatli','Şereflikoçhisar') THEN 'Ankara 2. Bölge'
  -- İzmir 1. Bölge
  WHEN il.ad='İzmir' AND ic.ad IN ('Balçova','Bornova','Buca','Çeşme','Gaziemir','Güzelbahçe','Karabağlar','Karşiyaka','Konak','Menderes','Menemen','Narlidere','Seferihisar','Urla') THEN 'İzmir 1. Bölge'
  -- İzmir 2. Bölge
  WHEN il.ad='İzmir' AND ic.ad IN ('Aliağa','Bayindir','Bayrakli','Bergama','Beydağ','Çiğli','Dikili','Foça','Karaburun','Kemalpaşa','Kinik','Kiraz','Ödemiş','Selçuk','Tire','Torbali') THEN 'İzmir 2. Bölge'
  ELSE NULL
END
WHERE il.ad IN ('İstanbul','Ankara','İzmir')
ON CONFLICT (ilce_id) DO UPDATE SET bolge_id = EXCLUDED.bolge_id;
