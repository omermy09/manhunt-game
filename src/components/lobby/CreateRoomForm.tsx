"use client";

import { useState } from "react";
import {
  DEFAULT_SETTINGS,
  PLAYER_NAME_MAX_LENGTH,
  validatePlayerName,
  type PlayerRole,
  type RoomSettings,
} from "@/types/game";
import { RoomSettings as RoomSettingsForm } from "./RoomSettings";
import { RoleSelector } from "./RoleSelector";
import { Button, Panel, TextField } from "./ui";

export interface CreateRoomPayload {
  playerName: string;
  roomName: string;
  role: PlayerRole;
  settings: RoomSettings;
}

interface CreateRoomFormProps {
  /** Oda kurucunun adı boşsa kullanılacak varsayılan. */
  defaultPlayerName?: string;
  onSubmit: (payload: CreateRoomPayload) => void;
  disabled?: boolean;
}

/** Oda oluşturma formu: ad, oda adı, rol ve oyun ayarları. */
export function CreateRoomForm({
  defaultPlayerName = "",
  onSubmit,
  disabled = false,
}: CreateRoomFormProps) {
  const [playerName, setPlayerName] = useState(defaultPlayerName);
  const [roomName, setRoomName] = useState("");
  const [role, setRole] = useState<PlayerRole | null>(null);
  const [settings, setSettings] = useState<RoomSettings>(DEFAULT_SETTINGS);
  const [nameError, setNameError] = useState<string | null>(null);

  function handleSubmit() {
    const error = validatePlayerName(playerName);
    setNameError(error);
    if (error || !role) return;
    onSubmit({
      playerName: playerName.trim(),
      roomName: roomName.trim() || `${playerName.trim()} adlı oyuncunun odası`,
      role,
      settings,
    });
  }

  return (
    <Panel
      title="Oda oluştur"
      description="Oda kodu otomatik üretilir, arkadaşların bu kodla katılır."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        <TextField
          label="Adın"
          placeholder="ör. Melih"
          value={playerName}
          onChange={(event) => {
            setPlayerName(event.target.value);
            if (nameError) setNameError(null);
          }}
          error={nameError}
          maxLength={PLAYER_NAME_MAX_LENGTH}
          autoComplete="nickname"
          enterKeyHint="next"
          required
        />
        <TextField
          label="Oda adı"
          placeholder="ör. Cadde avı"
          value={roomName}
          onChange={(event) => setRoomName(event.target.value)}
          maxLength={32}
          hint="İsteğe bağlı — boş bırakırsan otomatik doldurulur."
        />
        <RoleSelector value={role} onChange={setRole} />
        <RoomSettingsForm value={settings} onChange={setSettings} />
        <Button type="submit" disabled={disabled}>
          Oda oluştur
        </Button>
      </form>
    </Panel>
  );
}
