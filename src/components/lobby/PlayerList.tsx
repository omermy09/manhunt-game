"use client";

import {
  MAX_PLAYERS,
  ROLE_META,
  countByRole,
  type Player,
} from "@/types/game";

interface PlayerListProps {
  players: Player[];
  /** Sıra numarası gösterilsin mi (lobide evet). */
  showSlots?: boolean;
}

const ROLE_DOT: Record<string, string> = {
  hunter: "bg-red-500",
  escapee: "bg-sky-400",
};

/**
 * Oyuncu listesi: her satırda sıra, ad, takım rozeti ve durum.
 * Liste kendi içinde kaydırılabilir tutuluyor ki lobi ekranı telefonda
 * ekran yüksekliğini aşmasın.
 */
export function PlayerList({ players, showSlots = true }: PlayerListProps) {
  const hunters = countByRole(players, "hunter");
  const escapees = countByRole(players, "escapee");
  const unassigned = players.length - hunters - escapees;

  if (players.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-700 px-4 py-6 text-center text-sm text-zinc-500">
        Henüz oyuncu yok. Oda kodunu paylaşarak arkadaşlarını davet et.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto overscroll-contain">
        {players.map((player) => (
          <li
            key={player.id}
            className="flex min-h-12 items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2"
          >
            {showSlots && (
              <span className="w-5 shrink-0 text-center text-sm font-semibold text-zinc-500">
                {player.slot}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-zinc-100">
              {player.name}
              {player.isSelf && <span className="ml-1.5 text-xs text-emerald-400">(sen)</span>}
            </span>
            {player.role ? (
              <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-zinc-300">
                <span
                  className={`h-2 w-2 rounded-full ${ROLE_DOT[player.role]}`}
                  aria-hidden
                />
                {ROLE_META[player.role].label}
              </span>
            ) : (
              <span className="shrink-0 text-xs text-zinc-500">Rol bekleniyor</span>
            )}
            <StatusBadge status={player.status} isHost={player.isHost === true} />
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-500">
        {players.length}/{MAX_PLAYERS} oyuncu • {hunters} Avcı • {escapees} Kaçak
        {unassigned > 0 && ` • ${unassigned} rol seçmedi`}
      </p>
    </div>
  );
}

function StatusBadge({ status, isHost }: { status: Player["status"]; isHost: boolean }) {
  if (status === "left") {
    return <span className="shrink-0 text-xs text-zinc-600">ayrıldı</span>;
  }
  if (isHost) {
    return (
      <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300">
        Kurucu
      </span>
    );
  }
  if (status === "ready") {
    return (
      <span className="shrink-0 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-300">
        Hazır
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded-md bg-zinc-800 px-1.5 py-0.5 text-[11px] font-semibold text-zinc-400">
      Bekliyor
    </span>
  );
}
