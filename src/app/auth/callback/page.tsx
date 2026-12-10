"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import TokeLogoMark from "@/components/TokeLogoMark";
import { getTokeBrowserClient } from "@/lib/supabase/client";

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [state, setState] = useState<"processing" | "verified_login" | "error">(
    "processing"
  );
  const [detail, setDetail] = useState("Confirmando tu correo en Toke...");

  useEffect(() => {
    let active = true;

    async function completeAuth() {
      try {
        const supabase = getTokeBrowserClient();
        const code = searchParams.get("code");
        const tokenHash = searchParams.get("token_hash");
        const type = searchParams.get("type");
        const nextPath = searchParams.get("next");
        const hashStr =
          typeof window !== "undefined" ? window.location.hash : "";
        const hashHasRecovery = hashStr.includes("type=recovery");
        const urlError =
          searchParams.get("error") ||
          searchParams.get("error_code") ||
          (hashStr.includes("error=") ? "hash_error" : null);
        const isRecovery =
          type === "recovery" ||
          nextPath === "/nueva-clave" ||
          hashHasRecovery;

        if (urlError) {
          if (active) {
            setState("error");
            setDetail(
              isRecovery
                ? "El enlace de recuperación venció o ya fue utilizado. Solicita uno nuevo desde Iniciar sesión."
                : "El enlace de verificación venció o ya fue utilizado. Intenta iniciar sesión o solicita uno nuevo."
            );
          }
          return;
        }

        if (code) {
          // Si detectSessionInUrl ya consumió el code automáticamente, evitar doble exchange
          const {
            data: { user: existingUser },
          } = await supabase.auth.getUser();
          if (!existingUser) {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (error) {
              const {
                data: { user: retryUser },
              } = await supabase.auth.getUser();
              if (!retryUser) {
                if (active) {
                  setState(isRecovery ? "error" : "verified_login");
                  setDetail(
                    isRecovery
                      ? "El enlace de recuperación venció o se abrió en otro navegador. Solicita uno nuevo desde Iniciar sesión."
                      : "¡Tu correo fue verificado! Inicia sesión con tu correo y contraseña para continuar."
                  );
                }
                return;
              }
            }
          }
        } else if (tokenHash && type) {
          const { error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: type as "signup" | "recovery" | "email" | "invite",
          });
          if (error) {
            if (active) {
              setState("error");
              setDetail(
                "El enlace venció o ya fue utilizado. Intenta iniciar sesión o solicita uno nuevo."
              );
            }
            return;
          }
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          if (active) {
            setState(isRecovery ? "error" : "verified_login");
            setDetail(
              isRecovery
                ? "El enlace de recuperación ya no es válido. Solicita uno nuevo desde Iniciar sesión."
                : "¡Tu correo está confirmado! Inicia sesión con tu contraseña para continuar."
            );
          }
          return;
        }

        if (isRecovery) {
          router.replace("/nueva-clave");
          return;
        }

        // Si vino desde una invitación de empleado (/invitacion/[token]), aceptarla
        const meta = (user.user_metadata || {}) as Record<string, string>;
        if (meta.staff_invite_token) {
          await supabase.rpc("accept_staff_invite", {
            p_token: meta.staff_invite_token,
          });
        } else if (meta.complex_name) {
          // Registrar complejo pendiente si vino desde /registro
          await supabase.rpc("register_pending_complex", {
            p_complex_name: meta.complex_name,
            p_city: meta.city || "Trujillo",
            p_phone: meta.phone || null,
          });
        }

        const { data: statusRows } = await supabase.rpc(
          "get_my_complex_status"
        );
        const st = Array.isArray(statusRows) ? statusRows[0] : statusRows;

        if (!active) return;

        if (st?.is_super_admin) {
          router.replace("/admin");
          return;
        }

        if (st?.complex_active && st?.access_active && st?.slug) {
          router.replace(`/${st.slug}/panel`);
          return;
        }

        router.replace("/pendiente");
      } catch {
        if (active) {
          setState("error");
          setDetail(
            "No pudimos validar el enlace o ya fue usado. Intenta iniciar sesión."
          );
        }
      }
    }

    const t = setTimeout(() => {
      void completeAuth();
    }, 100);

    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [router, searchParams]);

  return (
    <main
      id="contenido-principal"
      className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4"
    >
      <div className="toke-card max-w-sm w-full rounded-3xl p-7 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#071a12] flex items-center justify-center mx-auto">
          <TokeLogoMark className="w-7 h-7" />
        </div>

        {state === "processing" ? (
          <>
            <Loader2 className="w-6 h-6 text-emerald-700 animate-spin mx-auto" />
            <h1 className="text-base font-extrabold">Verificando cuenta</h1>
            <p className="text-xs text-slate-600">{detail}</p>
          </>
        ) : state === "verified_login" ? (
          <>
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <h1 className="text-base font-extrabold">¡Correo verificado!</h1>
            <p className="text-xs text-slate-600 leading-relaxed">{detail}</p>
            <Link
              href="/login"
              className="block w-full py-3 rounded-xl text-xs font-black btn-toke-primary"
            >
              Iniciar sesión ahora
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-base font-extrabold">Enlace no disponible</h1>
            <p className="text-xs text-slate-600 leading-relaxed">{detail}</p>
            <Link
              href="/login"
              className="block w-full py-3 rounded-xl text-xs font-black btn-toke-dark"
            >
              Ir a iniciar sesión
            </Link>
          </>
        )}
      </div>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f4f7f4] text-slate-500 flex items-center justify-center text-sm font-mono">
          Verificando cuenta...
        </div>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
