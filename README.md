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

## Üretim

```bash
npm run build
npm start
```

## Kullanılan Paketler

Next.js, React, Tailwind CSS, Leaflet ve react-leaflet.
