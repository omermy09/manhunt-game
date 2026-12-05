/**
 * Oyuncu, oda ve oyun ayarlarına ait ortak tipler.
 *
 * Şimdilik sadece arayüz (lobi) bileşenleri tarafından kullanılıyor;
 * gerçek zamanlı oda senkronizasyonu (WebSocket / WebRTC) eklenince
 * aynı tipler ağ protokolünde de referans olacak şekilde tutuluyor.
 */

/** Oyuncunun takımı: Avcılar kaçakları yakalar, Kaçaklar yakalanmamaya çalışır. */
export type PlayerRole = "hunter" | "escapee";

/** Oda içindeki oyuncunun lobideki hazırlık durumu. */
export type PlayerStatus = "ready" | "not-ready" | "left";

/** Odanın genel durumu. */
export type RoomStatus = "lobby" | "countdown" | "playing" | "finished";

/** Oyuncu adının kabul edilebilir uzunluk aralığı. */
export const PLAYER_NAME_MIN_LENGTH = 2;
export const PLAYER_NAME_MAX_LENGTH = 16;

/** Oda kodunun karakter sayısı (ör. "K4RT3S"). */
export const ROOM_CODE_LENGTH = 6;

/** Bir odada bulunabilecek en fazla oyuncu sayısı. */
export const MAX_PLAYERS = 12;

/**
 * Girilebilir oda kodu karakterleri: kullanıcı her harf ve rakamı yazabilmeli,
 * aksi halde yapıştırılan bir kod sessizce kısalır ve "oda bulunamadı" gibi
 * anlaşılması zor hatalara yol açar.
 */
export const ROOM_CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/**
 * Üretilen kodlarda kullanılan alt küme.
 * Telaffuz/yazım karışıklığını önlemek için 0-O ve 1-I-L dışarıda bırakıldı;
 * bu yüzden elle girilen kodlar bu alt kümeye uymak zorunda değil.
 */
export const GENERATABLE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Bir oyuncu. */
export interface Player {
  /** İstemci tarafında üretilen benzersiz kimlik. */
  id: string;
  /** Ekranda gösterilen ad. */
  name: string;
  /** Seçilen takım; lobi bitene kadar `null` olabilir. */
  role: PlayerRole | null;
  status: PlayerStatus;
  /** Lobideki sıra numarası (1'den başlar). */
  slot: number;
  /** Odayı kuran kişi; ayarları ve oyun başlatmayı yalnızca bu oyuncu yapabilir. */
  isHost?: boolean;
  /** true ise bu oyuncu bu cihazı kullanan kişidir. */
  isSelf?: boolean;
}

/** Oda kurulurken seçilen oyun kuralları. */
export interface RoomSettings {
  /** Oyun süresi (dakika). */
  durationMinutes: number;
  /** Oyun alanının yarıçapı (metre). */
  areaRadiusMeters: number;
  /** Avcı / Kaçak sayısı; `null` ise katılıma göre otomatik belirlenir. */
  hunterCount: number | null;
}

/** Tam oda durumu. */
export interface Room {
  /** 6 haneli, elle girilebilir oda kodu. */
  code: string;
  /** Oyuncular tarafından görülen ad. */
  name: string;
  /**
   * Odayı kuran oyuncunun kimliği — tek doğruluk kaynağı burasıdır.
   * Oyuncular üzerindeki `isHost` alanı bu değerden türetilir (UI hızlıca
   * erişebilsin diye), elle ayrı ayrı güncellenmez.
   */
  hostId: string;
  status: RoomStatus;
  players: Player[];
  settings: RoomSettings;
  /** Oda oluşturma anı (epoch ms). */
  createdAt: number;
}

/** Oyun süresi için seçilebilir dakikalar. */
export const DURATION_OPTIONS: readonly number[] = [10, 15, 20, 30, 45, 60];

/** Oyun alanı yarıçapı için seçilebilir metre değerleri. */
export const RADIUS_OPTIONS: readonly number[] = [100, 200, 300, 500, 750, 1000];

/** Yeni bir oda için varsayılan ayarlar. */
export const DEFAULT_SETTINGS: RoomSettings = {
  durationMinutes: 20,
  areaRadiusMeters: 300,
  hunterCount: null,
};

/** Rolün ekrandaki görünen adı ve kısa açıklaması. */
export const ROLE_META: Record<
  PlayerRole,
  { label: string; description: string }
> = {
  hunter: {
    label: "Avcı",
    description: "Kaçakları yakala",
  },
  escapee: {
    label: "Kaçak",
    description: "Süre bitene kadar kaç",
  },
};

/** Oda kodu biçimini doğrular: tam 6 karakter, alfabetede geçmeli. */
export function isValidRoomCode(code: string): boolean {
  if (code.length !== ROOM_CODE_LENGTH) return false;
  return code
    .toUpperCase()
    .split("")
    .every((char) => ROOM_CODE_ALPHABET.includes(char));
}

/** Girdiyi oda kodu biçimine getirir (büyük harfe çevirir, boşluk/tire gibi karakterleri atar). */
export function normalizeRoomCode(input: string): string {
  return input
    .toUpperCase()
    .split("")
    .filter((char) => ROOM_CODE_ALPHABET.includes(char))
    .slice(0, ROOM_CODE_LENGTH)
    .join("");
}

/** Rastgele, okunması ve telefonla söylenmesi kolay bir 6 haneli oda kodu üretir. */
export function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const index = Math.floor(Math.random() * GENERATABLE_CODE_ALPHABET.length);
    code += GENERATABLE_CODE_ALPHABET[index];
  }
  return code;
}

/**
 * Oyuncu adını doğrular.
 * @returns Hata mesajı ya da sorun yoksa `null`.
 */
export function validatePlayerName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < PLAYER_NAME_MIN_LENGTH) {
    return `Ad en az ${PLAYER_NAME_MIN_LENGTH} karakter olmalı.`;
  }
  if (trimmed.length > PLAYER_NAME_MAX_LENGTH) {
    return `Ad en fazla ${PLAYER_NAME_MAX_LENGTH} karakter olabilir.`;
  }
  return null;
}

/** Takımdaki oyuncu sayısını döndürür (rolü olmayanlar sayılmaz). */
export function countByRole(players: Player[], role: PlayerRole): number {
  return players.filter((player) => player.role === role).length;
}

/** Ayarları etiket metnine çevirir (ör. "20 dk • 300 m"). */
export function formatSettings(settings: RoomSettings): string {
  return `${settings.durationMinutes} dk • ${settings.areaRadiusMeters} m`;
}
