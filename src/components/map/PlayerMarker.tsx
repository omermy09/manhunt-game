"use client";

import type { DivIcon } from "leaflet";
import { Marker, Popup, Tooltip } from "react-leaflet";
import { useMemo } from "react";

import { createPlayerIcon } from "./markers";
import { distanceInMeters, formatMeters } from "./geo";
import { PLAYER_ROLES, type MapPlayer } from "./types";

export interface PlayerMarkerProps {
  player: MapPlayer;
  /** Bu cihazdaki oyuncunun konumu; verilirse mesafe de gösterilir. */
  selfPosition?: { lat: number; lng: number } | null;
  /**
   * Varsayılan rol ikonunun dışından verilmesi: kendi işaretçimiz nabız
   * animasyonlu `createSelfIcon()` kullansın diye.
   */
  iconOverride?: DivIcon;
  /** Kendi işaretçisinde "0 m" mesafe etiketini gösterme. */
  hideTooltipDistance?: boolean;
  /** Bu işaretçi bu cihazdaki oyuncuya ait; balonda "Sen • Rol" olarak görünür. */
  isSelf?: boolean;
}

/**
 * Tek bir oyuncunun (Avcı / Kaçak) işaretçisi.
 *
 * `icon` yalnızca rol/ad değiştiğinde yeniden üretilir: `players` dizisi her
 * GPS fix'inde yeni nesneler taşır ve `L.divIcon` üretimi bedava değildir.
 */
export function PlayerMarker({
  player,
  selfPosition,
  iconOverride,
  hideTooltipDistance = false,
  isSelf = false,
}: PlayerMarkerProps) {
  const icon = useMemo(
    () => iconOverride ?? createPlayerIcon(player),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [iconOverride, player.role, player.name],
  );

  const distance =
    !hideTooltipDistance && selfPosition
      ? distanceInMeters(selfPosition, { lat: player.lat, lng: player.lng })
      : null;
  const visual = PLAYER_ROLES[player.role];
  const label = player.name?.trim() || visual.label;

  return (
    <Marker
      // react-leaflet `position` değişimini kendi `setLatLng` ile uygular;
      // marker yeniden mount edilmez, bu da mobilde pan sırasında takılmayı önler.
      position={[player.lat, player.lng]}
      icon={icon}
      // Avcı işaretçisi kalabalıkta Kaçağın altında kalmasın.
      zIndexOffset={player.role === "hunter" ? 500 : 0}
    >
      <Tooltip direction="top" offset={[0, -16]} opacity={1} className="mh-tooltip">
        {label}
        {distance !== null ? ` • ${formatMeters(distance)}` : ""}
      </Tooltip>
      <Popup className="mh-popup">
        <div className="mh-popup__body">
          <strong>{label}</strong>
          <span>{isSelf ? `Sen • ${visual.label}` : visual.label}</span>
          {player.accuracy !== undefined ? (
            <span>Doğruluk ±{formatMeters(player.accuracy)}</span>
          ) : null}
          {distance !== null ? <span>Mesafe {formatMeters(distance)}</span> : null}
          {typeof player.speed === "number" ? (
            <span>Hız {(player.speed * 3.6).toFixed(1)} km/s</span>
          ) : null}
        </div>
      </Popup>
    </Marker>
  );
}

export default PlayerMarker;
