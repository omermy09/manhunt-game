"use client";

/**
 * Lobi bileşenlerinin elle denenebilmesi için yerel (istemci tarafı) durum.
 *
 * Amaç: arayüzü tarayıcıda çalışırken görmek. Oda verisi `useState` içinde
 * tutuluyor; hiçbir yere istek atılmıyor. Gerçek zamanlı oda katmanı
 * (WebSocket / WebRTC) geldiğinde bu sayfadaki sahte veri ve yardımcılar
 * yerini sunucu olaylarına bırakacak — bileşenlerin arayüzü değişmeyecek.
 *
 * Deneme: "Kodla katıl" sekmesinde 6 haneli herhangi bir kod odaya sokar
 * (ör. ABC123), 5 haneli kod "Oda bulunamadı" hatasını gösterir.
 */

import { useState } from "react";
import type { CreateRoomPayload } from "@/components/lobby/CreateRoomForm";
import type { JoinRoomPayload } from "@/components/lobby/JoinRoomForm";
import { LobbyScreen } from "@/components/lobby/LobbyScreen";
import type { Player, Room } from "@/types/game";
import { generateRoomCode, isValidRoomCode } from "@/types/game";

const SELF_ID = "self";

/** Simülasyonda odada görünecek sahte oyuncular. */
const FAKE_PLAYERS: Omit<Player, "slot">[] = [
  { id: "bot-1", name: "Deniz", role: "escapee", status: "ready" },
  { id: "bot-2", name: "Kerem", role: null, status: "not-ready" },
];

export default function LobbyPage() {
  const [room, setRoom] = useState<Room | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState("");

  function handleCreate(payload: CreateRoomPayload) {
    setPlayerName(payload.playerName);
    setRoom({
      code: generateRoomCode(),
      name: payload.roomName,
      hostId: SELF_ID,
      status: "lobby",
      settings: payload.settings,
      createdAt: Date.now(),
      players: withSlots([
        selfPlayer(payload.playerName, payload.role, { isHost: true }),
        ...FAKE_PLAYERS,
      ]),
    });
  }

  function handleJoin(payload: JoinRoomPayload) {
    // Sunucu yok: geçersiz kod, hata akışını görmek için kullanılıyor.
    if (!isValidRoomCode(payload.code)) {
      setJoinError("Oda bulunamadı. Kodu kontrol et.");
      return;
    }
    setJoinError(null);
    setPlayerName(payload.playerName);
    setRoom({
      code: payload.code,
      name: `Oda ${payload.code}`,
      hostId: "bot-1",
      status: "lobby",
      settings: { durationMinutes: 15, areaRadiusMeters: 500, hunterCount: null },
      createdAt: Date.now(),
      players: withSlots([
        { ...FAKE_PLAYERS[0], isHost: true },
        selfPlayer(payload.playerName, payload.role),
        FAKE_PLAYERS[1],
      ]),
    });
  }

  function patchSelf(patch: Partial<Player>) {
    setRoom((current) =>
      current
        ? {
            ...current,
            players: current.players.map((player) =>
              player.id === SELF_ID ? { ...player, ...patch } : player,
            ),
          }
        : current,
    );
  }

  return (
    <LobbyScreen
      room={room}
      defaultPlayerName={playerName}
      joinError={joinError}
      onCreateRoom={handleCreate}
      onJoinRoom={handleJoin}
      onRoleChange={(role) => patchSelf({ role })}
      onSettingsChange={(settings) =>
        setRoom((current) => (current ? { ...current, settings } : current))
      }
      onReadyToggle={(ready) => patchSelf({ status: ready ? "ready" : "not-ready" })}
      onStartGame={() =>
        setRoom((current) =>
          current ? { ...current, status: "countdown" } : current,
        )
      }
      onLeaveRoom={() => setRoom(null)}
    />
  );
}

function selfPlayer(
  name: string,
  role: Player["role"],
  options: { isHost?: boolean } = {},
): Omit<Player, "slot"> {
  return {
    id: SELF_ID,
    name,
    role,
    status: "not-ready",
    isSelf: true,
    isHost: options.isHost,
  };
}

/** Sıra numaralarını listeye göre yeniden verir. */
function withSlots(players: Array<Omit<Player, "slot">>): Player[] {
  return players.map((player, index) => ({ ...player, slot: index + 1 }));
}
