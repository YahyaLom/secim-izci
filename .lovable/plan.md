## Amaç

Yerel seçim sistemine **nüfusa dayalı meclis üye sayısı hesaplama**, **kontenjanlı D'Hondt dağıtımı** ve **sonuç ekranında partilere göre meclis koltuk dağılımı** eklemek.

## 1. Veritabanı Değişiklikleri

### `iller` tablosu
- `nufus INTEGER NOT NULL DEFAULT 0` — il toplam nüfusu (büyükşehirde gerekli değil ama tutulur).

### `ilceler` tablosu
- `nufus INTEGER NOT NULL DEFAULT 0` — ilçe nüfusu (hesap için kritik).

### `meclis_kapasite` (mevcut tablo)
- Üç tür satır tutar: `meclis` (ilçe meclisi), `il_meclis` (il genel meclisi, büyükşehir olmayan), ve büyükşehir illeri için `il_meclis` (il_id dolu, ilçe_id null, otomatik hesaplanır).
- Yeni kolon: `manuel BOOLEAN NOT NULL DEFAULT false` — manuel override işareti. Toplu hesaplama bu satırları atlar.
- Yeni kolon: `kontenjan INTEGER NOT NULL DEFAULT 0` — ilçe meclisi için kontenjan sayısı (otomatik hesaplanır, manuel düzenlenebilir).

### Nüfus verisi
- TÜİK 2023 ADNKS verilerinden alınan il ve ilçe nüfusları toplu insert ile yüklenir. (Eksik ilçeler için varsayılan 0; superadmin sonradan düzenler.)

## 2. Hesaplama Kuralları (`src/lib/meclis.ts` — yeni dosya)

### `uyeSayisiNonBuyuksehir(nufus)` — ilçe + il genel meclisi toplam üye

| Nüfus aralığı | Üye |
|---|---|
| ≤ 10.000 | 9 |
| 10.001–20.000 | 11 |
| 20.001–50.000 | 15 |
| 50.001–100.000 | 25 |
| 100.001–250.000 | 31 |
| 250.001–500.000 | 37 |
| 500.001–1.000.000 | 45 |
| > 1.000.000 | 55 |

### `uyeSayisiBuyuksehirIlce(nufus)` — büyükşehir ilçe meclis üye

- ≤ 25.000 → 2
- 25.001–50.000 → 3
- 50.001–75.000 → 4
- 75.001–100.000 → 5
- \> 100.000 → 5 + her tam 100.000 için +1; küsur > 50.000 ise +1 daha
  - Örn: 350.000 → 5 + 2 (ek 250k için) + 1 (50k küsur) = 8

### `kontenjanSayisi(uye)`

| Üye | Kontenjan |
|---|---|
| 9, 11 | 1 |
| 15 | 2 |
| 25, 31 | 3 |
| 37 | 4 |
| 45 | 5 |
| 55 | 6 |

### `buyuksehirIlMeclisSayisi(ilceler)` — büyükşehirde il genel meclisi
- Tüm ilçelerin `uyeSayisiBuyuksehirIlce` toplamı.

### D'Hondt + kontenjan (`hesaplaMeclisDagilimi(oylar, toplamUye, kontenjan)`)
1. Geçerli oy toplamı al, %10 barajı altındaki partileri ele.
2. Kontenjan > 0 ise birinci partiye kontenjan koltuklarını ver.
3. Kalan koltukları D'Hondt ile dağıt (oyları 1,2,3…'e böl, en yüksek katsayılara sırayla koltuk).
4. Parti → toplam koltuk (kontenjan + dhondt) döner.

## 3. Superadmin Arayüzü (`src/pages/superadmin/Cografya.tsx`)

- **İller tablosuna**: "Nüfus" kolonu (inline edit), büyükşehir toggle (mevcut).
- **İlçeler tablosuna**: "Nüfus" kolonu (inline edit), "Otomatik üye" göstergesi, "Manuel üye sayısı" alanı (override).
- **Üst aksiyon**: "Tüm Meclis Üye Sayılarını Nüfusa Göre Yeniden Hesapla" butonu — `manuel=false` olan tüm `meclis_kapasite` satırlarını günceller ve eksikleri oluşturur.
- **Satır bazında**: ilçe satırında "Manuel düzenle" → kapasite ve kontenjan elle girilir, `manuel=true` işaretlenir; "Otomatiğe çevir" → `manuel=false`, anında yeniden hesaplanır.

## 4. Sonuçlar Sayfası (`src/pages/admin/DetayliGorunum.tsx` veya yeni alt sekme)

Meclis (ilçe veya il) seçildiğinde:
- Mevcut oy yüzdesi/sıralama listesinin altına **"Meclis Koltuk Dağılımı"** kartı eklenir.
- Kart içeriği:
  - Toplam üye, kontenjan (varsa), kalan koltuk bilgisi.
  - %10 barajını aşan partiler tablosu: parti logosu, oy, koltuk (kontenjan + D'Hondt ayrı gösterimli).
  - `ParlamentoChart` ile koltukların görsel dağılımı.
- Büyükşehir illerde il_meclis koltukları toplamı ilçelerden gelen üyelerin toplamı olarak gösterilir; dağılım için tüm büyükşehir ilçelerin il_meclis oylarının toplamı kullanılır (kontenjan yok).

## 5. Uygulama Sırası

1. **Migration**: nüfus kolonları, `manuel` ve `kontenjan` kolonları.
2. **Veri yükleme**: il ve ilçe nüfusları INSERT/UPDATE.
3. **`src/lib/meclis.ts`**: hesap fonksiyonları + birim test örnekleri.
4. **Superadmin Cografya**: nüfus düzenleme + toplu hesaplama butonu + manuel override.
5. **DetayliGorunum**: koltuk dağılımı kartı ve görselleştirme.

## Teknik Notlar

- Nüfus verisi 81 il + ~970 ilçe; toplu seed için ayrı bir veri dosyası (`scripts/nufus-data.ts`) hazırlanır, migration `data` tool'u ile yüklenir.
- `meclis_kapasite` zaten il_id/ilçe_id ve `secim_turu` kombinasyonu ile çalışıyor; UPSERT mantığı bozulmaz.
- Büyükşehir illerinde `meclis` (ilçe meclisi) için kontenjan yok kuralı: kullanıcı sadece "büyükşehir olmayan ilde ilçe meclisinde kontenjan" demiş ama metinde "İlçe Belediye Meclisi" geneldir — kontenjan tüm ilçe belediye meclislerinde uygulanır, il genel meclisinde yoktur.
