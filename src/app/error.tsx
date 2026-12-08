"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("Toke error boundary:", error);
  }, [error]);

  return (
    <main className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4">
      <div className="toke-card max-w-md w-full rounded-3xl p-8 text-center space-y-4">
        <p className="font-mono text-xs font-bold text-rose-600">
          ERROR INESPERADO
        </p>
        <h1 className="text-xl font-extrabold">No se pudo cargar Toke</h1>
        <p className="text-xs text-slate-600">
          Ocurrió un fallo temporal. Intenta nuevamente en unos segundos.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => (reset ? reset() : window.location.reload())}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold btn-toke-primary"
          >
            <RefreshCw className="w-4 h-4" />
            Reintentar
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl text-xs font-semibold btn-toke-secondary"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
