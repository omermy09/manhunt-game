"use client";

import { Circle, MapContainer, Polygon, Polyline, TileLayer, useMap } from "react-leaflet";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import "leaflet/dist/leaflet.css";
import "./map.css";

import { createSelfIcon } from "./markers";
import { formatMeters } from "./geo";
import { PlayerMarker } from "./PlayerMarker";
import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  PLAYER_ROLES,
  type MapPlayer,
  type PlayerRole,
} from "./types";
import {
  describeGeolocation,
  useGeolocation,
  type GeoPosition as GeoPoint,
  type UseGeolocationResult,
} from "./useGeolocation";

/** TileLayer attribution'ı OpenStreetMap kullanım koşulları gereği zorunludur. */
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları';

/** İzleme modunda harita kenarına bu kadar px yaklaşınca merkeze tekrar kaydır. */
const FOLLOW_PAN_THRESHOLD = 60;

/** Bu süreden eski oyuncu konumları "bayat" olarak işaretlenir. */
const STALE_AFTER_MS = 15_000;

/** "Bayat" etiketinin ekranda tazelenme aralığı (ms). */
const CLOCK_TICK_MS = 5_000;

/** GPS doğruluğu bu değerin üzerindeyse çember kırpılır — harita kaybolmasın. */
const MAX_ACCURACY_CIRCLE = 300;

/** Yörünge (trail) üzerinde tutulan son nokta sayısı. */
const TRAIL_MAX_POINTS = 60;

export interface LiveMapProps {
  /**
   * Takip edilen diğer oyuncular (Avcı / Kaçak). Gerçek zamanlı veri yoksa
   * boş dizi geç; kendi konumun bu listede yer almaz, bu cihazdan okunur.
   * Bu dizide `id: "self"` geçen bir oyuncu geçme — kendi işaretçinle çakışır.
   */
  players?: MapPlayer[];
  /**
   * Bu cihazdaki oyuncunun rolü; kendi işaretçisinin rengini belirler.
   * Lobi, rol atamasından sonra güncellemeli. Varsayılan: `runner`.
   */
  role?: PlayerRole;
  /** Konum izni mount olur olmaz istensin mi. Varsayılan: `true`. */
  autoStart?: boolean;
  /** Henüz fix yokken (veya `players` boşken) haritanın ortalanacağı nokta. */
  initialCenter?: [number, number];
  /** Başlangıç ve takip zoom'u. Varsayılan: `15`. */
  initialZoom?: number;
  /** Oyun alanı sınır poligonu (opsiyonel). */
  boundary?: [number, number][];
  /** Harita yüksekliği; CSS uzunluğu ya da sayı (px). Varsayılan: `"100dvh"`. */
  height?: string | number;
  /** Kendi geçmiş yörüngesi gösterilsin mi. Varsayılan: `false`. */
  showTrail?: boolean;
  className?: string;
}

/**
 * Render içinde `Date.now()` çağırmamak için "şimdi"yi state'te tutar:
 * interval geri çağrısı state'i tazeler, render saf kalır (react-hooks/purity).
 * Bayatlık göstergesi 5 saniyede bir tazelendiği için bu hassasiyet yeterlidir.
 */
function useNow(intervalMs = CLOCK_TICK_MS): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Yeni fix geldiğinde haritayı kullanıcıya kaydırıp sonra serbest kalan kontrol.
 * Kullanıcı elle sürüklediğinde `FollowBreaker` takip modunu kapatır.
 */
function FollowController({
  follow,
  center,
  zoom,
}: {
  follow: boolean;
  center: [number, number];
  zoom: number;
}) {
  const map = useMap();
  // Takip yeni açıldığında (butonla) bir kere ortala; sonraki fix'lerde yalnızca
  // konum görünüm dışına çıkınca kaydır.
  const wasFollowingRef = useRef(false);

  useEffect(() => {
    const justEnabled = follow && !wasFollowingRef.current;
    wasFollowingRef.current = follow;
    if (!follow) return;

    const point = map.latLngToContainerPoint(center);
    const size = map.getSize();
    const tooCloseToEdge =
      point.x < FOLLOW_PAN_THRESHOLD ||
      point.y < FOLLOW_PAN_THRESHOLD ||
      point.x > size.x - FOLLOW_PAN_THRESHOLD ||
      point.y > size.y - FOLLOW_PAN_THRESHOLD;

    // Her fix'te center'lama mobilde "harita kayıyor" hissi verir; kullanıcı
    // kendi konumunu görünüm dışında kaybettiğinde ya da takip yeni açıldığında
    // pan ediyoruz.
    if (justEnabled || tooCloseToEdge) map.panTo(center, { animate: true, duration: 0.5 });
  }, [follow, center, map]);

  useEffect(() => {
    if (map.getZoom() < zoom) map.setZoom(zoom);
  }, [map, zoom]);

  useEffect(() => {
    // Mobil adres barı kaybolup gelince ve ekran döndürülünce Leaflet'nin
    // konteyner ölçüsünü tazelemek gerekir; aksi halde karolar yarım kalır.
    const invalidate = () => map.invalidateSize({ pan: false });
    const observer = new ResizeObserver(invalidate);
    observer.observe(map.getContainer());
    window.addEventListener("orientationchange", invalidate);
    return () => {
      observer.disconnect();
      window.removeEventListener("orientationchange", invalidate);
    };
  }, [map]);

  return null;
}

/** Kullanıcı haritayı elle oynattığında takip modunu kapatır. */
function FollowBreaker({ onBreak }: { onBreak: () => void }) {
  const map = useMap();
  useEffect(() => {
    map.on("dragstart", onBreak);
    return () => {
      map.off("dragstart", onBreak);
    };
  }, [map, onBreak]);
  return null;
}

function statusText(geo: UseGeolocationResult): string {
  if (geo.status === "unsupported") return "Konum servisi desteklenmiyor";
  switch (geo.status) {
    case "locating":
      return "Konum alınıyor…";
    case "tracking":
      return `Canlı • ±${formatMeters(geo.position?.accuracy) ?? "?"}`;
    case "denied":
      return "Konum izni gerekli";
    case "unavailable":
      return "GPS sinyali yok";
    case "timeout":
      return "Konum zaman aşımına uğradı";
    default:
      return "Konum duraklatıldı";
  }
}

/**
 * Canlı harita: OpenStreetMap karoları + gerçek zamanlı GPS konumu +
 * Avcı (kırmızı) / Kaçak (mavi) işaretçileri.
 *
 * SSR NOTU: Bu modül import anında Leaflet'i çektiği için sunucuda render
 * edilemez. Sunucu tarafından asla doğrudan import etmeyin; `LiveMapDynamic`
 * (`next/dynamic` + `ssr: false`) üzerinden kullanın.
 */
export function LiveMap({
  players = [],
  role = "runner",
  autoStart = true,
  initialCenter = DEFAULT_CENTER,
  initialZoom = DEFAULT_ZOOM,
  boundary,
  height = "100dvh",
  showTrail = false,
  className,
}: LiveMapProps) {
  const [follow, setFollow] = useState(true);
  const [showList, setShowList] = useState(false);
  const [trail, setTrail] = useState<[number, number][]>([]);
  const now = useNow();

  // Yörünge noktaları GPS olayında eklenir (effect'te türetilmez). Aynı fix
  // tekrar gelirse atlanır; mobil GPS titreşimi aksi halde diziyi doldurur.
  // `showTrail` yalnızca çizimi etkiler — böylece geri çağrı sabit kalır ve
  // `useGeolocation` aboneliği prop değiştiğinde kopmaz.
  const handlePosition = useCallback((position: GeoPoint) => {
    const point: [number, number] = [position.lat, position.lng];
    setTrail((current) => {
      const previous = current[current.length - 1];
      if (previous && previous[0] === point[0] && previous[1] === point[1]) return current;
      return [...current, point].slice(-TRAIL_MAX_POINTS);
    });
  }, []);

  const geo = useGeolocation({ autoStart, onPosition: handlePosition });

  // Kullanıcı haritayı sürüklediğinde takip kapanır; kimliği sabit tutuyoruz ki
  // `map.on/off` her render'da tekrar tekrar bağlanmasın.
  const breakFollow = useCallback(() => setFollow(false), []);

  const selfIcon = useMemo(() => createSelfIcon(role), [role]);
  const hasFix = geo.position !== null;
  const center = useMemo<[number, number]>(
    () => (geo.position ? [geo.position.lat, geo.position.lng] : initialCenter),
    [geo.position, initialCenter],
  );

  const tracked = useMemo(
    () =>
      players
        .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
        .map((p) => ({
          player: p,
          // `now` state'ten gelir; render içinde Date.now() çağrılmaz.
          stale: typeof p.timestamp === "number" && now - p.timestamp > STALE_AFTER_MS,
        })),
    [players, now],
  );

  const banner =
    geo.status === "denied" ||
    geo.status === "unavailable" ||
    geo.status === "timeout" ||
    geo.status === "unsupported" ||
    geo.errorMessage
      ? describeGeolocation(geo.status) ?? geo.errorMessage
      : null;

  return (
    <div
      className={["mh-livemap", className].filter(Boolean).join(" ")}
      style={{ height: typeof height === "number" ? `${height}px` : height }}
    >
      <MapContainer
        center={center}
        zoom={initialZoom}
        zoomControl={false}
        // Mobilde sayfa kaydırma hareketini çalmamak için tekerlek zoom'u kapalı;
        // iki parmakla zoom ve sürükleme açık kalır.
        scrollWheelZoom={false}
        touchZoom
        dragging
        tapTolerance={20}
        className="mh-livemap__canvas"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution={OSM_ATTRIBUTION}
          maxZoom={19}
          // iOS'ta kayan/tekrar çizilen karoları azaltır.
          updateWhenIdle
          keepBuffer={2}
        />

        {boundary && boundary.length > 2 ? (
          <Polygon
            positions={boundary}
            pathOptions={{ color: "#0f172a", weight: 2, fillOpacity: 0.04, dashArray: "6 6" }}
          />
        ) : null}

        {showTrail && trail.length > 1 ? (
          <Polyline
            positions={trail}
            pathOptions={{ color: PLAYER_ROLES[role].color, weight: 4, opacity: 0.45 }}
          />
        ) : null}

        {geo.position ? (
          <Circle
            center={center}
            radius={Math.min(geo.position.accuracy, MAX_ACCURACY_CIRCLE)}
            pathOptions={{ color: PLAYER_ROLES[role].color, weight: 1, fillOpacity: 0.08 }}
          />
        ) : null}

        {geo.position ? (
          <PlayerMarker
            player={{
              id: "self",
              role,
              lat: geo.position.lat,
              lng: geo.position.lng,
              accuracy: geo.position.accuracy,
              speed: geo.position.speed,
              timestamp: geo.position.timestamp,
              name: "Sen",
            }}
            isSelf
            iconOverride={selfIcon}
            hideTooltipDistance
          />
        ) : null}

        {tracked.map(({ player }) => (
          <PlayerMarker key={player.id} player={player} selfPosition={geo.position} />
        ))}

        <FollowController follow={follow && hasFix} center={center} zoom={initialZoom} />
        <FollowBreaker onBreak={breakFollow} />
      </MapContainer>

      <div className="mh-overlay mh-overlay--top">
        <div className="mh-status" data-status={geo.status}>
          <span className="mh-status__dot" />
          <span>{statusText(geo)}</span>
        </div>
        <div className="mh-overlay__actions">
          <button
            type="button"
            className="mh-button"
            onClick={() => {
              setFollow(true);
              if (!hasFix && !autoStart) geo.start();
            }}
            disabled={!hasFix}
            aria-pressed={follow}
          >
            {follow ? "Takipte" : "Takip et"}
          </button>
          <button
            type="button"
            className="mh-button"
            onClick={() => setShowList((value) => !value)}
            aria-expanded={showList}
          >
            Oyuncular ({tracked.length})
          </button>
        </div>
      </div>

      {showList ? (
        <ul className="mh-players" aria-label="Oyuncular">
          {tracked.length === 0 ? (
            <li className="mh-players__empty">Henüz paylaşılan oyuncu konumu yok.</li>
          ) : (
            tracked.map(({ player, stale }) => (
              <li key={player.id} className="mh-players__row" data-stale={stale || undefined}>
                <span
                  className="mh-legend__swatch"
                  style={{ background: PLAYER_ROLES[player.role].color }}
                />
                <span className="mh-players__name">
                  {player.name?.trim() || PLAYER_ROLES[player.role].label}
                  <span className="mh-players__role">{PLAYER_ROLES[player.role].label}</span>
                </span>
                <span className="mh-players__distance">{stale ? "bayat" : "canlı"}</span>
              </li>
            ))
          )}
        </ul>
      ) : null}

      {geo.position ? (
        <div className="mh-overlay mh-overlay--bottom">
          <span>
            {geo.position.lat.toFixed(5)}, {geo.position.lng.toFixed(5)}
          </span>
          <span>Doğruluk ±{formatMeters(geo.position.accuracy)}</span>
        </div>
      ) : null}

      <div className="mh-legend">
        {(Object.keys(PLAYER_ROLES) as PlayerRole[]).map((playerRole) => (
          <span className="mh-legend__item" key={playerRole}>
            <span
              className="mh-legend__swatch"
              style={{ background: PLAYER_ROLES[playerRole].color }}
            />
            {PLAYER_ROLES[playerRole].label}
          </span>
        ))}
      </div>

      {banner ? (
        <div className="mh-banner" role="status">
          <span>{banner}</span>
          {geo.status !== "unsupported" ? (
            <button type="button" className="mh-button" onClick={geo.restart}>
              Tekrar dene
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default LiveMap;
