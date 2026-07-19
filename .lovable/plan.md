# Bağımsız Milletvekili Adayı Desteği

Genel seçim (milletvekili) için bağımsız aday tanımlama, oy girişi ve kanuna uygun vekil hesabı ekleyeceğim.

## Mevzuat (uygulanacak kural)

Bağımsız milletvekili adayları:
- **%7 barajına tabi değildir.**
- Kazanma eşiği: **il seçim çevresinde** aldığı oy ≥ (ilin geçerli oy toplamı / ilin çıkaracağı vekil sayısı). Bu "seçim çevresi barajı"dır.
- Eşiği geçen bağımsız, kendi adına **1 koltuk** alır. İl bu koltuk düşüldükten sonra kalan sandalyeler için D'Hondt uygulanır (barajı geçen partiler/ittifak partileri arasında).

## 1. Veritabanı (migration)

- `adaylar.il_id UUID NULL REFERENCES iller(id)` — milletvekili adayının bağlı olduğu il. Cumhurbaşkanı adaylarında NULL kalır.
- Mevcut `secim_turu` kolonu zaten var (default `cumhurbaskanligi`). Yeni bağımsız milletvekili adayları için `secim_turu='milletvekili'` + `bagimsiz=true` + `il_id=<il>` olacak.
- Aday_oylari `secim_turu` kolonu zaten mevcut — ek şema gerekmiyor.

## 2. Superadmin — Adaylar sayfası

`Adaylar.tsx` "Adaylar" sekmesi yeniden düzenlenir:
- Üstte **seçim türü seçici** (Cumhurbaşkanlığı / Milletvekili Bağımsız).
- Cumhurbaşkanı akışı korunur.
- Milletvekili modunda:
  - "Bağımsız" toggle otomatik açık ve kilitli.
  - **İl seçici** zorunlu (dropdown).
  - Foto, ad, renk (opsiyonel) alanları aynı.
  - İttifak/destekleyen parti alanları gizlenir.
- Liste, seçilen türe göre filtreli gösterilir; bağımsız milletvekili kartında il adı badge olarak.

## 3. Oy girişi (müşahit + yönetici + superadmin)

`votablesForSandik("milletvekili", ...)`:
- Mevcut parti kapsam listesine ek olarak, sandığın il_id'sine atanmış `bagimsiz=true, secim_turu='milletvekili'` adaylarını da ekler.
- Adaylar `parti_oylari` yerine `aday_oylari(secim_turu='milletvekili')` ile kaydedilir.

`fetchOylarMap` ve `upsertOy`: milletvekili modunda hem parti_oylari hem aday_oylari birleşik döner/yazar. Bunu için:
- `secimVeri.ts` içinde `fetchOylarMap` genişletilir: milletvekili türünde ek olarak aday_oylari da okunur, sonuç map'ine (aday.id → oy) eklenir.
- `upsertOy` votable.kind'a bakar: parti ise parti_oylari, aday ise aday_oylari'na yazar.

Müşahit UI'ında iki kez oy girişi (iki müşahit) mantığı votable.id anahtarıyla çalıştığı için değişiklik gerektirmez.

## 4. Sonuç hesabı — `computeMilletvekiliDagilimi`

Fonksiyon imzasına bağımsız adaylar parametresi eklenir:
- `bagimsizAdaylar: { id, ad, foto_url, renk, il_id, oy }[]`
- İlin toplam geçerli oyu = partilerin oyu + bağımsızların oyu.
- Seçim çevresi eşiği = toplamGeçerli / toplamSandalye.
- Eşiği geçen bağımsız → 1 koltuk (birden fazla eşiği geçerse her biri 1).
- Kalan koltuklar D'Hondt'a girer (bağımsızların oyları D'Hondt'a katılmaz).

Dönen `rows` listesine bağımsızlar da eklenir (`ittifak_id=null`, `barajaTakildi` yerine `secimCevresiBarajiGecemedi` durumu bilgi amaçlı).

## 5. Görselleştirme

- `DetayliGorunum` milletvekili modu: bağımsızlar sıralama listesinde ayrı satır (foto + "Bağımsız" etiketi + renk).
- Harita ili boyarken bağımsız kazandıysa: bağımsızın rengi kullanılır (partilerden fazla oy alırsa).
- `ParlamentoChart`: bağımsız vekiller kendi renkleriyle ayrı grup olarak eklenir.
- `AdminDashboard` özet ve `Kiyaslama` aynı hesaplamayı kullandığı için otomatik alır.

## 6. Doğrulama

- Bir ile bağımsız aday ekle, oy gir, harita/liste/parlamento grafiğinde göründüğünü onayla.
- Eşik altı bağımsız → 0 koltuk, oyu D'Hondt'a girmemeli.
- Eşik üstü bağımsız → 1 koltuk, kalan koltuklar D'Hondt.

## Teknik notlar

- `secim_turu` filtresi `loadAdayDataset` sorgusunda tutulmaz; tüketiciler filtreleyecek.
- `adaylar` tablosundaki `il_id` için index eklenir: `CREATE INDEX ON adaylar(il_id, secim_turu)`.
