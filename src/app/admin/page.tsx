"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  Lock,
  LogOut,
  MessageCircle,
  Power,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import TokeLogoMark from "@/components/TokeLogoMark";
import TokeModal from "@/components/TokeModal";
import {
  getPublicBrowserClient,
  getTokeBrowserClient,
} from "@/lib/supabase/client";
import { buildWhatsAppUrl, formatDateTimePeru } from "@/lib/time";

interface AdminComplexRow {
  complex_id: string;
  slug: string;
  name: string;
  city: string;
  phone: string | null;
  plan: string;
  is_active: boolean;
  trial_ends_at: string | null;
  created_at: string;
  owner_name: string;
  owner_email: string;
  email_confirmed: boolean;
  courts_count: number;
  sub_status: string | null;
  sub_is_blocked: boolean | null;
  sub_days_left: number | null;
  sub_expires_at: string | null;
}

export default function TokeSuperAdminPage() {
  const router = useRouter();
  const [auth, setAuth] = useState<"checking" | "denied" | "ok">("checking");
  const [rows, setRows] = useState<AdminComplexRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Modal de confirmación para aprobar e iniciar piloto (15 días por defecto)
  const [approveTarget, setApproveTarget] = useState<AdminComplexRow | null>(
    null
  );
  const [trialDays, setTrialDays] = useState("15");

  const loadComplexes = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await getTokeBrowserClient().rpc(
        "list_admin_complexes"
      );
      if (error) throw error;
      setRows((data ?? []) as AdminComplexRow[]);
    } catch {
      setMsg({
        type: "err",
        text: "No se pudo cargar la lista de complejos. Verifica haber ejecutado 05_toke_onboarding_aprobacion.sql.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function verifySuperAdmin() {
      try {
        const toke = getTokeBrowserClient();
        const pub = getPublicBrowserClient();
        const {
          data: { user },
        } = await toke.auth.getUser();

        if (!user) {
          if (active) setAuth("denied");
          return;
        }

        const { data: profile } = await pub
          .from("profiles")
          .select("global_role, is_active")
          .eq("user_id", user.id)
          .maybeSingle();

        if (profile?.is_active && profile.global_role === "SUPER_ADMIN") {
          if (active) setAuth("ok");
        } else {
          if (active) setAuth("denied");
        }
      } catch {
        if (active) setAuth("denied");
      }
    }
    void verifySuperAdmin();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (auth !== "ok") return;
    const t = setTimeout(() => {
      void loadComplexes();
    }, 0);
    return () => clearTimeout(t);
  }, [auth, loadComplexes]);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(t);
  }, [msg]);

  const pendingRows = useMemo(
    () =>
      rows.filter(
        (r) =>
          !r.is_active &&
          !r.trial_ends_at &&
          !r.sub_expires_at &&
          r.courts_count === 0
      ),
    [rows]
  );
  const pausedRows = useMemo(
    () =>
      rows.filter(
        (r) =>
          !r.is_active &&
          (Boolean(r.trial_ends_at) ||
            Boolean(r.sub_expires_at) ||
            r.courts_count > 0)
      ),
    [rows]
  );
  const activeRows = useMemo(() => rows.filter((r) => r.is_active), [rows]);

  const kpis = useMemo(() => {
    const inTrial = activeRows.filter(
      (r) => r.sub_status === "TRIAL" && !r.sub_is_blocked
    ).length;
    const blocked =
      activeRows.filter((r) => r.sub_is_blocked).length + pausedRows.length;
    return {
      pending: pendingRows.length,
      active: activeRows.length,
      inTrial,
      blocked,
    };
  }, [pendingRows, pausedRows, activeRows]);

  async function handleConfirmApprove(e: React.FormEvent) {
    e.preventDefault();
    if (!approveTarget) return;
    const days = Math.max(1, Math.min(90, Number(trialDays) || 15));
    setBusyId(approveTarget.complex_id);
    setMsg(null);
    try {
      const { error } = await getTokeBrowserClient().rpc(
        "approve_complex_pilot",
        {
          p_complex_id: approveTarget.complex_id,
          p_trial_days: days,
        }
      );
      if (error) throw error;
      setMsg({
        type: "ok",
        text: `¡"${approveTarget.name}" aprobado! Su piloto de ${days} días empezó hoy y ya figura en A&B Studio Admin.`,
      });
      setApproveTarget(null);
      await loadComplexes();
    } catch {
      setMsg({
        type: "err",
        text: "No se pudo aprobar el complejo. Revisa tu conexión e inténtalo de nuevo.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(row: AdminComplexRow) {
    setBusyId(row.complex_id);
    setMsg(null);
    try {
      const { error } = await getTokeBrowserClient().rpc("set_complex_active", {
        p_complex_id: row.complex_id,
        p_active: !row.is_active,
      });
      if (error) throw error;
      setMsg({
        type: "ok",
        text: !row.is_active
          ? `"${row.name}" reactivado.`
          : `"${row.name}" pausado.`,
      });
      await loadComplexes();
    } catch {
      setMsg({ type: "err", text: "No se pudo actualizar el estado." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSignOut() {
    await getTokeBrowserClient().auth.signOut();
    router.replace("/login");
  }

  if (auth === "checking") {
    return (
      <div className="min-h-screen bg-[#f4f7f4] text-slate-500 flex items-center justify-center text-sm font-mono">
        Verificando acceso Super Admin...
      </div>
    );
  }

  if (auth === "denied") {
    return (
      <main
        id="contenido-principal"
        className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4"
      >
        <div className="toke-card max-w-sm w-full rounded-3xl p-6 text-center space-y-4">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <h1 className="text-lg font-extrabold">Solo Super Admin</h1>
          <p className="text-xs text-slate-600">
            Inicia sesión con tu cuenta de fundador de A&amp;B Studio para
            aprobar pilotos y gestionar complejos de Toke.
          </p>
          <Link
            href="/login"
            className="block w-full py-3 rounded-xl text-sm font-black btn-toke-dark"
          >
            Iniciar sesión
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7f4] text-[#071a12]">
      {/* Toast flotante */}
      {msg && (
        <div
          role="status"
          className={`fixed top-4 right-4 left-4 sm:left-auto z-50 sm:max-w-md px-4 py-3 rounded-2xl text-xs font-bold border shadow-xl flex items-start justify-between gap-3 ${
            msg.type === "ok"
              ? "bg-[#071a12] border-[#a3e635]/50 text-[#a3e635]"
              : "bg-rose-600 border-rose-400 text-white"
          }`}
        >
          <span className="leading-snug">{msg.text}</span>
          <button
            type="button"
            onClick={() => setMsg(null)}
            aria-label="Cerrar aviso"
            className="shrink-0 opacity-80 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <header className="bg-[#071a12] text-white border-b border-emerald-950 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0e2b1e] border border-emerald-400/25 flex items-center justify-center">
              <TokeLogoMark className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-black tracking-wider leading-tight">
                TOKE · SUPER ADMIN
              </p>
              <p className="text-[10px] font-mono text-[#a3e635]">
                APROBACIÓN DE PILOTOS &amp; COMPLEJOS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://abstudio-web.vercel.app/admin"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0e2b1e] hover:bg-[#163d2b] border border-emerald-400/25 text-xs font-bold text-[#a3e635]"
            >
              A&amp;B Studio Admin
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => void loadComplexes()}
              disabled={loading}
              aria-label="Actualizar"
              className="p-2 rounded-xl bg-[#0e2b1e] text-emerald-100 hover:bg-[#163d2b]"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Cerrar sesión"
              className="p-2 rounded-xl bg-rose-950/80 text-rose-300 hover:bg-rose-900"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main
        id="contenido-principal"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8"
      >
        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300">
            <p className="text-xs font-semibold text-amber-900">
              Por aprobar (Nuevos)
            </p>
            <p className="text-2xl font-black font-mono text-amber-700 mt-1">
              {kpis.pending}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#071a12] text-white">
            <p className="text-xs text-emerald-200">Complejos activos</p>
            <p className="text-2xl font-black font-mono text-[#a3e635] mt-1">
              {kpis.active}
            </p>
          </div>
          <div className="p-4 rounded-2xl toke-card">
            <p className="text-xs text-slate-500">En piloto 15 días</p>
            <p className="text-2xl font-black font-mono text-emerald-700 mt-1">
              {kpis.inTrial}
            </p>
          </div>
          <div className="p-4 rounded-2xl toke-card">
            <p className="text-xs text-slate-500">Pilotos vencidos</p>
            <p className="text-2xl font-black font-mono text-rose-600 mt-1">
              {kpis.blocked}
            </p>
          </div>
        </div>

        {/* SECCIÓN 1: SOLICITUDES PENDIENTES */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black text-[#071a12] inline-flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-600" />
                Solicitudes pendientes de aprobación ({pendingRows.length})
              </h2>
              <p className="text-xs text-slate-500">
                Conversa primero por WhatsApp y presiona{" "}
                <strong>Aprobar e iniciar 15 días</strong> para arrancar su
                prueba gratuita.
              </p>
            </div>
          </div>

          {pendingRows.length === 0 ? (
            <div className="toke-card rounded-3xl p-8 text-center text-xs text-slate-500">
              No hay solicitudes nuevas pendientes por ahora.
            </div>
          ) : (
            <div className="space-y-3">
              {pendingRows.map((row) => {
                const waUrl = buildWhatsAppUrl(
                  row.phone,
                  `Hola ${row.owner_name}, te saluda A&B Studio por tu registro de "${row.name}" en Toke. ¿Conversamos unos minutos para configurar tus canchas e iniciar tus 15 días gratis?`
                );
                return (
                  <article
                    key={row.complex_id}
                    className="toke-card rounded-2xl p-4 sm:p-5 border-amber-300 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-base text-[#071a12]">
                          {row.name}
                        </h3>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          /{row.slug}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            row.email_confirmed
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {row.email_confirmed
                            ? "✓ Correo verificado"
                            : "Falta verificar correo"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">
                        <strong>{row.owner_name}</strong> · {row.owner_email} ·{" "}
                        {row.city}
                        {row.phone ? ` · Tel: ${row.phone}` : ""}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Registrado: {formatDateTimePeru(row.created_at)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2.5 rounded-xl text-xs font-bold btn-toke-secondary inline-flex items-center gap-1.5 text-emerald-800"
                        >
                          <MessageCircle className="w-4 h-4 text-emerald-600" />
                          WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={busyId === row.complex_id}
                        onClick={() => {
                          setTrialDays("15");
                          setApproveTarget(row);
                        }}
                        className="px-4 py-2.5 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Aprobar e iniciar 15 días
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* SECCIÓN 2: COMPLEJOS ACTIVOS */}
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-black text-[#071a12] inline-flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
              Complejos activos en Toke ({activeRows.length})
            </h2>
            <p className="text-xs text-slate-500">
              Entra directo a configurar canchas/tarifas de cualquier cliente o
              gestiona sus pagos mensuales desde A&amp;B Studio Admin.
            </p>
          </div>

          <div className="space-y-3">
            {activeRows.map((row) => (
              <article
                key={row.complex_id}
                className="toke-card rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-extrabold text-base text-[#071a12]">
                      {row.name}
                    </h3>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      /{row.slug}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {row.courts_count}{" "}
                      {row.courts_count === 1 ? "cancha" : "canchas"}
                    </span>
                    {row.sub_is_blocked ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        Vencido / Pausado
                      </span>
                    ) : row.sub_status === "TRIAL" &&
                      row.sub_days_left !== null ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        Piloto · Quedan {row.sub_days_left} días
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 text-emerald-950 border border-lime-300">
                        Activo ({row.plan})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    {row.owner_name}
                    {row.owner_email ? ` · ${row.owner_email}` : ""} ·{" "}
                    {row.city}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={`/${row.slug}/config?tab=courts`}
                    className="px-3 py-2 rounded-xl text-xs font-bold btn-toke-dark inline-flex items-center gap-1.5"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#a3e635]" />
                    Configurar canchas
                  </Link>
                  <Link
                    href={`/${row.slug}/panel`}
                    className="px-3 py-2 rounded-xl text-xs font-bold btn-toke-secondary inline-flex items-center gap-1.5"
                  >
                    <CalendarDays className="w-3.5 h-3.5 text-emerald-700" />
                    Agenda
                  </Link>
                  <Link
                    href={`/${row.slug}`}
                    target="_blank"
                    className="px-3 py-2 rounded-xl text-xs font-semibold btn-toke-secondary inline-flex items-center gap-1"
                  >
                    Web QR
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === row.complex_id}
                    onClick={() => void handleToggleActive(row)}
                    className="px-2.5 py-2 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <Power className="w-3.5 h-3.5" />
                    Pausar
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* SECCIÓN 3: COMPLEJOS PAUSADOS (REACTIVAR SIN RESETEAR PLAN) */}
        {pausedRows.length > 0 && (
          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-black text-[#071a12] inline-flex items-center gap-2">
                <Power className="w-5 h-5 text-rose-600" />
                Complejos pausados ({pausedRows.length})
              </h2>
              <p className="text-xs text-slate-500">
                Puedes reactivarlos en 1 clic conservando su plan y canchas sin
                reiniciar el periodo piloto.
              </p>
            </div>
            <div className="space-y-2.5">
              {pausedRows.map((row) => (
                <article
                  key={row.complex_id}
                  className="toke-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 opacity-85"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-extrabold text-sm text-[#071a12]">
                        {row.name}
                      </h3>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        /{row.slug}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        Pausado ({row.plan})
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {row.owner_name} · {row.city} · {row.courts_count} canchas
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === row.complex_id}
                    onClick={() => void handleToggleActive(row)}
                    className="shrink-0 px-4 py-2 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Power className="w-3.5 h-3.5" />
                    Reactivar complejo
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Modal Confirmar Aprobación de Piloto */}
      <TokeModal
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        busy={Boolean(busyId)}
        title={`Aprobar "${approveTarget?.name || ""}"`}
        subtitle="Confirma que ya conversaste con el dueño para activar su cuenta e iniciar sus días de prueba gratis."
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleConfirmApprove} className="space-y-4">
          <div>
            <label
              htmlFor="trial-days"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Días de prueba gratuita
            </label>
            <input
              id="trial-days"
              type="number"
              min="1"
              max="90"
              value={trialDays}
              onChange={(e) => setTrialDays(e.target.value)}
              className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-base sm:text-sm text-slate-900"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              El reloj empieza hoy y se sincroniza automáticamente con tu Panel
              Central de A&amp;B Studio.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={Boolean(busyId)}
              onClick={() => setApproveTarget(null)}
              className="flex-1 py-2.5 rounded-xl text-xs font-semibold btn-toke-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={Boolean(busyId)}
              className="flex-1 py-2.5 rounded-xl text-xs font-black btn-toke-primary disabled:opacity-50"
            >
              {busyId ? "Activando..." : "Sí, aprobar e iniciar"}
            </button>
          </div>
        </form>
      </TokeModal>
    </div>
  );
}
