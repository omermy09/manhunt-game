"use client";

import { useState } from "react";
import {
  PLAYER_NAME_MAX_LENGTH,
  ROOM_CODE_LENGTH,
  isValidRoomCode,
  validatePlayerName,
  type PlayerRole,
} from "@/types/game";
import { RoleSelector } from "./RoleSelector";
import { RoomCodeInput } from "./RoomCodeInput";
import { Button, Panel, TextField } from "./ui";

export interface JoinRoomPayload {
  code: string;
  playerName: string;
  role: PlayerRole | null;
}

interface JoinRoomFormProps {
  defaultPlayerName?: string;
  /** Sunucudan gelen hata (ör. "Oda bulunamadı"). */
  error?: string | null;
  onSubmit: (payload: JoinRoomPayload) => void;
  disabled?: boolean;
}

/** 6 haneli oda koduyla katılma formu. */
export function JoinRoomForm({
  defaultPlayerName = "",
  error = null,
  onSubmit,
  disabled = false,
}: JoinRoomFormProps) {
  const [code, setCode] = useState("");
  const [playerName, setPlayerName] = useState(defaultPlayerName);
  const [role, setRole] = useState<PlayerRole | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  const codeReady = isValidRoomCode(code);

  function handleSubmit() {
    const validationError = validatePlayerName(playerName);
    setNameError(validationError);
    if (validationError || !codeReady) return;
    onSubmit({ code: code.toUpperCase(), playerName: playerName.trim(), role });
  }

  return (
    <Panel title="Odaya katıl" description="Arkadaşının verdiği 6 haneli kodu gir.">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
      >
        <div className="flex flex-col gap-1.5">
          <span id="room-code-label" className="text-sm font-medium text-zinc-300">
            Oda kodu
          </span>
          <RoomCodeInput
            id="room-code"
            value={code}
            onChange={(next) => setCode(next)}
            onComplete={(full) => setCode(full)}
            invalid={Boolean(error)}
            disabled={disabled}
          />
          <p className="text-sm text-zinc-500">
            {error ? (
              <span className="text-red-400">{error}</span>
            ) : (
              `${ROOM_CODE_LENGTH} hane — harf ve rakam`
            )}
          </p>
        </div>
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
          enterKeyHint="go"
          required
        />
        <RoleSelector
          id="join-role"
          value={role}
          onChange={setRole}
          disabled={disabled}
        />
        <Button type="submit" disabled={disabled || !codeReady}>
          Katıl
        </Button>
      </form>
    </Panel>
  );
}
