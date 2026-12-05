import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Manhunt",
  description: "Arkadaşlarınla oda kur, 6 haneli kodla katıl ve avı başlat.",
};

/**
 * `viewport-fit=cover` olmadan iOS Safari'de `env(safe-area-inset-*)`
 * değerleri 0 döner; haritanın overlay butonları home indicator'ın altına
 * girer. `interactiveWidget: "resizes-visual"` ise mobil adres barı
 * kaybolup gelirken Leaflet konteynerinin yeniden ölçüm almasını kolaylaştırır.
 *
 * `userScalable` bilinçli olarak kapatılmadı (WCAG 1.4.4): sayfa pinch-zoom'u
 * açık kalır, haritanın kendi hareketleri `touch-action` ile ayrıştırılır.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-visual",
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
