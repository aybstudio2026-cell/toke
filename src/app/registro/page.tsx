"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  MessageCircle,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import TokeLogoMark from "@/components/TokeLogoMark";
import { getTokeBrowserClient } from "@/lib/supabase/client";

const WA_BASE = "https://wa.me/51949174094";

export default function RegistroPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [complexName, setComplexName] = useState("");
  const [city, setCity] = useState("Trujillo");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resentMsg, setResentMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const cleanName = fullName.trim();
    const cleanComplex = complexName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2 || cleanComplex.length < 2) {
      setError("Completa tu nombre y el nombre de tu complejo deportivo.");
      return;
    }
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getTokeBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback`;

      const { data, error: signErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            product: "toke",
            full_name: cleanName,
            complex_name: cleanComplex,
            city: city.trim() || "Trujillo",
            phone: cleanPhone,
          },
        },
      });

      if (signErr) {
        if (/already registered/i.test(signErr.message)) {
          setError(
            "Ese correo ya está registrado. Intenta iniciar sesión o recuperar tu contraseña."
          );
        } else {
          setError(
            "No pudimos crear tu cuenta en este momento. Verifica tu correo e inténtalo nuevamente."
          );
        }
        return;
      }

      // Si Supabase devolvió sesión directa (confirmación por correo desactivada)
      if (data.session) {
        await supabase.rpc("register_pending_complex", {
          p_complex_name: cleanComplex,
          p_city: city.trim() || "Trujillo",
          p_phone: cleanPhone || null,
        });
        router.push("/pendiente");
        router.refresh();
        return;
      }

      setSentEmail(cleanEmail);
    } catch {
      setError("Ocurrió un error al registrar tu cuenta. Intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (!sentEmail || resending) return;
    setResending(true);
    setResentMsg(null);
    try {
      const { error: reErr } = await getTokeBrowserClient().auth.resend({
        type: "signup",
        email: sentEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      setResentMsg(
        reErr
          ? "Espera 1 minuto antes de reenviar otro correo."
          : "Te reenviamos el correo de verificación. Revisa también Spam o Promociones."
      );
    } finally {
      setResending(false);
    }
  }

  const waHref = `${WA_BASE}?text=${encodeURIComponent(
    `Hola A&B Studio, acabo de registrar mi complejo "${complexName}" (${city}) en Toke con el correo ${
      sentEmail || email
    }. Quiero coordinar mis 15 días de prueba gratis.`
  )}`;

  return (
    <main
      id="contenido-principal"
      className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-[#071a12]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Volver a Toke
          </Link>

          <div className="flex items-center justify-center gap-2.5 pt-1">
            <div className="w-11 h-11 rounded-2xl bg-[#071a12] flex items-center justify-center shadow-md">
              <TokeLogoMark className="w-7 h-7" />
            </div>
            <span className="font-black text-2xl tracking-[0.18em] text-[#071a12]">
              TOKE
            </span>
          </div>

          <h1 className="text-xl font-black text-[#071a12]">
            {sentEmail
              ? "¡Revisa tu correo!"
              : "Registra tu complejo (15 días gratis)"}
          </h1>
          <p className="text-xs text-slate-600 max-w-sm mx-auto">
            {sentEmail
              ? "Te enviamos un enlace para confirmar tu correo electrónico."
              : "Crea tu cuenta básica en 1 minuto. Tus 15 días gratis recién empiezan cuando coordinemos y activemos tus canchas."}
          </p>
        </div>

        {sentEmail ? (
          <div className="toke-card rounded-3xl p-6 space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
              <Mail className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-slate-500">Correo enviado a:</p>
              <p className="font-mono font-bold text-sm text-[#071a12] break-all">
                {sentEmail}
              </p>
            </div>

            <div className="text-left p-4 rounded-2xl bg-[#f4f7f4] border border-[#dce5df] space-y-2 text-xs text-slate-700">
              <p className="font-bold text-[#071a12]">¿Qué sigue?</p>
              <p className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>1.</strong> Abre el correo de{" "}
                  <strong>Toke · A&amp;B Studio</strong> y toca{" "}
                  <strong>Confirmar mi cuenta</strong>.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>2.</strong> Escríbenos por WhatsApp para cargar tus
                  canchas y activar tus <strong>15 días gratis</strong>.
                </span>
              </p>
            </div>

            <div className="space-y-2.5">
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                Avisar por WhatsApp para activar mi prueba
              </a>

              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="w-full py-2.5 rounded-xl text-xs font-bold btn-toke-secondary inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`}
                />
                {resending ? "Reenviando..." : "No me llegó, reenviar correo"}
              </button>
            </div>

            {resentMsg && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                {resentMsg}
              </p>
            )}

            <p className="text-xs text-slate-500 pt-1">
              ¿Ya confirmaste tu correo?{" "}
              <Link
                href="/login"
                className="font-bold text-emerald-700 hover:underline"
              >
                Iniciar sesión
              </Link>
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="toke-card rounded-3xl p-6 space-y-3.5"
          >
            <div>
              <label
                htmlFor="reg-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Tu nombre y apellido *
              </label>
              <input
                id="reg-name"
                type="text"
                required
                autoComplete="name"
                placeholder="Ej. Carlos Mendoza"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="reg-complex"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nombre de tu complejo deportivo *
              </label>
              <input
                id="reg-complex"
                type="text"
                required
                placeholder="Ej. Complejo El Golazo"
                value={complexName}
                onChange={(e) => setComplexName(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="reg-city"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Ciudad *
                </label>
                <input
                  id="reg-city"
                  type="text"
                  required
                  placeholder="Ej. Trujillo, Lima, Piura..."
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-phone"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  WhatsApp *
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="999 888 777"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Correo electrónico *
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="reg-pass"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Crea una contraseña *
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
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
              disabled={submitting}
              className="w-full py-3 rounded-xl text-sm font-black btn-toke-primary disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              {submitting ? "Creando cuenta..." : "Crear cuenta gratis"}
            </button>

            <p className="text-center text-xs text-slate-500 pt-1">
              ¿Ya tienes cuenta?{" "}
              <Link
                href="/login"
                className="font-bold text-emerald-700 hover:underline"
              >
                Ingresar a mi panel
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
