/**
 * Harita bileşenlerinin ortak tipleri.
 *
 * Bir oyuncu markörü yalnızca bir "rol" (Hunter / Runner) taşır; görsel kimlik
 * (renk / etiket) tek yerde `PLAYER_ROLES` içinde tanımlıdır.
 */

export type PlayerRole = "hunter" | "runner";

/** Haritada gösterilen bir oyuncu. */
export interface MapPlayer {
  /** Harita üzerinde eşsiz anahtar. */
  id: string;
  role: PlayerRole;
  /** WGS84 enlemi (derece). */
  lat: number;
  /** WGS84 boylamı (derece). */
  lng: number;
  /** GPS doğruluğu (metre). `watchPosition.coords.accuracy`. */
  accuracy?: number;
  /** Etiket; verilmezse rol adı kullanılır. */
  name?: string;
  /** Son konum güncellemesinin epoch zaman damgası (ms). */
  timestamp?: number;
  /** Ekrana yazdırılabilir hız (m/sn). */
  speed?: number | null;
}

export interface RoleVisual {
  /** İşaretçi dolgu rengi. */
  color: string;
  /** İşaretçi kontur / gölge rengi. */
  ring: string;
  /** Varsayılan etiket. */
  label: string;
}

/**
 * Avcı kırmızı, Kaçak mavi. Renkler WCAG AA kontrastına uygun olsun diye
 * koyu zeminde de okunur tonlardan seçildi; `--mh-hunter` / `--mh-runner`
 * değişkenleri `globals.css` içinde de tanımlıdır.
 */
export const PLAYER_ROLES: Record<PlayerRole, RoleVisual> = {
  hunter: { color: "#dc2626", ring: "#7f1d1d", label: "Avcı" },
  runner: { color: "#2563eb", ring: "#1e3a8a", label: "Kaçak" },
};

/** Başlangıç / fallback konumu: İstanbul (Kadıköy sahil hattı). */
export const DEFAULT_CENTER: [number, number] = [40.9878, 29.0304];

/** GPS kapalıyken veya lobi yakınlarda kurulurken kullanılan zoom seviyesi. */
export const DEFAULT_ZOOM = 15;
