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
        setError("Correo o contraseña incorrectos.");
        setLoading(false);
        return;
      }

      const { data: profile } = await pub
        .from("profiles")
        .select("global_role, is_active")
        .eq("user_id", authData.user.id)
        .maybeSingle();

      if (profile?.is_active && profile.global_role === "SUPER_ADMIN") {
        const { data: firstComplex } = await toke
          .from("complexes")
          .select("slug")
          .eq("is_active", true)
          .limit(1)
          .maybeSingle();

        router.push(`/${firstComplex?.slug || "demo-gol"}/panel`);
        router.refresh();
        return;
      }

      const [{ data: prodAccess }, { data: membership }] = await Promise.all([
        pub
          .from("user_product_access")
          .select("is_active")
          .eq("user_id", authData.user.id)
          .eq("product_code", "toke")
          .eq("is_active", true)
          .maybeSingle(),
        toke
          .from("complex_members")
          .select("complex_id")
          .eq("user_id", authData.user.id)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle(),
      ]);

      if (!prodAccess?.is_active || !membership?.complex_id) {
        await toke.auth.signOut();
        setError(
          "Tu cuenta no tiene acceso activo a Toke. Contacta a A&B Studio."
        );
        setLoading(false);
        return;
      }

      const { data: complex } = await toke
        .from("complexes")
        .select("slug")
        .eq("id", membership.complex_id)
        .maybeSingle();

      router.push(`/${complex?.slug || "demo-gol"}/panel`);
      router.refresh();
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
          </form>
        </div>
      </div>
    </main>
  );
}
