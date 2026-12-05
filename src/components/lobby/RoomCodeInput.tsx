"use client";

import { useRef } from "react";
import { ROOM_CODE_LENGTH, normalizeRoomCode } from "@/types/game";

interface RoomCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  /** Tüm kutular dolduğunda bir kez çağrılır. */
  onComplete?: (value: string) => void;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
}

/**
 * 6 haneli oda kodu girişi.
 *
 * Tek bir `input` yerine her hane için ayrı kutu kullanılıyor: mobilde kod
 * okunur kalıyor, yapıştırılan metin kendiliğinden kutulara dağılıyor ve
 * dolu bir haneye yazarken imleç otomatik olarak sonrakine geçiyor.
 */
export function RoomCodeInput({
  value,
  onChange,
  onComplete,
  id = "room-code",
  invalid = false,
  disabled = false,
}: RoomCodeInputProps) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(ROOM_CODE_LENGTH, " ").slice(0, ROOM_CODE_LENGTH);

  function commit(next: string, focus?: "next" | "prev") {
    const normalized = normalizeRoomCode(next);
    onChange(normalized);
    // Karakterler soldan dolduğu için imleci her zaman en son dolu hanenin
    // sağına taşıyoruz; kullanıcı boş bir haneye yazsa bile akış bozulmuyor.
    if (focus === "next") {
      const target = Math.min(normalized.length, ROOM_CODE_LENGTH - 1);
      inputs.current[target]?.focus();
    } else if (focus === "prev") {
      const target = Math.max(normalized.length - 1, 0);
      inputs.current[target]?.focus();
    }
    if (normalized.length === ROOM_CODE_LENGTH) onComplete?.(normalized);
  }

  function handleChange(index: number, raw: string) {
    // Android/iOS otomatik doldurma ve yapıştırma tek kutuya birden çok karakter getirebilir.
    const chunk = normalizeRoomCode(raw);
    if (!chunk) {
      commit(withChar(value, index, ""), "prev");
      return;
    }
    const chars = chunk.split("");
    let next = value.padEnd(ROOM_CODE_LENGTH, " ");
    let cursor = index;
    for (const char of chars) {
      if (cursor >= ROOM_CODE_LENGTH) break;
      next = `${next.slice(0, cursor)}${char}${next.slice(cursor + 1)}`;
      cursor += 1;
    }
    commit(next, "next");
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index].trim() && index > 0) {
      event.preventDefault();
      commit(withChar(value, index - 1, "").trimEnd(), "prev");
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputs.current[index - 1]?.focus();
      return;
    }
    if (event.key === "ArrowRight" && index < ROOM_CODE_LENGTH - 1) {
      event.preventDefault();
      inputs.current[index + 1]?.focus();
    }
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2" role="group" aria-labelledby={`${id}-label`}>
      {Array.from({ length: ROOM_CODE_LENGTH }, (_, index) => (
        <input
          key={index}
          id={index === 0 ? id : undefined}
          ref={(node) => {
            inputs.current[index] = node;
          }}
          value={digits[index].trim()}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onFocus={(event) => event.target.select()}
          inputMode="text"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={ROOM_CODE_LENGTH} // yapıştırılan uzun metnin tamamının gelmesine izin verir
          disabled={disabled}
          aria-label={`Oda kodu ${index + 1}. hane`}
          aria-invalid={invalid || undefined}
          className={`h-14 w-full min-w-0 rounded-xl border bg-zinc-950 text-center text-xl font-bold uppercase text-zinc-100 caret-emerald-400 focus:outline-2 focus:outline-offset-1 disabled:opacity-50 sm:h-16 sm:text-2xl ${
            invalid
              ? "border-red-500 focus:outline-red-400"
              : "border-zinc-700 focus:outline-emerald-400"
          }`}
        />
      ))}
    </div>
  );
}

function withChar(value: string, index: number, char: string): string {
  const padded = value.padEnd(ROOM_CODE_LENGTH, " ");
  return `${padded.slice(0, index)}${char}${padded.slice(index + 1)}`;
}
