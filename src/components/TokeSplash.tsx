"use client";

import { useEffect, useState } from "react";
import TokeLogoMark from "@/components/TokeLogoMark";

const SPLASH_KEY = "toke_splash_seen_v1";

/**
 * Splash Screen animado de Toke (Logo 5 Cinético).
 * Se muestra solo en modo App instalada (PWA/APK) respetando prefers-reduced-motion
 * y permitiendo saltar con un toque, para que en web los jugadores que escanean un QR entren al instante.
 */
export default function TokeSplash() {
  const [phase, setPhase] = useState<"idle" | "playing" | "exiting" | "done">(
    "idle"
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;

    if (prefersReduced || !isStandalone) {
      const doneTimer = setTimeout(() => setPhase("done"), 0);
      return () => clearTimeout(doneTimer);
    }

    try {
      if (sessionStorage.getItem(SPLASH_KEY)) {
        const doneTimer = setTimeout(() => setPhase("done"), 0);
        return () => clearTimeout(doneTimer);
      }
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // ignore
    }

    const startTimer = setTimeout(() => setPhase("playing"), 0);
    const exitTimer = setTimeout(() => setPhase("exiting"), 950);
    const endTimer = setTimeout(() => setPhase("done"), 1250);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(exitTimer);
      clearTimeout(endTimer);
    };
  }, []);

  if (phase === "idle" || phase === "done") return null;

  return (
    <div
      aria-hidden="true"
      onClick={() => setPhase("done")}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 transition-all duration-300 cursor-pointer ${
        phase === "exiting"
          ? "opacity-0 scale-105 pointer-events-none"
          : "opacity-100 scale-100"
      }`}
      style={{
        background:
          "radial-gradient(circle at 50% 42%, rgba(16,185,129,0.22) 0%, #06080d 62%)",
      }}
    >
      <div className="relative flex items-center justify-center w-32 h-32">
        <div className="toke-anim-ring absolute inset-2 rounded-full border-2 border-lime-400/70" />
        <TokeLogoMark className="w-24 h-24" animated />
      </div>

      <p className="toke-anim-word mt-2 text-3xl font-black text-white pl-[0.24em]">
        TOKE
      </p>
      <p className="mt-1.5 text-[11px] font-mono uppercase tracking-[0.26em] text-emerald-300/80">
        Al toque
      </p>
    </div>
  );
}
