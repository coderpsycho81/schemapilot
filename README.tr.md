<div align="center">

# SchemaPilot

**Veritabanlarını görsel olarak tasarlayın, nasıl çalıştıklarını öğrenin, kullanıma hazır SQL alın.**

[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-6d7cff)](LICENSE)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-13%2B-4169e1?logo=postgresql&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0.16%2B-4479a1?logo=mysql&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3.23%2B-0f80cc?logo=sqlite&logoColor=white)

### [Canlı dene](https://schemapilot-one.vercel.app)

[English](README.md) · **Türkçe**

</div>

![Çevrimiçi mağaza örneğiyle düzenleyici: tablolar, ilişkiler, bir tablonun ayarları ve oluşturulan SQL](docs/images/editor-tr.png)

SchemaPilot, veritabanı tasarlamak için ücretsiz ve açık kaynaklı bir çalışma alanıdır. Tabloları çizin, birbirine
bağlayın ve SQL'in oluşmasını izleyin. Tarayıcıda çalışır, hesap gerektirmez, Türkçe ve İngilizce kullanılabilir.

## İçindekiler

- [Neden SchemaPilot?](#neden-schemapilot)
- [Özellikler](#özellikler)
- [Başlarken](#başlarken)
- [Desteklenen veritabanları](#desteklenen-veritabanları)
- [Klavye kısayolları](#klavye-kısayolları)
- [Yapay zekâ asistanı (isteğe bağlı)](#yapay-zekâ-asistanı-isteğe-bağlı)
- [Ayarlar](#ayarlar)
- [Teknoloji](#teknoloji)
- [Gizlilik ve güvenlik](#gizlilik-ve-güvenlik)
- [Bilinen sınırlar](#bilinen-sınırlar)
- [Yol haritası](#yol-haritası)
- [Katkıda bulunma](#katkıda-bulunma)

## Neden SchemaPilot?

Veritabanı araçları genellikle veritabanlarını zaten bildiğinizi varsayar. SchemaPilot aynı düzenleyicide iki gruba
hitap eder:

- **Yeni başlayanlar** için dersler, sade açıklamalar ve yalnızca gerekenleri gösteren basit bir mod vardır.
- **Geliştiriciler** için hızlı bir düzenleyici, üç veritabanı için SQL, var olan şemaları içe aktarma ve tam denetim
  vardır.

## Özellikler

### Görsel düzenleyici

- Tabloları kendiniz veya altı şablondan oluşturun: kullanıcılar, ürünler, kategoriler, siparişler, yazılar ve
  etkinlikler.
- Türleri, birincil anahtarları, benzersiz değerleri, NULL ayarını, varsayılan değerleri, CHECK kurallarını, dizinleri
  ve açıklamaları belirleyin.
- Tabloları bire bir, bire çok veya çoka çok bağlayın. SchemaPilot yabancı anahtarları ve ara tabloyu kendisi ekler.
- Her şeyi otomatik yerleştirin, tablolarda arama yapın, birden çok tabloyu birlikte taşıyın.
- 100 adıma kadar geri alın ve yineleyin. Projeler tarayıcınızda kendiliğinden kaydedilir.

### Her zaman güncel SQL

- Tasarlarken PostgreSQL, MySQL veya SQLite için SQL'i görün; kopyalayın ya da indirin.
- Veritabanını istediğiniz zaman değiştirin. Yalnızca anahtar sözcükler değişmez, her veritabanı kendine uygun SQL alır.
- **SQL olarak düzenle:** betiği değiştirin, farkları inceleyin, sonra diyagrama uygulayın.

### SchemaPilot Academy

![Siparişlerin müşterilere nasıl bağlandığını gösteren ders (İngilizce)](docs/images/academy.png)

On etkileşimli ders, gerçek düzenleyicide bir alıştırma tasarımı üzerinde çalışır. Dersleri atlayabilir, baştan
başlatabilir ve daha sonra sürdürebilirsiniz.

|     | Ders                         |     | Ders                     |
| --- | ---------------------------- | --- | ------------------------ |
| 1   | Veritabanı nedir?            | 6   | Yabancı anahtarlar       |
| 2   | Tablolar, satırlar, sütunlar | 7   | Üç ilişki türü           |
| 3   | İlk tablonuz                 | 8   | Diyagramdan SQL'e        |
| 4   | Veri türleri                 | 9   | Kısıtlamalar ve dizinler |
| 5   | Birincil anahtarlar          | 10  | Gerçek bir proje kurun   |

Derslerin dışında **Başlangıç modu** temel ayarları gösterir ve terimleri açıklar. **Gelişmiş mod** her şeyi gösterir.

### Şema denetimi

![Sayı olarak saklanan telefon numarası hakkında öneri ve düzeltme düğmesi (İngilizce)](docs/images/inspector.png)

Şema denetimi siz çalışırken tasarımınızı inceler. Her bulguyu açıklar, birçoğunda **Düzelt** düğmesi vardır.

- **Hatalar** SQL'in çalışmasını engeller. Örneğin aynı ada sahip iki tablo.
- **Uyarılar ve öneriler** isteğe bağlıdır. Örneğin yaklaşık sayı olarak saklanan para, metin olarak saklanan tarih,
  dizini olmayan ilişki veya tek sütuna yazılmış liste.

### İçe ve dışa aktarma

| Biçim      | İçe aktarma | Dışa aktarma | Ne işe yarar?                                  |
| ---------- | ----------- | ------------ | ---------------------------------------------- |
| SQL        | Var         | Var          | Var olan veritabanları, `pg_dump`, `mysqldump` |
| JSON       | Var         | Var          | Yedekleme, tarayıcılar arasında taşıma         |
| SVG ve PNG | Yok         | Var          | Belgeler ve sunumlar                           |
| PDF        | Yok         | Var          | Yazdırma ve paylaşma                           |

İçe aktarma tamamlanmadan önce tabloları ve korunamayacak her şeyin listesini görürsünüz.

### Her ekrana uygun

<img src="docs/images/phone.png" alt="Telefonda diyagram görünümü" width="260">

Telefonda masaüstünün küçültülmüşü değil, ayrı bir düzen açılır. Koyu ve açık tema vardır, her şey klavyeyle
kullanılabilir ve animasyonlar azaltılmış hareket ayarına uyar.

## Başlarken

En hızlı yol [çevrimiçi sürümdür](https://schemapilot-one.vercel.app). Kurulum gerekmez, projeler tarayıcınızda kalır. Yapay zekâ asistanı orada
kapalıdır.

SchemaPilot'u kendi bilgisayarınızda çalıştırmak için önce projeyi indirin:

```sh
git clone https://github.com/coderpsycho81/schemapilot.git
cd schemapilot
```

### Docker ile

Compose içeren [Docker](https://docs.docker.com/get-docker/) gerekir.

```sh
docker compose up --build
```

### Node.js ile

Node.js 24 veya üstü ve [pnpm](https://pnpm.io/installation) 12 gerekir.

```sh
pnpm install
pnpm dev
```

Her iki durumda da <http://localhost:3000> adresini açın.

### İlk adımlar

- **Veritabanlarında yeni misiniz?** **Öğrenmeye başla** seçeneğini kullanın veya
  [İlk veritabanınız](docs/tutorials/ilk-veritabaniniz.md) rehberini izleyin.
- **Önce göz atmak mı istiyorsunuz?** **Tasarlamaya başla** seçeneğini kullanın. Henüz projeniz yokken projeler
  sayfasındaki **Örnek proje aç** düğmesi, sekiz tablolu bir çevrimiçi mağaza açar.
- **Zaten bir veritabanınız mı var?** Projeler sayfasında **İçe aktar** düğmesini seçin.

Kurulumunuzu başkaları da kullanacaksa önüne HTTPS sağlayan bir sunucu koyun. Tarayıcılar, `localhost` dışındaki HTTP
adreslerinde panoya kopyalama gibi bazı özellikleri engeller.

## Desteklenen veritabanları

| Veritabanı | Sürüm            | Oluşturulan SQL'in test edildiği yer     |
| ---------- | ---------------- | ---------------------------------------- |
| PostgreSQL | 13 veya üstü     | PGlite (WebAssembly üzerinde PostgreSQL) |
| MySQL      | 8.0.16 veya üstü | MySQL 8.4, CI içinde                     |
| SQLite     | 3.23 veya üstü   | Node.js ile gelen sürüm                  |

Aynı tasarım her veritabanında farklı SQL'e dönüşür:

| Tasarım         | PostgreSQL    | MySQL            | SQLite                   |
| --------------- | ------------- | ---------------- | ------------------------ |
| Otomatik numara | `IDENTITY`    | `AUTO_INCREMENT` | `AUTOINCREMENT`          |
| Enum            | `CREATE TYPE` | `ENUM(...)`      | `CHECK` içeren `TEXT`    |
| Boolean         | `BOOLEAN`     | `BOOLEAN`        | `CHECK` içeren `INTEGER` |
| UUID            | `UUID`        | `CHAR(36)`       | `TEXT`                   |
| JSON            | `JSONB`       | `JSON`           | `TEXT`                   |

## Klavye kısayolları

| Kısayol                                             | İşlem                 |
| --------------------------------------------------- | --------------------- |
| <kbd>Alt</kbd> + <kbd>N</kbd>                       | Tablo ekle            |
| <kbd>Alt</kbd> + <kbd>R</kbd>                       | İlişki ekle           |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd>                      | Geri al               |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd>   | Yinele                |
| <kbd>Delete</kbd>                                   | Seçileni sil          |
| <kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd> | Seçili tabloları taşı |
| <kbd>Shift</kbd> + sürükleme                        | Birden çok tablo seç  |

macOS'ta Ctrl yerine Command, Alt yerine Option kullanın.

## Yapay zekâ asistanı (isteğe bağlı)

Asistan, kendi sözlerinizle yazdığınız bir açıklamadan tablolar önerir. Öneriyi eklemeden önce incelersiniz ve tek
geri alma adımıyla kaldırabilirsiniz. **Varsayılan olarak kapalıdır**, geri kalan her şey onsuz çalışır.

Kendi Anthropic API anahtarınız gerekir. Şimdilik desteklenen tek sağlayıcı Anthropic'tir ve her istek için ücret alır.

1. `.env.example` dosyasını `.env` adıyla kopyalayın.
2. `SCHEMAPILOT_ASSISTANT_PROVIDER=anthropic` yazın ve anahtarınızı `ANTHROPIC_API_KEY` olarak ekleyin.
3. Uygulamayla birlikte başlatın:

   ```sh
   docker compose --profile assistant up --build
   ```

Açıklamalarınız Anthropic'e gönderilir, tasarımınız gönderilmez. Varsayılan model olan Claude Opus 5.6, isteklerin
Anthropic tarafından 30 gün saklanmasını gerektirir. Sıfır veri saklama kullanan hesaplar başka bir model seçebilir.
Servisi Docker olmadan çalıştırmak veya başka bir sağlayıcı eklemek için
[geliştirme rehberine](docs/development/guide.md#the-assistant-service) (İngilizce) bakın.

## Ayarlar

Hepsi isteğe bağlıdır. Docker için `.env.example` dosyasını `.env` adıyla kopyalayıp gerekenleri değiştirin.

| Değişken                             | Görevi                                            | Varsayılan        |
| ------------------------------------ | ------------------------------------------------- | ----------------- |
| `SCHEMAPILOT_PORT`                   | Docker ile kullanılan port                        | `3000`            |
| `SCHEMAPILOT_API_URL`                | Asistan servisinin adresi. Docker Compose ayarlar | Boş               |
| `SCHEMAPILOT_ASSISTANT_PROVIDER`     | `anthropic` değeri asistanı açar                  | Kapalı            |
| `SCHEMAPILOT_ASSISTANT_MODEL`        | Tasarım öneren model                              | `claude-opus-5-6` |
| `SCHEMAPILOT_ASSISTANT_HOURLY_LIMIT` | Tüm ziyaretçiler için saatlik toplam öneri sayısı | `30`              |
| `ANTHROPIC_API_KEY`                  | Anahtarınız. Tarayıcıya hiçbir zaman gönderilmez  | Boş               |

## Teknoloji

| Bölüm              | Kullanılanlar                                      |
| ------------------ | -------------------------------------------------- |
| Uygulama           | Next.js, React, TypeScript, Tailwind CSS, Radix UI |
| Diyagram           | React Flow, otomatik yerleşim için dagre           |
| Düzenleyici durumu | Zustand; projeler IndexedDB'de saklanır            |
| SQL düzenleyici    | CodeMirror                                         |
| Asistan servisi    | Python, FastAPI, Pydantic                          |
| Testler            | Vitest, Playwright, Pytest, PGlite                 |

```text
apps/web              Uygulama
apps/api              İsteğe bağlı asistan servisi
packages/schema-core  Şema modeli, düzenleme komutları ve tasarım denetimleri
packages/sql-engine   Her veritabanı için SQL üretimi
packages/sql-import   SQL betiklerini okuma
messages              Türkçe ve İngilizce metinler
tests/e2e             Tarayıcı testleri
docs                  Rehberler ve mimari
```

Parçaların birlikte nasıl çalıştığını [mimari dokümanı](docs/architecture/overview.md), komutları ve testleri
[geliştirme rehberi](docs/development/guide.md) anlatır. İkisi de İngilizcedir.

## Gizlilik ve güvenlik

- Projeler tarayıcınızda kalır. Hesap ve izleme yoktur.
- SchemaPilot yalnızca SQL metni okur ve yazar. Veritabanına bağlanmaz, SQL çalıştırmaz.
- İçe aktarılan dosyalar kullanılmadan önce tamamen denetlenir.

Ayrıntılar için [güvenlik tasarımına](docs/architecture/security.md), güvenlik sorunu bildirmek için
[SECURITY.md](SECURITY.md) dosyasına bakın. İkisi de İngilizcedir.

## Bilinen sınırlar

- **Projeler tek bir tarayıcıda durur.** Tarayıcı verileri silinirse projeler de silinir. Önemli projeleri JSON olarak
  dışa aktarın.
- **İçe aktarma tabloları kapsar.** Tetikleyiciler, görünümler, işlevler ve veriler alınmaz; kısıtlamalar yeni adlar
  alır.
- **Kurallar ve varsayılan değerler metin olarak saklanır.** İçlerindeki hatalar bulunmaz; bir sütunu yeniden
  adlandırmak veya silmek, ondan söz eden kuralları güncellemez.
- **Bazı denetimler yaygın Türkçe ve İngilizce sütun adlarına bakar.** Bu yüzden bir sorunu kaçırabilir veya sorunsuz
  bir sütunu gösterebilir.
- **Geçiş betikleri yoktur.** SchemaPilot yeni bir veritabanı için SQL yazar, var olanı değiştirmek için yazmaz.

## Yol haritası

Tarihi belli olmayan fikirler:

- [ ] Tasarım paylaşma bağlantıları
- [ ] İki tasarım arasındaki farktan geçiş betikleri
- [ ] Birden çok cihazda proje kullanmak için hesaplar
- [ ] Daha fazla asistan sağlayıcısı

## Katkıda bulunma

Hata bildirimleri, fikirler, çeviriler ve kod katkıları memnuniyetle karşılanır. [CONTRIBUTING.md](CONTRIBUTING.md)
dosyasıyla başlayın ve [davranış kurallarına](CODE_OF_CONDUCT.md) uyun. İkisi de İngilizcedir.

## Geliştiren

**coderpsycho**:
[GitHub](https://github.com/coderpsycho81) · [LinkedIn](https://www.linkedin.com/in/abd%C3%BClkerimboztepe/)

## Lisans

[MIT](LICENSE). `apps/web/public/fonts` içindeki IBM Plex Mono yazı tipi dosyaları
[SIL Open Font License](apps/web/public/fonts/LICENSE.txt) ile lisanslanmıştır.
