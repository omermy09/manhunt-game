"use client";

import { useState } from "react";
import {
  MAX_PLAYERS,
  countByRole,
  formatSettings,
  type PlayerRole,
  type Room,
} from "@/types/game";
import { CreateRoomForm, type CreateRoomPayload } from "./CreateRoomForm";
import { JoinRoomForm, type JoinRoomPayload } from "./JoinRoomForm";
import { PlayerList } from "./PlayerList";
import { RoleSelector } from "./RoleSelector";
import { RoomCodeBadge } from "./RoomCodeBadge";
import { RoomSettings } from "./RoomSettings";
import { Button, Panel } from "./ui";

interface LobbyScreenProps {
  /** Sunucudan gelen oda durumu; `null` ise giriş ekranı gösterilir. */
  room: Room | null;
  onCreateRoom: (payload: CreateRoomPayload) => void;
  onJoinRoom: (payload: JoinRoomPayload) => void;
  /** Oyuncu kendi rolünü değiştirdiğinde. */
  onRoleChange?: (role: PlayerRole) => void;
  /** Yalnızca kurucu: ayarları günceller. */
  onSettingsChange?: (settings: Room["settings"]) => void;
  onReadyToggle?: (ready: boolean) => void;
  /** Yalnızca kurucu: lobiden oyunu başlatır. */
  onStartGame?: () => void;
  onLeaveRoom?: () => void;
  /** Katılma isteğinin sunucu tarafı hatası (ör. "Oda bulunamadı"). */
  joinError?: string | null;
  /** Giriş formlarındaki "Adın" alanını önceden doldurur. */
  defaultPlayerName?: string;
  /** Sunucu cevabı beklenirken formları kilitler. */
  busy?: boolean;
}

type EntryTab = "create" | "join";

/**
 * Lobi ekranı: oda kurma / kodla katılma ve oda içi (oyuncu listesi, rol,
 * ayarlar) görünümlerini tek yerde toplar.
 *
 * Şimdilik durum yok (stateless): veriler props ile gelir, değişiklikler
 * callback olarak dışarı çıkar. Gerçek zamanlı katman bağlanınca aynı arayüz
 * sunucu olaylarına bağlanacak.
 */
export function LobbyScreen({
  room,
  onCreateRoom,
  onJoinRoom,
  onRoleChange,
  onSettingsChange,
  onReadyToggle,
  onStartGame,
  onLeaveRoom,
  joinError = null,
  defaultPlayerName = "",
  busy = false,
}: LobbyScreenProps) {
  if (room) {
    return (
      <RoomView
        room={room}
        onRoleChange={onRoleChange}
        onSettingsChange={onSettingsChange}
        onReadyToggle={onReadyToggle}
        onStartGame={onStartGame}
        onLeaveRoom={onLeaveRoom}
        busy={busy}
      />
    );
  }
  return (
    <EntryView
      onCreateRoom={onCreateRoom}
      onJoinRoom={onJoinRoom}
      joinError={joinError}
      defaultPlayerName={defaultPlayerName}
      busy={busy}
    />
  );
}

interface EntryViewProps {
  onCreateRoom: (payload: CreateRoomPayload) => void;
  onJoinRoom: (payload: JoinRoomPayload) => void;
  joinError: string | null;
  defaultPlayerName: string;
  busy: boolean;
}

function EntryView({
  onCreateRoom,
  onJoinRoom,
  joinError,
  defaultPlayerName,
  busy,
}: EntryViewProps) {
  const [tab, setTab] = useState<EntryTab>("create");

  return (
    <div className="flex-1 bg-zinc-950 text-zinc-100">
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pt-6 pb-28 sm:max-w-lg sm:pt-10">
        <header className="flex flex-col gap-1">
          <p className="text-xs font-semibold tracking-[0.2em] text-emerald-400 uppercase">
            Manhunt
          </p>
          <h1 className="text-2xl font-bold text-zinc-50">Lobi</h1>
          <p className="text-sm text-zinc-400">
            Oda kur, kodu arkadaşlarınla paylaş ve av başlasın.
          </p>
        </header>

        <div
          role="tablist"
          aria-label="Lobi giriş seçimi"
          className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-zinc-900/60 p-1"
        >
          {(["create", "join"] as const).map((value) => {
            const active = tab === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(value)}
                className={`min-h-11 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                  active ? "bg-emerald-500 text-white" : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {value === "create" ? "Oda oluştur" : "Kodla katıl"}
              </button>
            );
          })}
        </div>

        {tab === "create" ? (
          <CreateRoomForm
            defaultPlayerName={defaultPlayerName}
            onSubmit={onCreateRoom}
            disabled={busy}
          />
        ) : (
          <JoinRoomForm
            defaultPlayerName={defaultPlayerName}
            onSubmit={onJoinRoom}
            error={joinError}
            disabled={busy}
          />
        )}
      </main>
    </div>
  );
}

interface RoomViewProps {
  room: Room;
  onRoleChange?: (role: PlayerRole) => void;
  onSettingsChange?: (settings: Room["settings"]) => void;
  onReadyToggle?: (ready: boolean) => void;
  onStartGame?: () => void;
  onLeaveRoom?: () => void;
  busy: boolean;
}

function RoomView({
  room,
  onRoleChange,
  onSettingsChange,
  onReadyToggle,
  onStartGame,
  onLeaveRoom,
  busy,
}: RoomViewProps) {
  const self = room.players.find((player) => player.isSelf);
  const isHost = self?.isHost === true;
  const hunters = countByRole(room.players, "hunter");
  const escapees = countByRole(room.players, "escapee");

  // Basit kota: tek başına kurulu bir odada en az bir kişi boş kalabilsin.
  const teamQuota = Math.max(1, Math.ceil(MAX_PLAYERS / 2));
  const roleLocked = room.status !== "lobby" || !onRoleChange;

  const ready = self?.status === "ready";
  const everyoneReady = room.players
    .filter((player) => player.status !== "left")
    .every((player) => player.status === "ready");
  const canStart =
    isHost &&
    room.status === "lobby" &&
    room.players.filter((player) => player.status !== "left").length >= 2 &&
    hunters >= 1 &&
    escapees >= 1 &&
    everyoneReady;

  return (
    <div className="flex-1 bg-zinc-950 text-zinc-100">
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pt-4 pb-6 sm:max-w-lg sm:pt-8">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.2em] text-emerald-400 uppercase">
              {formatSettings(room.settings)}
            </p>
            <h1 className="truncate text-2xl font-bold text-zinc-50">{room.name}</h1>
          </div>
          <RoomCodeBadge code={room.code} />
        </header>

        <Panel title={`Oyuncular (${room.players.length}/${MAX_PLAYERS})`}>
          <PlayerList players={room.players} />
        </Panel>

        {self && (
          <Panel title="Rolün" description="Avcı ve Kaçak takımlarını dengeli tut.">
            <div className="flex flex-col gap-4">
              <RoleSelector
                value={self.role}
                onChange={(role) => onRoleChange?.(role)}
                disabled={roleLocked}
                disabledRole={{
                  hunter: hunters >= teamQuota,
                  escapee: escapees >= teamQuota,
                }}
              />
              {onReadyToggle && (
                <Button
                  variant={ready ? "secondary" : "primary"}
                  disabled={busy || room.status !== "lobby" || !self.role}
                  onClick={() => onReadyToggle(!ready)}
                >
                  {ready ? "Hazırlığı iptal et" : "Hazırım"}
                </Button>
              )}
            </div>
          </Panel>
        )}

        <Panel
          title="Oyun ayarları"
          description={isHost ? "Ayarları yalnızca kurucu değiştirebilir." : "Ayarlar kurucuya ait."}
        >
          <RoomSettings
            value={room.settings}
            onChange={(settings) => onSettingsChange?.(settings)}
            disabled={!isHost || room.status !== "lobby" || !onSettingsChange}
          />
        </Panel>

        <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-zinc-800 bg-zinc-950/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:backdrop-blur-none">
          {onLeaveRoom && (
            <Button variant="ghost" onClick={onLeaveRoom} disabled={busy}>
              Odadan ayrıl
            </Button>
          )}
          {isHost && onStartGame && (
            <Button onClick={onStartGame} disabled={busy || !canStart}>
              Oyunu başlat
            </Button>
          )}
        </div>
        {isHost && !canStart && room.status === "lobby" && (
          <p className="text-center text-xs text-zinc-500">
            En az 2 oyuncu, her iki takımda da en az 1 kişi ve herkes (sen dahil) hazır olmalı.
          </p>
        )}
      </main>
    </div>
  );
}
