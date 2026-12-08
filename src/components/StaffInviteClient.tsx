"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import TokeLogoMark from "@/components/TokeLogoMark";
import { getTokeBrowserClient } from "@/lib/supabase/client";

interface InviteInfo {
  complex_name: string | null;
  complex_slug: string | null;
  invitee_name: string | null;
  role: string | null;
  is_valid: boolean;
  expires_at: string | null;
}

export default function StaffInviteClient({ token }: { token: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resentMsg, setResentMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadInvite() {
      try {
        const supabase = getTokeBrowserClient();
        const [{ data }, { data: authData }] = await Promise.all([
          supabase.rpc("get_staff_invite_info", { p_token: token }),
          supabase.auth.getUser(),
        ]);
        const row = (Array.isArray(data) ? data[0] : data) as
          | InviteInfo
          | undefined;
        if (active) {
          setInfo(row || null);
          setCurrentUserEmail(authData.user?.email || null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadInvite();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleAcceptWithCurrentSession() {
    if (submitting || !info?.is_valid) return;
    setSubmitting(true);
    setError(null);
    try {
      const { data: accData, error: accErr } = await getTokeBrowserClient().rpc(
        "accept_staff_invite",
        { p_token: token }
      );
      if (accErr) throw accErr;
      const acc = Array.isArray(accData) ? accData[0] : accData;
      router.replace(`/${acc?.slug || info.complex_slug || "demo-gol"}/panel`);
      router.refresh();
    } catch {
      setError("No se pudo activar la invitación. Pide un nuevo enlace.");
      setSubmitting(false);
    }
  }

  async function handleSwitchAccount() {
    await getTokeBrowserClient().auth.signOut();
    setCurrentUserEmail(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !info?.is_valid) return;
    setSubmitting(true);
    setError(null);

    try {
      const supabase = getTokeBrowserClient();
      const cleanEmail = email.trim().toLowerCase();

      if (mode === "signup") {
        if (password.length < 6) {
          setError("La contraseña debe tener al menos 6 caracteres.");
          setSubmitting(false);
          return;
        }
        const { data, error: signErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              product: "toke",
              full_name: info.invitee_name || "Encargado",
              complex_name: info.complex_name || "",
              staff_invite_token: token,
            },
          },
        });
        if (signErr) {
          if (/already registered/i.test(signErr.message)) {
            setMode("login");
            setError(
              "Ese correo ya tiene cuenta. Cambiamos a 'Ya tengo cuenta', ingresa tu contraseña."
            );
          } else {
            setError("No se pudo crear tu cuenta. Revisa el correo ingresado.");
          }
          setSubmitting(false);
          return;
        }

        if (!data.session) {
          setSentEmail(cleanEmail);
          setSubmitting(false);
          return;
        }
      } else {
        const { error: logErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (logErr) {
          setError("Correo o contraseña incorrectos.");
          setSubmitting(false);
          return;
        }
      }

      const { data: accData, error: accErr } = await supabase.rpc(
        "accept_staff_invite",
        { p_token: token }
      );
      if (accErr) throw accErr;
      const acc = Array.isArray(accData) ? accData[0] : accData;
      router.replace(`/${acc?.slug || info.complex_slug || "demo-gol"}/panel`);
      router.refresh();
    } catch {
      setError("No se pudo activar la invitación. Pide un nuevo enlace.");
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
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      setResentMsg(
        reErr
          ? "Espera 1 minuto antes de reenviar otro correo."
          : "Correo reenviado. Revisa también Spam o Promociones."
      );
    } finally {
      setResending(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f4f7f4] text-slate-500 flex items-center justify-center text-sm font-mono">
        Validando invitación...
      </div>
    );
  }

  if (!info || !info.is_valid) {
    return (
      <main className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4">
        <div className="toke-card max-w-sm w-full rounded-3xl p-7 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
          <h1 className="text-lg font-extrabold">Invitación vencida o usada</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Este enlace ya fue utilizado o expiró. Pídele al dueño del complejo
            que genere uno nuevo desde <strong>Configuración → Equipo</strong>.
          </p>
          <Link
            href="/login"
            className="block w-full py-3 rounded-xl text-xs font-black btn-toke-dark"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      </main>
    );
  }

  const roleLabel =
    info.role === "MANAGER" ? "Administrador" : "Encargado de turno";

  return (
    <main
      id="contenido-principal"
      className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#071a12] flex items-center justify-center mx-auto shadow-md">
            <TokeLogoMark className="w-7 h-7" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
            <ShieldCheck className="w-3.5 h-3.5" />
            Invitación de equipo · {roleLabel}
          </span>
          <h1 className="text-xl font-black text-[#071a12]">
            Únete a {info.complex_name}
          </h1>
          <p className="text-xs text-slate-600">
            Hola <strong>{info.invitee_name}</strong>, crea tu acceso para
            operar la agenda y el escáner QR en puerta.
          </p>
        </div>

        {sentEmail ? (
          <div className="toke-card rounded-3xl p-6 text-center space-y-4">
            <Mail className="w-10 h-10 text-emerald-700 mx-auto" />
            <h2 className="text-base font-extrabold">¡Revisa tu correo!</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Enviamos un enlace de confirmación a{" "}
              <strong className="font-mono break-all">{sentEmail}</strong>. Al
              tocar <strong>Confirmar mi correo</strong> entrarás
              automáticamente al panel de <strong>{info.complex_name}</strong>.
            </p>
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>Tu invitación quedó vinculada a tu correo.</span>
            </div>
            <button
              type="button"
              disabled={resending}
              onClick={handleResend}
              className="w-full py-2.5 rounded-xl text-xs font-bold btn-toke-secondary inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`}
              />
              {resending ? "Reenviando..." : "Reenviar correo de confirmación"}
            </button>
            {resentMsg && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                {resentMsg}
              </p>
            )}
            <p className="text-xs text-slate-500">
              ¿Ya confirmaste?{" "}
              <Link
                href="/login"
                className="font-bold text-emerald-700 hover:underline"
              >
                Iniciar sesión
              </Link>
            </p>
          </div>
        ) : currentUserEmail ? (
          <div className="toke-card rounded-3xl p-6 text-center space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Tienes sesión iniciada como{" "}
              <strong className="font-mono text-[#071a12]">
                {currentUserEmail}
              </strong>
              . Confirma si deseas aceptar esta invitación con esa cuenta o
              cambiar de usuario.
            </p>
            {error && (
              <p
                role="alert"
                className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
              >
                {error}
              </p>
            )}
            <div className="space-y-2">
              <button
                type="button"
                disabled={submitting}
                onClick={handleAcceptWithCurrentSession}
                className="w-full py-3 rounded-xl text-xs font-black btn-toke-primary disabled:opacity-50"
              >
                {submitting
                  ? "Activando acceso..."
                  : `Sí, unirme como ${roleLabel}`}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSwitchAccount}
                className="w-full py-2.5 rounded-xl text-xs font-bold btn-toke-secondary inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Usar otra cuenta (cerrar sesión)
              </button>
            </div>
          </div>
        ) : (
          <div className="toke-card rounded-3xl p-6 space-y-4">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#f4f7f4] border border-[#dce5df]">
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  mode === "signup"
                    ? "bg-[#071a12] text-[#a3e635]"
                    : "text-slate-600"
                }`}
              >
                Soy nuevo
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  mode === "login"
                    ? "bg-[#071a12] text-[#a3e635]"
                    : "text-slate-600"
                }`}
              >
                Ya tengo cuenta
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="inv-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tu correo electrónico *
                </label>
                <input
                  id="inv-email"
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
                  htmlFor="inv-pass"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {mode === "signup" ? "Crea una contraseña *" : "Contraseña *"}
                </label>
                <div className="relative">
                  <input
                    id="inv-pass"
                    type={showPass ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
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
                {submitting
                  ? "Activando acceso..."
                  : mode === "signup"
                  ? "Aceptar y crear acceso"
                  : "Iniciar sesión y aceptar"}
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
