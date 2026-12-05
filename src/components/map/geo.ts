/**
 * Leaflet'e bağımlılığı OLMAYAN coğrafi yardımcılar.
 *
 * Bu ayrım bilinçli: `markers.ts` Leaflet import eder. Leaflet'i sunucu
 * bundle'ına sokmamak için saf matematik burada durur ve `index.ts` yalnızca
 * bu modülü dışa açar — server component'ler `@/components/map` üzerinden
 * mesafe biçimlendirme kullanabilir.
 */

/**
 * Okunabilir mesafe etiketi: `12 m`, `1.4 km`. Geçersiz girşte `null`.
 * Oyuncu uzaklıklarını gösterirken tekrar tekrar `toFixed` yazmamak için.
 */
export function formatMeters(meters: number | null | undefined): string | null {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return null;
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * İki koordinat arasındaki mesafe (metre), haversine.
 * Lobi ekranında "Avcı sana 240 m mesafede" gibi gösterimler için kullanılır.
 */
export function distanceInMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
