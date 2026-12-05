"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * `navigator.geolocation.watchPosition` için React wrapper'ı.
 *
 * Mobil tarayıcı davranışları (iOS Safari 13+, Chrome for Android):
 *  - Abonelik `useEffect` içinde kurulur; modül düzeyinde `navigator` okunmaz,
 *    böylece SSR akışında `window is not defined` riski doğmaz.
 *  - iOS'ta kullanıcı "Ask App Next Time" derse hata `PERMISSION_DENIED` olur
 *    ve sayfa yenilenmeden tekrar sorulmaz → `restart()` tekrar denemeyi sağlar.
 *  - Sekme arka plana alınınca iOS watch'ı dondurabiliyor; `visibilitychange`
 *    ve `pageshow` olaylarında abonelik yenilenir.
 *  - Unmount'ta `clearWatch` çağrılır (sızıntı yok).
 *
 * React derleyicisinin "saf render" kurallarına uyulur: render sırasında hiçbir
 * state güncellenmez, state yalnızca geolocation geri çağrılarında ve olay
 * işleyicilerinde değişir.
 */

export type GeolocationStatus =
  | "unsupported" // tarayıcıda Geolocation API yok
  | "idle" // henüz izin istenmedi
  | "locating" // izin istendi, ilk fix bekleniyor
  | "tracking" // en az bir fix alındı, akış sürüyor
  | "denied" // kullanıcı reddetti / izin header ile engellendi
  | "unavailable" // sinyal yok, konum servisi kapalı
  | "timeout"; // verilen sürede fix alınamadı

export interface GeoPosition {
  lat: number;
  lng: number;
  /** metre */
  accuracy: number;
  altitude: number | null;
  /** derece, kuzey referanslı */
  heading: number | null;
  /** metre/sn */
  speed: number | null;
  /** cihazın ürettiği epoch (ms) */
  timestamp: number;
}

export interface UseGeolocationOptions {
  /** `true` ise abonelik mount olur olmaz başlar. Varsayılan: `true`. */
  autoStart?: boolean;
  /** GPS'i en doğru moda alır; mobilde pil maliyeti yüksek. Varsayılan: `true`. */
  enableHighAccuracy?: boolean;
  /** Bu süreden eski önbellek konumu kabul edilir (ms). Varsayılan: `1000`. */
  maximumAge?: number;
  /** Bu süre içinde fix gelmezse `timeout` hatası (ms). Varsayılan: `20000`. */
  timeout?: number;
  /** Önden plana dönüşte abonelik otomatik yenilensin mi. Varsayılan: `true`. */
  recoverOnResume?: boolean;
  /**
   * Her yeni fix'te çağrılır. Yörünge (trail) gibi ek state'leri effect yerine
   * gerçek GPS olayına bağlamak için kullanılır — böylece render'da türetilen
   * bir değer yerine olay güdümlü ilerler.
   */
  onPosition?: (position: GeoPosition) => void;
}

export interface UseGeolocationResult {
  position: GeoPosition | null;
  status: GeolocationStatus;
  /** Hata anındaki ham `GeolocationPositionError.code`; hata yoksa `null`. */
  errorCode: number | null;
  errorMessage: string | null;
  /** Son bilinen konum; hata durumlarında korunur (harita "kayıp" görünmesin). */
  lastKnownPosition: GeoPosition | null;
  /** İzlemeyi başlatır / yeniden başlatır. */
  start: () => void;
  /** İzlemeyi durdurur, bilinen konum korunur. */
  stop: () => void;
  /** Watch'ı tamamen kapatıp yeni bir abonelik kurar (izin yeniden sorulur). */
  restart: () => void;
}

function isSupported(): boolean {
  return typeof navigator !== "undefined" && !!navigator.geolocation;
}

function finiteOr(value: number | null | undefined, fallback: number | null): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function toPosition(coords: GeolocationCoordinates, timestamp: number): GeoPosition {
  return {
    lat: coords.latitude,
    lng: coords.longitude,
    accuracy: finiteOr(coords.accuracy, 0) ?? 0,
    altitude: finiteOr(coords.altitude, null),
    heading: finiteOr(coords.heading, null),
    speed: finiteOr(coords.speed, null),
    timestamp,
  };
}

export function useGeolocation(options: UseGeolocationOptions = {}): UseGeolocationResult {
  const {
    autoStart = true,
    enableHighAccuracy = true,
    maximumAge = 1000,
    timeout = 20000,
    recoverOnResume = true,
    onPosition,
  } = options;

  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Başlangıç değeri tembel (lazy) verilir: `navigator` yalnızca istemcide var;
  // böylece render sırasında setState çağırma ihtiyacı doğmaz.
  const [status, setStatus] = useState<GeolocationStatus>(() =>
    isSupported() ? (autoStart ? "locating" : "idle") : "unsupported",
  );

  const watchIdRef = useRef<number | null>(null);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearWatch = useCallback(() => {
    if (watchIdRef.current !== null && isSupported()) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  /**
  /**
   * Salt abonelik: state yalnızca geolocation geri çağrılarında değişir, effect
   * gövdesinde senkron setState kalmaz. API yoksa sessizce çıkar — durum zaten
   * başlangıçta "unsupported" olarak etiketlenmişti.
   *
   * `onPosition` kimliği aboneliği yeniden kurar; sabit bir geri çağrı geç
   * (`useCallback`) ki watch gereksiz yere kopmasın.
   */
  const subscribe = useCallback(() => {
    if (!isSupported()) return;

    clearWatch();
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        // Geri çağrı: olay anı, render dışı.
        setErrorCode(null);
        setErrorMessage(null);
        setStatus("tracking");
        const next = toPosition(pos.coords, pos.timestamp);
        setPosition(next);
        onPosition?.(next);
      },
      (error) => {
        // Son bilinen konum korunur; yalnızca durum etiketi değişir.
        setErrorCode(error.code);
        setErrorMessage(error.message || null);
        setStatus(
          error.code === error.PERMISSION_DENIED
            ? "denied"
            : error.code === error.TIMEOUT
              ? "timeout"
              : "unavailable",
        );
      },
      { enableHighAccuracy, timeout, maximumAge },
    );

    watchIdRef.current = watchId;
  }, [clearWatch, enableHighAccuracy, maximumAge, timeout, onPosition]);

  /** İzlemeyi başlatır / yeniden başlatır (olay işleyicilerinden çağrılır). */
  const start = useCallback(() => {
    if (!isSupported()) {
      setStatus("unsupported");
      return;
    }
    setErrorCode(null);
    setErrorMessage(null);
    setStatus("locating");
    subscribe();
  }, [subscribe]);

  const stop = useCallback(() => {
    clearWatch();
    setStatus((current) => (current === "unsupported" ? current : "idle"));
  }, [clearWatch]);

  const restart = useCallback(() => {
    clearWatch();
    setPosition(null);
    start();
  }, [clearWatch, start]);

  // Aboneliğin ömrü bileşenle aynı; watch seçenekleri değişirse yeniden kurulur.
  useEffect(() => {
    if (!autoStart) return;
    subscribe();
    return () => {
      clearWatch();
      if (resumeTimerRef.current !== null) {
        clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = null;
      }
    };
  }, [autoStart, subscribe, clearWatch]);

  // Arka plan → ön plan: iOS watch'ı dondurabildiği için kısa gecikmeyle
  // yeniden abone oluyoruz ki oyuncular hareket etmeye devam etsin.
  useEffect(() => {
    if (!recoverOnResume || !autoStart || typeof document === "undefined") return;

    let wasHidden = document.visibilityState === "hidden";

    const resume = () => {
      if (resumeTimerRef.current !== null) clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = setTimeout(() => {
        resumeTimerRef.current = null;
        // Zamanlayıcı geri çağrısı: effect gövdesi değil, setState serbest.
        if (document.visibilityState === "visible") start();
      }, 300);
    };

    const onVisibilityChange = () => {
      const hidden = document.visibilityState === "hidden";
      if (wasHidden && !hidden) resume();
      wasHidden = hidden;
    };

    // iOS'ta bfcache'ten geri dönüşte taze fix iste.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted || document.visibilityState === "visible") resume();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onPageShow);
      if (resumeTimerRef.current !== null) {
        clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = null;
      }
    };
  }, [recoverOnResume, autoStart, start]);

  return {
    position,
    status,
    errorCode,
    errorMessage,
    lastKnownPosition: position,
    start,
    stop,
    restart,
  };
}

/** Hata durumunu kullanıcıya gösterilebilir Türkçeyle açıklar. */
export function describeGeolocation(status: GeolocationStatus): string | null {
  switch (status) {
    case "unsupported":
      return "Bu tarayıcı konum servisini (Geolocation API) desteklemiyor.";
    case "denied":
      return "Konum izni reddedildi. iOS: Ayarlar → Safari → Konum; Android: site ayarlarından konumu aç, sayfayı yenile.";
    case "unavailable":
      return "Konum alınamadı. Konum/GPS servisini aç ve mümkünse açık alanda dene.";
    case "timeout":
      return "Konum belirlenemedi (zaman aşımı). Tekrar denemek için butonu kullan.";
    default:
      return null;
  }
}
