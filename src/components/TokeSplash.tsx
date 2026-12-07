"use client";

import { useEffect, useState } from "react";
import TokeLogoMark from "@/components/TokeLogoMark";

const SPLASH_KEY = "toke_splash_seen_v1";

/**
 * Splash Screen animado de Toke (Logo 5 Cinético).
 * Se reproduce 1 vez por sesión al abrir la app en celular o navegador (~1.4s).
 */
export default function TokeSplash() {
  const [phase, setPhase] = useState<"idle" | "playing" | "exiting" | "done">(
    "idle"
  );

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY)) {
        const doneTimer = setTimeout(() => setPhase("done"), 0);
        return () => clearTimeout(doneTimer);
      }
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // Si sessionStorage está bloqueado, igual reproducimos 1 vez
    }

    const startTimer = setTimeout(() => setPhase("playing"), 0);
    const exitTimer = setTimeout(() => setPhase("exiting"), 1350);
    const endTimer = setTimeout(() => setPhase("done"), 1720);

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
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 transition-all duration-300 ${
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
      <p className="mt-1 text-xs font-mono text-emerald-300/90 tracking-widest">
        RESERVA AL TOQUE
      </p>

      <div className="mt-7 w-28 h-1 rounded-full bg-white/10 overflow-hidden">
        <div className="toke-anim-bar h-full w-full rounded-full bg-gradient-to-r from-lime-400 to-emerald-400" />
      </div>
    </div>
  );
}
