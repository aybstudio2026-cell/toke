import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Página no encontrada",
};

export default function NotFound() {
  return (
    <main
      id="contenido-principal"
      className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4"
    >
      <div className="toke-card max-w-md w-full rounded-3xl p-8 text-center space-y-4">
        <p className="font-mono text-xs font-bold text-emerald-700">
          ERROR 404
        </p>
        <h1 className="text-2xl font-extrabold">
          Cancha o enlace no encontrado
        </h1>
        <p className="text-sm text-slate-600">
          El complejo o enlace de reserva que abriste no existe o ya no está
          activo.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-black btn-toke-primary"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a Toke
        </Link>
      </div>
    </main>
  );
}
