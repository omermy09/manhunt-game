/**
 * Oyun motoru — saf (sağ tarafa bağımlılığı olmayan) oyun kuralları:
 *   1. Oyun durum makinesi (bekleme → saklanma → av → bitiş)
 *   2. Haversine ile metre cinsinden mesafe ve yakalama (ebeleme) yarıçapı kontrolü
 *   3. Sunucu tarafında tutulan oda (room) kaydı — çoklu oyuncu için
 *
 * NOT: Oda kaydı bellek içidir (in-memory). Tek bir sunucu sürecinde geçerlidir;
 * sunucu yoklama (serverless) veya birden çok örnekte çalışırken kalıcı bir
 * veri katmanıyla (Redis / Postgres vb.) değiştirilmelidir. Arayüz aynı kalır.
 */

/** Oyunun yaşam döngüsü aşamaları. */
export type GamePhase =
  /** bekleme — oyuncular lobide, tur henüz başlamadı */
  | "waiting"
  /** saklanma süresi — kaçanlar konum alır, avcılar bekler */
  | "hiding"
  /** av başlangıcı — avcılar serbest, yakalama yapılabilir */
  | "hunting"
  /** bitiş — süre doldu ya da tüm kaçanlar yakalandı */
  | "finished";

/** Oyuncunun takımı. */
export type PlayerRole = "hider" | "hunter";

/** Kazanan takım. */
export type Winner = "hiders" | "hunters";

/** Coğrafi koordinat (WGS84, ondalık derece). */
export interface Coordinate {
  /** Enlem, -90 … 90 */
  lat: number;
  /** Boylam, -180 … 180 */
  lng: number;
}

/** Bir oyuncunun sunucudaki durumu. */
export interface Player {
  id: string;
  role: PlayerRole;
  /** Oyuncu henüz konum bildirmediyse null. */
  position: Coordinate | null;
  caught: boolean;
  /** Yakalandığı an (ms); yakalanmadıysa null. */
  caughtAt: number | null;
  /** Son konum güncellemesinin zamanı (ms). */
  lastSeenAt: number;
}

/** Tur kuralları. */
export interface GameRules {
  /** Saklanma süresi (ms). */
  hideDurationMs: number;
  /** Av süresi (ms). */
  huntDurationMs: number;
  /** Yakalama/ebeleme yarıçapı (metre). */
  catchRadiusMeters: number;
}

/** Bir odanın tam durumu. */
export interface GameState {
  id: string;
  phase: GamePhase;
  /** Geçerli aşamanın başladığı an (ms). */
  phaseStartedAt: number;
  /** Geçerli aşamanın bitmesi beklenen an (ms); bekleme/bitişte null. */
  phaseEndsAt: number | null;
  rules: GameRules;
  players: Player[];
  winner: Winner | null;
  finishedAt: number | null;
  createdAt: number;
}

export const DEFAULT_RULES: GameRules = {
  hideDurationMs: 2 * 60 * 1000,
  huntDurationMs: 15 * 60 * 1000,
  catchRadiusMeters: 25,
};

/** Dünya'nın ortalama yarıçapı (metre) — IUGG ortogonal yarıçapı. */
export const EARTH_RADIUS_METERS = 6_371_008.8;

const MIN_CATCH_RADIUS_M = 1;
const MAX_CATCH_RADIUS_M = 1_000;

/** Dereceyi radyana çevirir. */
function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Sonlular mı diye bakar (NaN / Infinity / tip karışması kontrolü). */
function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Enlem/boylam aralıkta ve sayı mı? */
export function isValidCoordinate(value: unknown): value is Coordinate {
  if (typeof value !== "object" || value === null) return false;
  const { lat, lng } = value as Record<string, unknown>;
  return (
    isFiniteNumber(lat) &&
    isFiniteNumber(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Haversine formülüyle iki koordinat arası büyük çember (great-circle)
 * mesafesini METRE cinsinden döndürür.
 *
 * Yeryüzü eğriliğini hesaba katar; oyun yarıçapları (metrelerce) için
 * hatası ihmal edilebilir düzeydedir.
 */
export function distanceMeters(a: Coordinate, b: Coordinate): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  // h, kayan nokta nedeniyle 0-1 aralığından biraz taşabilir; kırp.
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Yakalama (ebeleme) kontrolü: `hunterPosition`, `radiusMeters` yarıçapı
 * içinde mi? Yarıçap geçersizse (pozitif/sınırlı değil) daima false döner.
 */
export function isWithinCatchRadius(
  hunterPosition: Coordinate | null,
  targetPosition: Coordinate | null,
  radiusMeters: number,
): boolean {
  if (!hunterPosition || !targetPosition) return false;
  if (!isFiniteNumber(radiusMeters) || radiusMeters <= 0) return false;
  return distanceMeters(hunterPosition, targetPosition) <= radiusMeters;
}

/** Kuralları doğrular; sorun varsa Türkçe hata mesajı döndürür. */
export function validateRules(rules: Partial<GameRules>): string | null {
  const { hideDurationMs, huntDurationMs, catchRadiusMeters } = rules;
  if (hideDurationMs !== undefined && (!isFiniteNumber(hideDurationMs) || hideDurationMs < 1_000))
    return "hideDurationMs en az 1000 ms olmalı.";
  if (huntDurationMs !== undefined && (!isFiniteNumber(huntDurationMs) || huntDurationMs < 1_000))
    return "huntDurationMs en az 1000 ms olmalı.";
  if (
    catchRadiusMeters !== undefined &&
    (!isFiniteNumber(catchRadiusMeters) ||
      catchRadiusMeters < MIN_CATCH_RADIUS_M ||
      catchRadiusMeters > MAX_CATCH_RADIUS_M)
  )
    return `catchRadiusMeters ${MIN_CATCH_RADIUS_M}–${MAX_CATCH_RADIUS_M} metre arasında olmalı.`;
  return null;
}

/** Yeni, boş bir oda (bekleme aşamasında) oluşturur. */
export function createGame(id: string, rules: Partial<GameRules> = {}): GameState {
  const problem = validateRules(rules);
  if (problem) throw new Error(problem);

  const now = Date.now();
  return {
    id,
    phase: "waiting",
    phaseStartedAt: now,
    phaseEndsAt: null,
    rules: { ...DEFAULT_RULES, ...rules },
    players: [],
    winner: null,
    finishedAt: null,
    createdAt: now,
  };
}

/** Odadaki oyuncuyu rolüyle ekler ya da mevcut kaydın rolünü günceller. */
export function joinPlayer(game: GameState, playerId: string, role: PlayerRole): Player {
  const existing = game.players.find((p) => p.id === playerId);
  if (existing) return existing;

  if (game.phase !== "waiting") {
    throw new Error("Tur başladığı için odaya oyuncu eklenemiyor.");
  }

  const player: Player = {
    id: playerId,
    role,
    position: null,
    caught: false,
    caughtAt: null,
    lastSeenAt: Date.now(),
  };
  game.players.push(player);
  return player;
}

/**
 * Bekleme aşamasını bitirip SAKLANMA süresini başlatır.
 * En az bir kaçan ve bir avcı olmalıdır.
 */
export function startRound(game: GameState, now: number = Date.now()): GameState {
  if (game.phase !== "waiting") {
    throw new Error(`Tur yalnızca bekleme aşamasında başlatılabilir (şu an: ${game.phase}).`);
  }
  const hiders = game.players.filter((p) => p.role === "hider").length;
  const hunters = game.players.filter((p) => p.role === "hunter").length;
  if (hiders === 0 || hunters === 0) {
    throw new Error("Tur başlamak için en az bir kaçan ve bir avcı gerekli.");
  }

  game.phase = "hiding";
  game.phaseStartedAt = now;
  game.phaseEndsAt = now + game.rules.hideDurationMs;
  return game;
}

/** Saklanma bitip av aşamasına geçilir. */
function beginHunting(game: GameState, now: number): GameState {
  game.phase = "hunting";
  game.phaseStartedAt = now;
  game.phaseEndsAt = now + game.rules.huntDurationMs;
  return game;
}

/** Turu bitirir ve kazananı belirler. */
function finishGame(game: GameState, now: number): GameState {
  game.phase = "finished";
  game.phaseStartedAt = now;
  game.phaseEndsAt = null;
  game.finishedAt = now;

  const hiders = game.players.filter((p) => p.role === "hider");
  const anyEscaped = hiders.some((p) => !p.caught);
  game.winner = anyEscaped ? "hiders" : "hunters";
  return game;
}

/**
 * Zamanı ilerletir ve süresi dolan aşamaları otomatik geçirir
 * (hiding → hunting → finished). İsteğe bağlı çağrılır; istemci
 * durum istediğinde sunucu bunu kendisi yapar.
 *
 * Aşama geçişi olmazsa aynı (değiştirilmemiş) durum döner.
 */
export function advanceClock(game: GameState, now: number = Date.now()): GameState {
  if (game.phase === "waiting" || game.phase === "finished") return game;

  const deadline = game.phaseEndsAt;
  if (deadline !== null && now >= deadline) {
    return game.phase === "hiding" ? beginHunting(game, now) : finishGame(game, now);
  }

  // Av aşaması, tüm kaçanlar yakalanırsa sürenin dolmasını beklemeden biter.
  if (game.phase === "hunting") {
    const hiders = game.players.filter((p) => p.role === "hider");
    if (hiders.length > 0 && hiders.every((p) => p.caught)) {
      return finishGame(game, now);
    }
  }

  return game;
}

/**
 * Bir oyuncunun konumunu günceller.
 * Avcılar yalnızca AV aşamasında hareket edebilir; kaçanlar her aşamada
 * (saklanırken yer değiştirmek serbesttir) konum bildirebilir.
 */
export function updatePosition(
  game: GameState,
  playerId: string,
  position: Coordinate,
  now: number = Date.now(),
): Player {
  const player = game.players.find((p) => p.id === playerId);
  if (!player) throw new Error(`Oyuncu bulunamadı: ${playerId}`);
  if (!isValidCoordinate(position)) throw new Error("Geçersiz koordinat.");
  if (player.caught) throw new Error("Yakalanan oyuncu konum güncelleyemez.");
  if (game.phase === "finished") throw new Error("Tur bitti, konum güncellenemez.");
  if (game.phase === "hiding" && player.role === "hunter") {
    throw new Error("Avcılar saklanma süresinde hareket edemez.");
  }

  player.position = { lat: position.lat, lng: position.lng };
  player.lastSeenAt = now;
  return player;
}

/** Bir yakalama girişiminin sonucu. */
export interface CatchResult {
  /** Girişim gerçekten yakalama ile sonuçlandı mı? */
  caught: boolean;
  /** Avcı ile hedef arası mesafe (metre); konumlardan biri eksikse null. */
  distanceMeters: number | null;
  /** Sonucunun gerekçesi (istemciye gösterilebilir). */
  reason: string;
}

/**
 * Sunucu yetkili (server-authoritative) yakalama denemesi: mesafe Haversine
 * ile hesaplanır ve yakalama yarıçapıyla karşılaştırılır. Yakalama yalnızca
 * AV aşamasında geçerlidir.
 */
export function attemptCatch(
  game: GameState,
  hunterId: string,
  hiderId: string,
  now: number = Date.now(),
): CatchResult {
  const hunter = game.players.find((p) => p.id === hunterId);
  const hider = game.players.find((p) => p.id === hiderId);

  if (!hunter || hunter.role !== "hunter") return { caught: false, distanceMeters: null, reason: "Avcı bulunamadı." };
  if (!hider || hider.role !== "hider") return { caught: false, distanceMeters: null, reason: "Hedef oyuncu kaçan değil." };
  if (game.phase !== "hunting") return { caught: false, distanceMeters: null, reason: "Yakalama yalnızca av aşamasında yapılabilir." };
  if (hider.caught) return { caught: false, distanceMeters: null, reason: "Hedef zaten yakalanmış." };
  if (!hunter.position) return { caught: false, distanceMeters: null, reason: "Avcının konumu bilinmiyor." };
  if (!hider.position) return { caught: false, distanceMeters: null, reason: "Hedefin konumu bilinmiyor." };

  const distance = distanceMeters(hunter.position, hider.position);
  if (isWithinCatchRadius(hunter.position, hider.position, game.rules.catchRadiusMeters)) {
    hider.caught = true;
    hider.caughtAt = now;
    return {
      caught: true,
      distanceMeters: distance,
      reason: `${distance.toFixed(1)} m — yakalandı.`,
    };
  }

  return {
    caught: false,
    distanceMeters: distance,
    reason: `${distance.toFixed(1)} m — yarıçapın (${game.rules.catchRadiusMeters} m) dışında.`,
  };
}

/** Geçerli aşamanın bitmesine kalan süre (ms); sonsuz aşamalarda null. */
export function phaseRemainingMs(game: GameState, now: number = Date.now()): number | null {
  if (game.phaseEndsAt === null) return null;
  return Math.max(0, game.phaseEndsAt - now);
}

/** İstemciye gönderilecek, hesaplanmış alanları içeren oda özeti. */
export interface GameSnapshot extends GameState {
  /** Aşamanın bitmesine kalan süre (ms). */
  remainingMs: number | null;
  /** Hâlâ yakalanmamış kaçan sayısı. */
  hidersRemaining: number;
}

/** Durumun kopyasını, istemcinin ihtiyaç duyduğu türetilmiş alanlarla döndürür. */
export function snapshot(game: GameState, now: number = Date.now()): GameSnapshot {
  return {
    ...game,
    players: game.players.map((p) => ({ ...p, position: p.position ? { ...p.position } : null })),
    rules: { ...game.rules },
    remainingMs: phaseRemainingMs(game, now),
    hidersRemaining: game.players.filter((p) => p.role === "hider" && !p.caught).length,
  };
}

/* -------------------------------------------------------------------------- */
/* Bellek içi oda kaydı                                                        */
/* -------------------------------------------------------------------------- */

const GLOBAL_KEY = "__manhuntGameRooms__";

/**
 * Geliştirme modunda modül yeniden yüklendiğinde odaların kaybolmaması için
 * kayıt globalThis üzerinde tutulur.
 */
function roomRegistry(): Map<string, GameState> {
  const g = globalThis as typeof globalThis & { [GLOBAL_KEY]?: Map<string, GameState> };
  if (!g[GLOBAL_KEY]) g[GLOBAL_KEY] = new Map<string, GameState>();
  return g[GLOBAL_KEY];
}

/** Odayı bulur ya da oluşturur. */
export function getOrCreateGame(id: string, rules: Partial<GameRules> = {}): GameState {
  const rooms = roomRegistry();
  const existing = rooms.get(id);
  if (existing) return existing;
  const created = createGame(id, rules);
  rooms.set(id, created);
  return created;
}

/** Odayı getirir; yoksa undefined. Saat ilertilmiş (advanceClock) halde döner. */
export function getGame(id: string, now: number = Date.now()): GameState | undefined {
  const room = roomRegistry().get(id);
  return room ? advanceClock(room, now) : undefined;
}
