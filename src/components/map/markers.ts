import L from "leaflet";

import { PLAYER_ROLES, type MapPlayer, type PlayerRole } from "./types";

/**
 * Leaflet `divIcon` tabanlı işaretçiler.
 *
 * Neden `divIcon` ve neden `L.Icon.Default` (varsayılan PNG pin) değil:
 *  - Varsayılan pinler `marker-icon.png` gibi görece ağır görseller yükler ve
 *    renkleri rol ayrımına izin vermez.
 *  - Saf CSS ile çizilen `divIcon` hem iOS Safari hem Chrome/Android'de
 *    donanım hızlandırmalı çalışır, emoji/font bağımlılığı yoktur.
 *  - `crossOrigin` / `imagePath` yapılandırmaları gerekmez → SSR + dinamik
 *    import akışında daha az tuzak.
 *
 * Leaflet, `divIcon` HTML'ini kendisi enjekte eder; bu dosyada üretilen tüm
 * HTML sabit şablonlardan gelir. Oyuncu adı gibi dışarıdan gelen tek metin
 * `escapeHtml` ile kaçırılır (XSS yüzeyi bırakmamak için).
 */

// Saf yardımcılar (`formatMeters`, `distanceInMeters`) `./geo` içinde: Leaflet'i
// hiç çekmeyen o modül server tarafında da güvenle import edilebilir.

/** Kullanıcının (bu cihazdaki oyuncunun) işaretçisi için rol kimliği. */
const SELF_ROLE: PlayerRole = "runner";

const MARKER_SIZE = 34;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function markerHtml(role: PlayerRole, label: string, self: boolean): string {
  const visual = PLAYER_ROLES[role];
  // Etiket işaretçinin üstünde balon gibi durur; Leaflet'nin popup'ından
  // hafif olduğu için sürekli render'da tercih edilir.
  return `
    <span class="mh-marker__dot" style="--mh-marker-color:${visual.color};--mh-marker-ring:${visual.ring};"></span>
    ${self ? `<span class="mh-marker__pulse" style="--mh-marker-color:${visual.color};"></span>` : ""}
    <span class="mh-marker__label" style="--mh-marker-color:${visual.color};">${escapeHtml(label)}</span>
  `;
}

/** Diğer oyuncular (Avcı / Kaçak) için işaretçi ikonu. */
export function createPlayerIcon(player: Pick<MapPlayer, "id" | "role" | "name">): L.DivIcon {
  const label = player.name?.trim() || PLAYER_ROLES[player.role].label;
  return L.divIcon({
    className: `mh-marker mh-marker--${player.role}`,
    html: markerHtml(player.role, label, false),
    // Etiket üstte taşındığı için anchor noktası işaretçinin merkezi.
    iconSize: [MARKER_SIZE, MARKER_SIZE],
    iconAnchor: [MARKER_SIZE / 2, MARKER_SIZE / 2],
  });
}

/** Bu cihazdaki oyuncunun işaretçisi: ek olarak nabız (pulse) animasyonu çizer. */
export function createSelfIcon(role: PlayerRole = SELF_ROLE): L.DivIcon {
  return L.divIcon({
    className: "mh-marker mh-marker--self",
    html: markerHtml(role, "Sen", true),
    iconSize: [MARKER_SIZE, MARKER_SIZE],
    iconAnchor: [MARKER_SIZE / 2, MARKER_SIZE / 2],
  });
}
