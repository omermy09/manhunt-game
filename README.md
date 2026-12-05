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

- `src/app` — App Router sayfaları ve düzenleri (`/map` canlı harita demosu)
- `src/components/map` — harita bileşenleri (Leaflet / react-leaflet)
- `src/components/lobby` — lobi bileşenleri

## Canlı Harita

`src/components/map` altında Leaflet + OpenStreetMap tabanlı canlı harita var:

```tsx
// Server component: yalnızca dinamik sarmalayıcıyı import et.
import { LiveMapDynamic } from "@/components/map";

<LiveMapDynamic players={players} role="runner" height="100dvh" />;
```

- `LiveMapDynamic` — `next/dynamic` + `ssr: false` sarmalayıcı. Yapraklar ve
  sayfalar **bunu** kullanır; `LiveMap` doğrudan import edilirse Leaflet sunucu
  bundle'ına girer ve `window is not defined` hatası geri gelir.
- `LiveMap` — OSM karoları, GPS doğruluk çemberi, Avcı (kırmızı) / Kaçak (mavi)
  işaretçileri, takip modu, oyuncu listesi ve yörünge çizimi.
- `useGeolocation` — `navigator.geolocation.watchPosition` sarmalayıcısı; izin,
  zaman aşımı ve "sinyal yok" durumlarını ayrıştırır, iOS'ta arka plana alınıp
  geri dönüldüğünde aboneliği yeniler.
- `markers.ts` — saf CSS `divIcon` işaretçileri (oyuncu adları `escapeHtml` ile
  kaçırılır); `geo.ts` — Leaflet'e bağımlı olmayan `distanceInMeters` (haversine)
  ve `formatMeters`. Leaflet'i sunucu bundle'ına sokmamak için barrel (`index.ts`)
  yalnızca `geo.ts`'i dışa açar.

Harita `100dvh` + `env(safe-area-inset-*)` ile mobil ekranlara göre boyutlanır;
`layout.tsx` içindeki `viewport.viewportFit = "cover"` iOS safe-area
değerlerinin okunabilmesi için gereklidir. Konum HTTPS (ya da `localhost`)
üzerinden ve kullanıcının izin onayıyla alınır.
- `src/app` — App Router sayfaları ve düzenleri
- `src/app/lobby` — lobi ekranı (`/lobby`): oda kurma, kodla katılma, oyuncu listesi
- `src/app/api/game` — oyun durum uç noktası (konum güncelleme/çekme, yakalama)
- `src/lib/game-engine.ts` — oyun durum makinesi, Haversine mesafe ve oda kaydı
- `src/components/map` — harita bileşenleri (Leaflet / react-leaflet)
- `src/components/lobby` — lobi bileşenleri
- `src/types` — `Player`, `Room` ve oyun ayarları tipleri

## Lobi

`/lobby` adresi, gerçek zamanlı katman bağlanana kadar sahte (istemci tarafı)
oda durumuyla çalışır; böylece arayüz tarayıcıda denenabilir.

- **Oda oluştur** — ad, oda adı, Avcı/Kaçak rolü, oyun süresi ve alan yarıçapı
- **Kodla katıl** — 6 haneli oda kodu; 5 haneli kod "Oda bulunamadı" hatasını gösterir

## Oyun Döngüsü

`src/lib/game-engine.ts` tur yaşam döngüsünü `waiting → hiding → hunting → finished`
aşamalarıyla yönetir; aşama geçişleri `phaseEndsAt` üzerinden saate göre otomatik olur.
`distanceMeters()` Haversine formülüyle iki koordinat arası mesafeyi **metre** cinsinden,
`isWithinCatchRadius()` ise yakalama (ebeleme) yarıçapı kontrolünü yapar.

## Oyun API'si

Tüm yazma işlemleri tek uç noktadan geçer, kararlar sunucuda hesaplanır:

```bash
# odaya katıl
curl -X POST localhost:3000/api/game -H 'Content-Type: application/json' \
  -d '{"action":"join","playerId":"p1","role":"hider"}'

# turu başlat (saklanma süresi)
curl -X POST localhost:3000/api/game -H 'Content-Type: application/json' \
  -d '{"action":"start"}'

# konum gönder
curl -X POST localhost:3000/api/game -H 'Content-Type: application/json' \
  -d '{"action":"position","playerId":"p1","position":{"lat":41.0,"lng":29.0}}'

# yakalama dene
curl -X POST localhost:3000/api/game -H 'Content-Type: application/json' \
  -d '{"action":"catch","hunterId":"p2","hiderId":"p1"}'

# durumu çek
curl 'localhost:3000/api/game?room=default'
```

Oda durumu şimdilik bellek içindedir (`globalThis` üzerinde); sunucusuz dağıtımda veya
birden çok örnekte kalıcı bir veri katmanıyla (Redis/Postgres) değiştirilmelidir.

## Üretim

```bash
npm run build
npm start
```

## Kullanılan Paketler

Next.js, React, Tailwind CSS, Leaflet ve react-leaflet.
