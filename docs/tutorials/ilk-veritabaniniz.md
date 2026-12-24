# İlk veritabanınız

Yaklaşık on dakika sürer. Küçük bir kütüphane veritabanı tasarlar ve SQL'ini alırsınız. Deneyim gerekmez. SchemaPilot
Academy aynı konuları düzenleyicinin içinde adım adım öğretir.

[English](your-first-database.md)

## 1. Tablo oluşturun

**Tablo**, tek bir tür şeyin listesidir. Her satır bir öğe, her sütun o öğeyle ilgili bir ayrıntıdır.

1. SchemaPilot'u açın ve tasarlamaya başlayın.
2. Bir tablo ekleyin ve adını `authors` (yazarlar) yapın.
3. Tabloda hazır bir `id` sütunu bulunur. Bu, her satırı ayırt eden **birincil anahtardır**.
4. `name` adlı bir sütun ekleyin. Türü olarak kısa metin anlamına gelen VARCHAR'ı seçin.

## 2. İkinci tabloyu ekleyin

`books` (kitaplar) adlı bir tablo ekleyin. Sütunları `title` (VARCHAR) ve `published_on` (DATE) olsun.

## 3. Tabloları bağlayın

Bir yazar birçok kitap yazabilir. Bu, **bire çok** bir ilişkidir. Bir ilişki ekleyin, ilk tablo olarak `authors`, ikinci
tablo olarak `books` seçin.

`books` tablosunda artık bir `author_id` sütunu var. Bu bir **yabancı anahtardır** ve yazarın `id` değerini tutar.

## 4. SQL'i alın

**SQL** panelini açın ve veritabanınızı seçin. Buradaki SQL, tasarladığınız tabloları oluşturur. Kopyalayıp ya da indirip
veritabanı aracınızda çalıştırın.

## 5. Tasarımı denetleyin

**Şema denetimi** hataları ve olası iyileştirmeleri listeler, her birini açıklar.

## 6. Yedek alın

Projeler bu tarayıcıda saklanır. Yedek için **İçe ve dışa aktar** menüsünden JSON proje dosyasını seçin. Dosyayı
projeler sayfasından yeniden içe aktarabilirsiniz.
