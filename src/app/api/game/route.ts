import { NextResponse, type NextRequest } from "next/server";
import {
  attemptCatch,
  getGame,
  getOrCreateGame,
  joinPlayer,
  snapshot,
  startRound,
  updatePosition,
  isValidCoordinate,
  type Coordinate,
  type GameSnapshot,
  type PlayerRole,
} from "@/lib/game-engine";

/**
 * Çoklu oyunculu oyun durum uç noktası.
 *
 *   GET  /api/game?room=<id>                  → oda durumu (konumlar + kalan süre)
 *   POST /api/game  { action, ... }           → join | start | position | catch
 *
 * Tüm kararlar (mesafe, yakalama, aşama geçişi) sunucuda hesaplanır;
 * istemci konum ve niyet bildirir, sonucu sunucu söyler.
 *
 * NOT: Oda durumu bellek içindedir; sunucusuz (serverless) dağıtımda veya
 * birden çok örnekte kalıcı bir veri katmanı gerekir (bkz. game-engine.ts).
 */

// NOT: `dynamic` / `runtime` segment ayarları next.config.ts içindeki
// `cacheComponents: true` ile uyumsuz olduğundan bilinçli olarak kullanılmadı.
// Her iki uç nokta da istek nesnesine (searchParams / gövde) bağımlı olduğu için
// Next bunları zaten istek başına çalıştırır; yanıtlar güncel saate göre üretilir.

const DEFAULT_ROOM = "default";

/** Odanın güncel durumunu döndürür. */
function withState(state: GameSnapshot, status = 200) {
  return NextResponse.json({ ok: true, state }, { status });
}

function badRequest(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

/** Beklenmedik hataları 4xx/5xx ayrımıyla JSON'a çevirir. */
function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "Beklenmeyen hata.";
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}

export async function GET(request: NextRequest) {
  const roomId = request.nextUrl.searchParams.get("room") || DEFAULT_ROOM;

  const game = getGame(roomId);
  if (!game) {
    return badRequest(`Oda bulunamadı: ${roomId}. Önce "join" ile katılın.`, 404);
  }

  return withState(snapshot(game));
}

interface JoinAction {
  action: "join";
  playerId: string;
  role: PlayerRole;
}

interface StartAction {
  action: "start";
}

interface PositionAction {
  action: "position";
  playerId: string;
  position: Coordinate;
}

interface CatchAction {
  action: "catch";
  hunterId: string;
  hiderId: string;
}

type Action = JoinAction | StartAction | PositionAction | CatchAction;

function readRoomId(body: Record<string, unknown>): string {
  return typeof body.room === "string" && body.room.trim() !== ""
    ? body.room.trim()
    : DEFAULT_ROOM;
}

function readId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > 128) return null;
  return trimmed;
}

/** POST /api/game — oyunun tek yazma uç noktası (aksiyon alanıyla ayrılır). */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null) return badRequest("Gövde bir JSON nesnesi olmalı.");
    body = parsed as Record<string, unknown>;
  } catch {
    return badRequest("Geçersiz JSON gövdesi.");
  }

  const action = body.action;
  const game = getGame(readRoomId(body));

  // join odayı yoksa oluşturur; diğer aksiyonlar var olan oda ister.
  if (action !== "join" && !game) {
    return badRequest("Oda bulunamadı. Önce \"join\" ile katılın.", 404);
  }

  try {
    switch (action) {
      case "join": {
        const target: JoinAction = {
          action: "join",
          playerId: readId(body.playerId) ?? "",
          role: body.role === "hunter" ? "hunter" : "hider",
        };
        if (!target.playerId) return badRequest("playerId zorunludur.");

        let room: ReturnType<typeof getOrCreateGame>;
        try {
          room = getOrCreateGame(readRoomId(body), readRules(body));
          joinPlayer(room, target.playerId, target.role);
        } catch (error) {
          return badRequest(
            error instanceof Error ? error.message : "Oyuncu odaya katılamadı.",
          );
        }
        return withState(snapshot(room));
      }

      case "start": {
        if (!game) return badRequest("Oda bulunamadı.", 404);
        startRound(game);
        return withState(snapshot(game));
      }

      case "position": {
        if (!game) return badRequest("Oda bulunamadı.", 404);
        const playerId = readId(body.playerId);
        if (!playerId) return badRequest("playerId zorunludur.");
        if (!isValidCoordinate(body.position)) {
          return badRequest("position { lat, lng } olmalı; lat -90…90, lng -180…180.");
        }
        updatePosition(game, playerId, body.position);
        return withState(snapshot(game));
      }

      case "catch": {
        if (!game) return badRequest("Oda bulunamadı.", 404);
        const hunterId = readId(body.hunterId);
        const hiderId = readId(body.hiderId);
        if (!hunterId || !hiderId) return badRequest("hunterId ve hiderId zorunludur.");

        const result = attemptCatch(game, hunterId, hiderId);
        return NextResponse.json({ ok: true, result, state: snapshot(game) });
      }

      default: {
        const _exhaustive: never = action as never;
        void _exhaustive;
        return badRequest(`Bilinmeyen aksiyon: ${String(action)}. Geçerli: join | start | position | catch.`);
      }
    }
  } catch (error) {
    return failure(error);
  }
}

/** İsteğe bağlı oda kuralları: { rules: { hideDurationMs, huntDurationMs, catchRadiusMeters } } */
function readRules(body: Record<string, unknown>) {
  const rules = body.rules;
  if (typeof rules !== "object" || rules === null) return {};
  return rules as Parameters<typeof getOrCreateGame>[1];
}

/** Kullanılan eylem tipi — dışa dönük tip referansı için. */
export type { Action as GameAction };
