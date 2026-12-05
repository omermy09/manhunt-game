"use client";

import { ROLE_META, type PlayerRole } from "@/types/game";

interface RoleSelectorProps {
  value: PlayerRole | null;
  onChange: (role: PlayerRole) => void;
  /** Rolün dolu olup olmadığı (ör. takım kotası dolduysa `false`). */
  disabledRole?: Partial<Record<PlayerRole, boolean>>;
  /** Lobide kilitliyse seçim yapılamaz (ör. oyun başladı). */
  disabled?: boolean;
  id?: string;
}

const ROLE_ORDER: PlayerRole[] = ["hunter", "escapee"];

const ROLE_STYLES: Record<PlayerRole, { active: string; dot: string }> = {
  hunter: {
    active: "border-red-500 bg-red-500/15 text-red-200",
    dot: "bg-red-500",
  },
  escapee: {
    active: "border-sky-400 bg-sky-400/15 text-sky-200",
    dot: "bg-sky-400",
  },
};

/**
 * Avcı / Kaçak rol seçimi.
 * Mobilde iki geniş dokunma hedefi yan yana; kendi takımında yer kalmayan
 * rol devre dışı bırakılıyor.
 */
export function RoleSelector({
  value,
  onChange,
  disabledRole = {},
  disabled = false,
  id = "role",
}: RoleSelectorProps) {
  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-sm font-medium text-zinc-300">
        Rol seç
      </span>
      <div className="grid grid-cols-2 gap-2 sm:gap-3" role="radiogroup" aria-labelledby={`${id}-label`}>
        {ROLE_ORDER.map((role) => {
          const meta = ROLE_META[role];
          const styles = ROLE_STYLES[role];
          const selected = value === role;
          const quotaFull = disabledRole[role] === true && !selected;
          const blocked = quotaFull || disabled;
          return (
            <button
              key={role}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={blocked}
              onClick={() => onChange(role)}
              className={`flex min-h-20 flex-col items-start justify-center gap-1 rounded-xl border px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:opacity-40 ${
                selected ? styles.active : "border-zinc-700 bg-zinc-950 text-zinc-300"
              }`}
            >
              <span className="flex items-center gap-2 text-base font-semibold">
                <span className={`h-2.5 w-2.5 rounded-full ${styles.dot}`} aria-hidden />
                {meta.label}
              </span>
              <span className="text-xs text-zinc-400">
                {quotaFull ? "Kota dolu" : meta.description}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
