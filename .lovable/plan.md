# İstanbul / Ankara / İzmir Çok Bölgeli (Seçim Çevresi) Sistemi

Genel seçim (milletvekili) hesaplamasında İstanbul, Ankara ve İzmir için **birden fazla seçim çevresi** (bölge) desteği ekleyeceğim. Mevzuata göre bu illerde milletvekilleri her ilin tamamı üzerinden değil, ilçelerin gruplandığı **bölgeler bazında** dağıtılır.

## Mevzuat özeti

- İstanbul: 3 seçim çevresi (1., 2., 3. Bölge)
- Ankara: 2 seçim çevresi (1., 2. Bölge)
- İzmir: 2 seçim çevresi (1., 2. Bölge)
- Her bölgenin kendi vekil sayısı ve kendi D'Hondt hesabı vardır. Baraj (%7) yine Türkiye geneli üzerinden kontrol edilir.
- Bağımsız aday bir **bölgeye** bağlanır; seçim çevresi barajı = bölge geçerli oy / bölge vekil sayısı.

## 1. Veritabanı

Yeni tablo `secim_bolgeleri`:
- `id`, `il_id` (FK → iller), `ad` (örn. "İstanbul 1. Bölge"), `sira` (1,2,3), `vekil_sayisi` (int)

`ilce_bolge` eşleme tablosu:
- `ilce_id` (PK, FK → ilceler), `bolge_id` (FK → secim_bolgeleri)
- Bir ilçe tek bir bölgeye bağlı.

`adaylar.bolge_id UUID NULL REFERENCES secim_bolgeleri(id)`:
- Bağımsız milletvekili adayı İSTANBUL/ANKARA/İZMİR ise `bolge_id` seçilir, `il_id` yine dolu.
- Diğer illerde `bolge_id` NULL kalır (il = bölge).

Seed: 3 il için bölge kayıtları ve gerçek ilçe → bölge eşlemeleri (İstanbul 1: tarihi yarımada + batı yakası kuzeyi, 2: batı yakası güneyi, 3: Anadolu yakası; Ankara 1: merkez, 2: kırsal; İzmir 1: kuzey, 2: güney — mevcut YSK dağılımına göre).

Vekil sayıları TÜİK 2023'e göre superadmin tarafından girilecek; migration ile başlangıç değerleri yazılır.

## 2. Superadmin — Coğrafya

`Cografya.tsx` sayfasına, çok bölgeli 3 il için ekstra bölüm:
- Bölge listesi (ad, vekil sayısı editable)
- Her bölgenin altında ilçeleri (checkbox veya drag) atama arayüzü
- Toplam vekil sayısı = ilin `vekil_sayisi` alanı ile senkron doğrulama uyarısı

## 3. Superadmin — Adaylar

Milletvekili bağımsız akışında:
- İl İstanbul/Ankara/İzmir seçildiyse **Bölge** dropdown da zorunlu görünür
- Diğer illerde bölge alanı gizli

## 4. Hesaplama (`src/lib/secimVeri.ts`)

`computeMilletvekiliDagilimi` şu an il bazlı çalışıyor. Yeni yardımcı:

```
computeVekilDagilimiCokBolgeli(il, bolgeler, ilceler, sandiklar, ...)
```

- İl çok bölgeli değilse mevcut il-bazlı fonksiyona düşer.
- Çok bölgeli ise her bölge için:
  - Bölgeye bağlı ilçelerin sandık oylarını topla
  - Türkiye geneli baraj tabanını (mevcut `barajOylari`) kullan
  - Bölgenin `vekil_sayisi` üzerinden D'Hondt uygula
  - Bölgeye kayıtlı bağımsız adayları seçim çevresi barajıyla değerlendir

## 5. Görselleştirme — Detaylı Görünüm

`DetayliGorunum.tsx` milletvekili modunda seçili il İST/ANK/İZM ise:
- Sıralama panelinin başına **Bölge seçici** (tab veya select): "Tümü / 1. Bölge / 2. Bölge / 3. Bölge"
- "Tümü" seçildiğinde: bölge bazlı kartlar dikey listelenir, her kart bölgenin sıralama listesi + koltuk dağılımını gösterir
- Tek bölge seçildiğinde: sadece o bölgenin oy sıralaması + parlamento grafiği
- Harita ilçe kırılımında ilçeler halihazırda görünüyor; bölge sınırlarını farklı stroke ile çizeceğim (bolge_id'ye göre grup)

`AdminDashboard` ve `Kiyaslama` bileşenleri aynı hesaplama fonksiyonunu kullandığı için otomatik uyum sağlar.

## 6. Oy giriş (müşahit + yönetici + superadmin)

Sandık `ilce_id` üzerinden zaten belliyken bölge otomatik türetilir (`ilce_bolge` ile). Oy giriş UI'ında değişiklik yok, sadece bağımsız aday listesi filtresi:
- `votablesForSandik("milletvekili", ...)`: bağımsız aday listesi `bolge_id` uyumuna göre filtrelenir (sandığın ilçesinin bağlı olduğu bölgedeki bağımsızlar).

## 7. Doğrulama

- İstanbul'da 3 farklı bölgeye farklı partiler için oy gir, her bölgede farklı vekil dağılımı çıkmalı
- Türkiye geneli baraj kontrolü hâlâ çalışıyor olmalı
- Bağımsız aday sadece bağlı olduğu bölgede oy pusulasında çıkmalı
- Çok bölgeli olmayan illerde davranış değişmemeli

## Teknik notlar

- `secim_bolgeleri` ve `ilce_bolge` public grantleri + RLS (herkes okuyabilir, sadece superadmin yazabilir) migration'da ayarlanır.
- İlk migration seed'i 3 ilin bölgelerini oluşturur; ilçe-bölge eşlemesi ikinci bir data insert ile YSK 2023 dağılımına göre yapılır.
- Türkiye geneli parlamento grafiği: tüm bölgeler + il bazlı sonuçların toplamı olarak çalışır.
