"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Lock } from "lucide-react";
import TokeLogoMark from "@/components/TokeLogoMark";
import { getTokeBrowserClient } from "@/lib/supabase/client";

export default function NuevaClavePage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError(null);

    if (password.length < 6) {
      setError("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setSaving(true);
    try {
      const { error: upErr } = await getTokeBrowserClient().auth.updateUser({
        password,
      });
      if (upErr) {
        const msg = upErr.message || "";
        if (/same_password|different from the old/i.test(msg)) {
          setError(
            "La nueva contraseña debe ser diferente a tu contraseña anterior."
          );
        } else if (/weak|length|character/i.test(msg)) {
          setError("Elige una contraseña más segura (mínimo 6 caracteres).");
        } else {
          setError(
            "El enlace venció o ya fue usado. Solicita uno nuevo desde Iniciar sesión."
          );
        }
        return;
      }
      setDone(true);
      redirectTimerRef.current = setTimeout(() => {
        router.replace("/login");
      }, 1800);
    } catch {
      setError("No se pudo actualizar tu contraseña. Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main
      id="contenido-principal"
      className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4 py-10"
    >
      <div className="toke-card max-w-sm w-full rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#071a12] flex items-center justify-center p-1.5">
            <TokeLogoMark className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-lg font-black text-[#071a12]">
              Nueva contraseña
            </h1>
            <p className="text-xs text-slate-500">
              Elige tu nueva clave para Toke
            </p>
          </div>
        </div>

        {done ? (
          <div className="text-center space-y-3 py-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <p className="text-sm font-extrabold text-[#071a12]">
              ¡Contraseña actualizada!
            </p>
            <p className="text-xs text-slate-600">
              Te estamos llevando a tu panel...
            </p>
            <Link
              href="/login"
              className="block w-full py-2.5 rounded-xl text-xs font-black btn-toke-primary"
            >
              Ingresar ahora
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="new-pass"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nueva contraseña *
              </label>
              <div className="relative">
                <input
                  id="new-pass"
                  type={showPass ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Mínimo 6 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

            <div>
              <label
                htmlFor="confirm-pass"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Repite la contraseña *
              </label>
              <input
                id="confirm-pass"
                type={showPass ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="Vuelve a escribirla"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl text-sm font-black btn-toke-primary disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {saving ? "Guardando..." : "Guardar nueva contraseña"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
