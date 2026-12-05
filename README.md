# manhunt-game

Temel [Next.js](https://nextjs.org) iskeleti (App Router, TypeScript, Tailwind CSS).

## Geliştirmeye Başlama

Geliştirme sunucusunu başlatmak için:

```bash
npm install
npm run dev
```

Tarayıcında [http://localhost:3000](http://localhost:3000) adresini aç ve sayfayı yenileyerek sonucu gör.

## Dizin Yapısı

- `src/app` — App Router sayfaları ve düzenleri
- `src/app/lobby` — lobi ekranı (`/lobby`): oda kurma, kodla katılma, oyuncu listesi
- `src/components/map` — harita bileşenleri (Leaflet / react-leaflet)
- `src/components/lobby` — lobi bileşenleri
- `src/types` — `Player`, `Room` ve oyun ayarları tipleri

## Lobi

`/lobby` adresi, gerçek zamanlı katman bağlanana kadar sahte (istemci tarafı)
oda durumuyla çalışır; böylece arayüz tarayıcıda denenabilir.

- **Oda oluştur** — ad, oda adı, Avcı/Kaçak rolü, oyun süresi ve alan yarıçapı
- **Kodla katıl** — 6 haneli oda kodu; 5 haneli kod "Oda bulunamadı" hatasını gösterir

## Üretim

```bash
npm run build
npm start
```

## Kullanılan Paketler

Next.js, React, Tailwind CSS, Leaflet ve react-leaflet.
