"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  LogOut,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import TokeLogoMark from "@/components/TokeLogoMark";
import { getTokeBrowserClient } from "@/lib/supabase/client";

const WA_BASE = "https://wa.me/51949174094";

interface PendingStatus {
  complex_id: string | null;
  slug: string | null;
  complex_name: string | null;
  city: string | null;
  phone: string | null;
  complex_active: boolean;
  access_active: boolean;
  is_super_admin: boolean;
}

export default function PendientePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [email, setEmail] = useState("");
  const [fallbackComplex, setFallbackComplex] = useState("");
  const [fallbackCity, setFallbackCity] = useState("");
  const [status, setStatus] = useState<PendingStatus | null>(null);

  const checkStatus = useCallback(async () => {
    setChecking(true);
    try {
      const supabase = getTokeBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setEmail(user.email || "");

      // Garantiza que exista el complejo pendiente solo si es registro de dueño (no empleado STAFF)
      const meta = (user.user_metadata || {}) as Record<string, string>;
      if (meta.complex_name && !meta.staff_invite_token) {
        setFallbackComplex(meta.complex_name);
        setFallbackCity(meta.city || "");
        await supabase.rpc("register_pending_complex", {
          p_complex_name: meta.complex_name,
          p_city: meta.city || "Trujillo",
          p_phone: meta.phone || null,
        });
      }

      const { data } = await supabase.rpc("get_my_complex_status");
      const row = (Array.isArray(data) ? data[0] : data) as
        | PendingStatus
        | undefined;

      if (row?.is_super_admin) {
        router.replace("/admin");
        return;
      }

      if (row?.complex_active && row?.access_active && row?.slug) {
        router.replace(`/${row.slug}/panel`);
        return;
      }

      setStatus(row || null);
    } finally {
      setLoading(false);
      setChecking(false);
    }
  }, [router]);

  useEffect(() => {
    const t = setTimeout(() => {
      void checkStatus();
    }, 0);
    return () => clearTimeout(t);
  }, [checkStatus]);

  async function handleSignOut() {
    await getTokeBrowserClient().auth.signOut();
    router.replace("/login");
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f4f7f4] text-slate-500 flex items-center justify-center text-sm font-mono">
        Verificando estado de tu cuenta...
      </div>
    );
  }

  const complexLabel =
    status?.complex_name || fallbackComplex || "mi complejo deportivo";
  const cityLabel = status?.city || fallbackCity;
  const waHref = `${WA_BASE}?text=${encodeURIComponent(
    `Hola A&B Studio, ya verifiqué mi correo (${email}) para "${complexLabel}" (${
      cityLabel || "Perú"
    }) en Toke. Quedo atento para configurar mis canchas e iniciar los 15 días de prueba gratis.`
  )}`;

  return (
    <main
      id="contenido-principal"
      className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4 py-10"
    >
      <div className="toke-card max-w-md w-full rounded-3xl p-6 sm:p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-[#071a12] flex items-center justify-center mx-auto">
          <TokeLogoMark className="w-7 h-7" />
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800">
          <Clock className="w-3.5 h-3.5" />
          Pendiente de activación · Piloto 15 días
        </span>

        <div className="space-y-1.5">
          <h1 className="text-xl font-black text-[#071a12]">
            ¡Tu correo ya está verificado!
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Recibimos el registro de <strong>{complexLabel}</strong>. Tus{" "}
            <strong>15 días gratis aún no empiezan a correr</strong>: los
            activamos apenas conversemos por WhatsApp y dejemos listas tus
            canchas y tarifas.
          </p>
        </div>

        <div className="text-left p-4 rounded-2xl bg-[#f4f7f4] border border-[#dce5df] space-y-1.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Complejo</span>
            <span className="font-bold text-[#071a12] truncate">
              {complexLabel}
            </span>
          </div>
          {cityLabel && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Ciudad</span>
              <span className="font-semibold text-slate-700">{cityLabel}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Correo</span>
            <span className="font-mono text-slate-700 truncate">{email}</span>
          </div>
          <div className="flex justify-between gap-2 pt-1.5 border-t border-[#dce5df]">
            <span className="text-slate-500">Estado</span>
            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Correo confirmado
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="w-full py-3 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            Coordinar activación por WhatsApp
          </a>

          <button
            type="button"
            disabled={checking}
            onClick={() => void checkStatus()}
            className="w-full py-2.5 rounded-xl text-xs font-bold btn-toke-secondary inline-flex items-center justify-center gap-1.5"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`}
            />
            Ya me activaron, entrar a mi panel
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
          <Link href="/" className="text-slate-500 hover:text-[#071a12]">
            Ir al inicio
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1 text-rose-600 font-semibold hover:underline"
          >
            <LogOut className="w-3.5 h-3.5" />
            Cerrar sesión
          </button>
        </div>
      </div>
    </main>
  );
}
