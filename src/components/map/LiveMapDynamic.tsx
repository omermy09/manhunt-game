"use client";

import dynamic from "next/dynamic";
import { Component, type ComponentType, type ReactNode } from "react";

import type { LiveMapProps } from "./LiveMap";
import "./map.css";

/**
 * Leaflet'i SSR'da çalıştırmak imkânsız: kütüphane import anında `window`'a
 * dokunur ve Next.js server render'da `ReferenceError: window is not defined`
 * alırsın. Bunu önlemenin güvenli yolu, Leaflet'i asla sunucu grafiğine
 * sokmamak — yani `next/dynamic` + `ssr: false`.
 *
 * Bu dosya "client boundary + fallback" işini üstlenir; sayfalar (server
 * component'ler dahil) yalnızca bu sarmalayıcıyı import eder, `LiveMap`'i
 * doğrudan import ETMEZ. Aksi halde `ssr: false` işe yaramaz çünkü Leaflet
 * yine sunucu bundle'ına girer.
 *
 * `ssr: false` yalnızca client component içinden kullanılabilir; dosyanın
 * başındaki `"use client"` bu yüzden zorunlu.
 */

function MapFallback({ height }: { height?: string | number }) {
  return (
    <div
      className="mh-fallback"
      style={{ height: typeof height === "number" ? `${height}px` : height }}
      role="status"
      aria-live="polite"
    >
      <span className="mh-fallback__spinner" />
      <span>Harita yükleniyor…</span>
    </div>
  );
}

/**
 * Dinamik import bir kez, modül seviyesinde yapılır: render içinde çağrılırsa
 * her render'da yeni bir promise/split üretilir ve harita resetlenir.
 */
const LiveMapLoader = dynamic(() => import("./LiveMap"), {
  ssr: false,
  loading: () => <MapFallback />,
}) as ComponentType<LiveMapProps>;

/**
 * Leaflet'nin beklenmedik bir hatasında (ör. karoların erişilememesi, eski
 * WebView) harita yüzeyi tüm sayfayı boş bırakmasın diye hata sınırı.
 */
class MapErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export interface LiveMapDynamicProps extends LiveMapProps {
  /** Hata durumunda gösterilecek içerik. */
  errorFallback?: ReactNode;
}

/** Canlı haritanın SSR güvenli girişi. Sayfalar bunu kullanmalı. */
export function LiveMapDynamic({
  errorFallback,
  height = "100dvh",
  ...props
}: LiveMapDynamicProps) {
  return (
    <MapErrorBoundary
      fallback={
        errorFallback ?? (
          <div className="mh-fallback" style={{ height }}>
            <span>Harita başlatılamadı. Sayfayı yenileyip tekrar deneyin.</span>
          </div>
        )
      }
    >
      <LiveMapLoader {...props} height={height} />
    </MapErrorBoundary>
  );
}

export default LiveMapDynamic;
