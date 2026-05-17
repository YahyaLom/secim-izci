## Amaç

Yerel seçim sistemini büyükşehir / büyükşehir olmayan il ayrımına göre güncellemek. Şu an her il için 3 başlık (il_belediye, ilce_belediye, meclis) var. Büyükşehir olmayan illerde 4. başlık olarak **il meclis üyesi** seçimi eklenecek.

## Kurallar

- **Büyükşehir il**: İl Belediye Başkanı + İlçe Belediye Başkanı + İlçe Meclis Üyesi (mevcut `meclis` türü = ilçe meclisi olarak konumlanır)
- **Büyükşehir olmayan il**: İl Belediye Başkanı + İlçe Belediye Başkanı + İlçe Meclis Üyesi + **İl Meclis Üyesi** (yeni)

## Veritabanı Değişiklikleri

1. `iller` tablosuna `buyuksehir BOOLEAN NOT NULL DEFAULT false` kolonu eklenir.
2. `secim_turu` enum'una `'il_meclis'` değeri eklenir.
3. `parti_default_kapsam()` trigger fonksiyonu güncellenir — yeni partilere `il_meclis` kapsamı da default eklenir.
4. `meclis_kapasite` tablosu zaten il/ilçe kırılımına sahip; `il_meclis` için il bazında kontenjan girişi destekler hale getirilir (sadece tip ayrımı için ek `secim_turu` kolonu eklenir veya il_id dolu satır = il meclisi kontenjanı olarak yorumlanır — burada **`secim_turu` kolonu eklenir** ki ilçe meclisi ve il meclisi karışmasın).

## Kod Değişiklikleri

### `src/lib/secim.ts`
- `SecimTuru`'na `"il_meclis"` eklenir.
- `SECIM_TURLERI` listesine "İl Meclis Üyeliği" eklenir.
- `YEREL_TURLERI` = `["il_belediye", "ilce_belediye", "meclis", "il_meclis"]`.
- `PARTI_OYU_TURLERI`'ne eklenir.
- Yardımcı fonksiyon: `turleriForIl(mode, il)` — büyükşehirse `il_meclis`'i filtreler.

### Superadmin
- **Cografya.tsx**: il listesinde **Büyükşehir** toggle eklenir; il_meclis için kontenjan girişi (sadece büyükşehir olmayan illerde) eklenir.
- **Partiler.tsx / Adaylar.tsx / Sonuclar.tsx**: il_meclis türü için seçim/filtre seçenekleri eklenir.

### Admin / Müşahit
- **MusahitPanel.tsx**: il büyükşehir değilse il_meclis için ayrı parti oyu girişi gösterir.
- **AdminDashboard.tsx** ve **admin/DetayliGorunum.tsx**: il_meclis sonuçları için sekme/bölüm eklenir; harita renklendirmesi aynı mantıkla (lider parti).
- **Sonuclar.tsx**: il_meclis sonuç hesabı.

### `src/lib/secimVeri.ts`
- Hesap fonksiyonları il_meclis türünü de işleyecek şekilde genişletilir (parti oyu toplama mantığı zaten parametrik, sadece tür filtreleri güncellenir).

## Uygulama Sırası

1. Migration (enum + iller.buyuksehir + meclis_kapasite.secim_turu + trigger update)
2. `src/lib/secim.ts` + `secimVeri.ts` güncellemeleri
3. Superadmin sayfaları (Cografya, Partiler, Adaylar, Sonuclar)
4. Müşahit oy girişi
5. Admin sonuç görüntüleme + harita

## Notlar

- Büyükşehir bilgisi sadece il bazında tutulur; ilçeler bağlı oldukları ilin durumunu miras alır.
- Mevcut `meclis` türü "ilçe meclis üyesi" anlamında kalır (büyükşehir olsun olmasın her ilde girilir).
- Yeni eklenen `il_meclis` yalnızca büyükşehir **olmayan** illerde aktif olur.
