"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock } from "lucide-react";
import TokeLogoMark from "@/components/TokeLogoMark";
import {
  getPublicBrowserClient,
  getTokeBrowserClient,
} from "@/lib/supabase/client";

export default function TokeLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      const toke = getTokeBrowserClient();
      const pub = getPublicBrowserClient();

      const { data: authData, error: authErr } =
        await toke.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (authErr || !authData.user) {
        if (authErr && /email not confirmed/i.test(authErr.message)) {
          setError(
            "Todavía no confirmas tu correo electrónico. Revisa tu bandeja de entrada (o Spam) y haz clic en Confirmar mi correo."
          );
        } else {
          setError("Correo o contraseña incorrectos.");
        }
        setLoading(false);
        return;
      }

      const { data: profile } = await pub
        .from("profiles")
        .select("global_role, is_active")
        .eq("user_id", authData.user.id)
        .maybeSingle();

      if (profile?.is_active && profile.global_role === "SUPER_ADMIN") {
        router.push("/admin");
        router.refresh();
        return;
      }

      // Si vino desde /registro y verificó correo desde otro dispositivo, asegurar complejo pendiente
      const meta = (authData.user.user_metadata || {}) as Record<
        string,
        string
      >;
      if (meta.complex_name) {
        await toke.rpc("register_pending_complex", {
          p_complex_name: meta.complex_name,
          p_city: meta.city || "Trujillo",
          p_phone: meta.phone || null,
        });
      }

      const { data: statusRows } = await toke.rpc("get_my_complex_status");
      const st = Array.isArray(statusRows) ? statusRows[0] : statusRows;

      if (
        (st?.complex_id && (!st.complex_active || !st.access_active)) ||
        (!st?.complex_id && Boolean(meta.complex_name))
      ) {
        router.push("/pendiente");
        router.refresh();
        return;
      }

      if (st?.complex_active && st?.access_active && st?.slug) {
        router.push(`/${st.slug}/panel`);
        router.refresh();
        return;
      }

      await toke.auth.signOut();
      setError(
        "Tu cuenta no tiene acceso activo a Toke. Registra tu complejo o contacta a A&B Studio."
      );
      setLoading(false);
      return;
    } catch {
      setError("Error de conexión. Intenta nuevamente.");
      setLoading(false);
    }
  }

  return (
    <main
      id="contenido-principal"
      className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex flex-col justify-center px-4 py-10"
    >
      <div className="w-full max-w-sm mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#071a12] mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a Toke
        </Link>

        <div className="toke-card rounded-3xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#071a12] flex items-center justify-center p-1.5">
              <TokeLogoMark className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-wider text-[#071a12]">
                TOKE
              </h1>
              <p className="text-xs text-slate-500">Panel de dueños y staff</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="toke-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Correo electrónico
              </label>
              <input
                id="toke-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dueno@complejo.com"
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="toke-pass"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="toke-pass"
                  type={showPass ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-white border border-slate-300 pl-3.5 pr-10 py-2.5 text-base sm:text-sm text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-900"
                >
                  {showPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-black btn-toke-dark disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4 text-[#a3e635]" />
              {loading ? "Verificando..." : "Ingresar al panel"}
            </button>

            <p className="text-center text-xs text-slate-500 pt-1">
              ¿Aún no usas Toke?{" "}
              <Link
                href="/registro"
                className="font-bold text-emerald-700 hover:underline"
              >
                Registra tu complejo gratis
              </Link>
            </p>
          </form>
        </div>
      </div>
    </main>
  );
}
