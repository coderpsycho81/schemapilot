# SchemaPilot

Veritabanlarını görsel olarak tasarlayın, nasıl çalıştıklarını öğrenin ve kullanıma hazır SQL alın. Türkçe ve İngilizce.

[English](README.md)

![Çevrimiçi mağaza örneğiyle düzenleyici: tablolar, ilişkiler, bir tablonun ayarları ve oluşturulan SQL](docs/images/editor.png)

## Neden SchemaPilot?

Veritabanı araçları genellikle veritabanlarını zaten bildiğinizi varsayar. SchemaPilot hem hiç tablo görmemiş kişiler
hem de hızla şema tasarlamak isteyen geliştiriciler içindir. İki grup da aynı düzenleyiciyi kullanır. Hesap gerekmez,
projeler tarayıcınızda kalır.

## Özellikler

- **Görsel düzenleyici:** tablolar, sütunlar, anahtarlar, kısıtlamalar, dizinler ve ilişkiler; geri alma ve otomatik
  yerleşim.
- **Üç veritabanı için SQL:** PostgreSQL, MySQL ve SQLite. Tasarım değiştikçe güncellenir.
- **SchemaPilot Academy:** gerçek düzenleyicide on etkileşimli ders.
- **Başlangıç ve gelişmiş modlar:** Başlangıç modu temel ayarları gösterir ve terimleri açıklar.
- **Şema denetimi:** hataları ve olası iyileştirmeleri bulur, açıklar ve birçoğunu tek tıkla düzeltir.
- **SQL olarak düzenleme:** SQL'i değiştirin, farkları inceleyin, sonra uygulayın.
- **İçe aktarma:** SQL ve JSON. **Dışa aktarma:** SQL, JSON, SVG, PNG ve PDF.
- **İsteğe bağlı yapay zekâ asistanı:** bir açıklamadan tablolar önerir. Varsayılan olarak kapalıdır.

Veritabanlarında yeniyseniz [İlk veritabanınız](docs/tutorials/ilk-veritabaniniz.md) ile başlayın.

## Docker ile çalıştırma

Compose içeren [Docker](https://docs.docker.com/get-docker/) gerekir. Proje klasöründe:

```sh
docker compose up --build
```

Ardından <http://localhost:3000> adresini açın.

## Geliştirme için çalıştırma

Node.js 24 veya üstü ve [pnpm](https://pnpm.io/installation) 12 gerekir.

```sh
pnpm install
pnpm dev
```

## Bilinen sınırlar

- **Projeler tek bir tarayıcıda durur.** Tarayıcı verileri silinirse projeler de silinir. Önemli projeleri JSON olarak
  dışa aktarın.
- **İçe aktarma tabloları kapsar.** Tetikleyiciler, görünümler, işlevler ve veriler alınmaz; kısıtlamalar yeni adlar
  alır. İnceleme ekranı bunların hepsini listeler.
- **CHECK kuralları ve varsayılan değerler metin olarak saklanır.** İçlerindeki hatalar bulunmaz; bir sütunu yeniden
  adlandırmak veya silmek, ondan söz eden kuralları güncellemez.
- **SchemaPilot veritabanına bağlanmaz ve SQL çalıştırmaz.** Var olan bir veritabanını değiştiren betikler de üretmez.

Ortam değişkenleri, asistanın kurulumu ve yol haritası için [İngilizce README](README.md) dosyasına, katkıda bulunmak
için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bakın.

## Geliştiren

**coderpsycho**: [GitHub](https://github.com/coderpsycho81) · [LinkedIn](https://www.linkedin.com/in/abd%C3%BClkerimboztepe/)

## Lisans

[MIT](LICENSE)
