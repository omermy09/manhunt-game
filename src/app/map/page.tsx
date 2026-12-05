import type { Metadata } from "next";

import { LiveMapDynamic } from "@/components/map/LiveMapDynamic";
import { DEFAULT_CENTER, type MapPlayer } from "@/components/map/types";

export const metadata: Metadata = {
  title: "Canlı Harita — Manhunt",
  description: "Avcı ve Kaçak oyuncularını gerçek zamanlı GPS konumuyla gösteren harita.",
};

/**
 * Demo veri: gerçek oyun verisi bir WebSocket/Supabase kanalından akacak.
 * `LiveMap` yalnızca `MapPlayer[]` bekliyor; bu diziyi canlı yayınla
 * değiştirmek haritayı otomatik günceller.
 */
const DEMO_PLAYERS: MapPlayer[] = [
  {
    id: "hunter-1",
    role: "hunter",
    name: "Avcı #1",
    lat: DEFAULT_CENTER[0] + 0.0016,
    lng: DEFAULT_CENTER[1] - 0.0011,
    accuracy: 12,
  },
  {
    id: "runner-1",
    role: "runner",
    name: "Kaçak #1",
    lat: DEFAULT_CENTER[0] - 0.0013,
    lng: DEFAULT_CENTER[1] + 0.0019,
    accuracy: 18,
  },
];

export default function MapPage() {
  return (
    <main className="relative flex h-full min-h-screen w-full flex-col">
      {/*
        `LiveMapDynamic` Leaflet'i `next/dynamic` + `ssr: false` ile yükler;
        bu sayfa bir server component olduğu için burada `window` referansı
        oluşmaz ve SSR'da `window is not defined` hatası alınmaz.
      */}
      <LiveMapDynamic players={DEMO_PLAYERS} role="runner" height="100dvh" />
    </main>
  );
}
