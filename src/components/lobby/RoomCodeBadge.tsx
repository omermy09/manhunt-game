"use client";

import { useEffect, useRef, useState } from "react";

interface RoomCodeBadgeProps {
  code: string;
}

/**
 * Oda kodunu büyük ve okunur gösterir; dokununca panoya kopyalar.
 * `navigator.clipboard` izinsiz/başarısız olursa metin seçili bırakılır
 * ki kullanıcı kopyalayıp yapıştırabilsin.
 */
export function RoomCodeBadge({ code }: RoomCodeBadgeProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current);
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("copied");
    } catch {
      // HTTP bağlantısı ya da izin engeli: kullanıcı kodu elle girebilir.
      setStatus("failed");
    }
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Oda kodu ${code.split("").join(" ")}. Panoya kopyala`}
      className="flex flex-col items-start gap-0.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-left transition-colors hover:border-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
    >
      <span className="font-mono text-xl font-bold tracking-[0.3em] text-emerald-300">
        {code}
      </span>
      <span
        className={`text-[11px] ${status === "failed" ? "text-amber-400" : "text-zinc-500"}`}
        aria-live="polite"
      >
        {status === "copied"
          ? "Kopyalandı"
          : status === "failed"
            ? "Kopyalanamadı — kodu elle yaz"
            : "Kopyalamak için dokun"}
      </span>
    </button>
  );
}
