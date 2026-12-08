"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Download,
  ExternalLink,
  Layers,
  LogOut,
  MessageCircle,
  QrCode,
  Settings,
  Tag,
  Users,
  Wallet,
} from "lucide-react";
import TokeLogoMark from "@/components/TokeLogoMark";
import TokeModal from "@/components/TokeModal";
import { getTokeBrowserClient } from "@/lib/supabase/client";
import { fetchComplexSubscription } from "@/lib/supabase/auth";
import type { ComplexSubscriptionStatus } from "@/types/database";

export type AdminActiveKey =
  | "agenda"
  | "caja"
  | "qr"
  | "courts"
  | "prices"
  | "team"
  | "settings";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface Props {
  complexId?: string;
  slug: string;
  complexName: string;
  active: AdminActiveKey;
  userRole?: string | null;
  children: React.ReactNode;
}

const SUPPORT_WA = "https://wa.me/51949174094";

export default function ComplexAdminShell({
  complexId,
  slug,
  complexName,
  active,
  userRole,
  children,
}: Props) {
  const router = useRouter();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [subStatus, setSubStatus] = useState<ComplexSubscriptionStatus | null>(
    null
  );
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const isStaffOnly = userRole === "STAFF";

  useEffect(() => {
    if (!complexId) return;
    let mounted = true;
    fetchComplexSubscription(complexId).then((res) => {
      if (mounted) setSubStatus(res);
    });
    return () => {
      mounted = false;
    };
  }, [complexId]);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  async function handleInstallPwa() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === "accepted") {
      setInstallPrompt(null);
    }
  }

  const groups: {
    title: string;
    items: {
      key: AdminActiveKey;
      href: string;
      label: string;
      icon: React.ReactNode;
    }[];
  }[] = isStaffOnly
    ? [
        {
          title: "OPERACIÓN",
          items: [
            {
              key: "agenda",
              href: `/${slug}/panel`,
              label: "Agenda del día",
              icon: <CalendarDays className="w-4 h-4" />,
            },
            {
              key: "caja",
              href: `/${slug}/caja`,
              label: "Caja diaria",
              icon: <Wallet className="w-4 h-4" />,
            },
          ],
        },
      ]
    : [
        {
          title: "OPERACIÓN",
          items: [
            {
              key: "agenda",
              href: `/${slug}/panel`,
              label: "Agenda del día",
              icon: <CalendarDays className="w-4 h-4" />,
            },
            {
              key: "caja",
              href: `/${slug}/caja`,
              label: "Caja diaria",
              icon: <Wallet className="w-4 h-4" />,
            },
          ],
        },
        {
          title: "MI COMPLEJO",
          items: [
            {
              key: "qr",
              href: `/${slug}/config?tab=qr`,
              label: "Mi QR & Cartel",
              icon: <QrCode className="w-4 h-4" />,
            },
            {
              key: "courts",
              href: `/${slug}/config?tab=courts`,
              label: "Canchas",
              icon: <Layers className="w-4 h-4" />,
            },
            {
              key: "prices",
              href: `/${slug}/config?tab=prices`,
              label: "Tarifas Día/Noche",
              icon: <Tag className="w-4 h-4" />,
            },
            {
              key: "team",
              href: `/${slug}/config?tab=team`,
              label: "Equipo / Encargados",
              icon: <Users className="w-4 h-4" />,
            },
            {
              key: "settings",
              href: `/${slug}/config?tab=settings`,
              label: "Datos & Pagos",
              icon: <Settings className="w-4 h-4" />,
            },
          ],
        },
      ];

  const mobileTabs: {
    key: AdminActiveKey;
    href: string;
    label: string;
    icon: React.ReactNode;
    matchKeys: AdminActiveKey[];
  }[] = isStaffOnly
    ? [
        {
          key: "agenda",
          href: `/${slug}/panel`,
          label: "Agenda",
          icon: <CalendarDays className="w-5 h-5" />,
          matchKeys: ["agenda"],
        },
        {
          key: "caja",
          href: `/${slug}/caja`,
          label: "Caja",
          icon: <Wallet className="w-5 h-5" />,
          matchKeys: ["caja"],
        },
      ]
    : [
        {
          key: "agenda",
          href: `/${slug}/panel`,
          label: "Agenda",
          icon: <CalendarDays className="w-5 h-5" />,
          matchKeys: ["agenda"],
        },
        {
          key: "caja",
          href: `/${slug}/caja`,
          label: "Caja",
          icon: <Wallet className="w-5 h-5" />,
          matchKeys: ["caja"],
        },
        {
          key: "qr",
          href: `/${slug}/config?tab=qr`,
          label: "Mi QR",
          icon: <QrCode className="w-5 h-5" />,
          matchKeys: ["qr"],
        },
        {
          key: "courts",
          href: `/${slug}/config?tab=courts`,
          label: "Canchas",
          icon: <Layers className="w-5 h-5" />,
          matchKeys: ["courts", "prices"],
        },
        {
          key: "settings",
          href: `/${slug}/config?tab=settings`,
          label: "Ajustes",
          icon: <Settings className="w-5 h-5" />,
          matchKeys: ["settings", "team"],
        },
      ];

  const supportHref = `${SUPPORT_WA}?text=${encodeURIComponent(
    `Hola A&B Studio, necesito ayuda con mi panel de Toke (${complexName}).`
  )}`;

  const renewHref = `${SUPPORT_WA}?text=${encodeURIComponent(
    `Hola A&B Studio, quiero activar o renovar el plan de Toke para ${complexName}.`
  )}`;

  async function handleConfirmSignOut() {
    setSigningOut(true);
    try {
      await getTokeBrowserClient().auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex flex-col md:flex-row overflow-x-clip">
      {/* Sidebar sticky en desktop + cabecera compacta en móvil */}
      <aside className="w-full md:w-64 md:sticky md:top-0 md:h-screen bg-[#071a12] text-white border-b md:border-b-0 md:border-r border-emerald-950 px-4 py-3 md:p-4 flex flex-col justify-between gap-4 shrink-0">
        <div className="space-y-5 md:overflow-y-auto">
          {/* Header Sidebar */}
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#0e2b1e] border border-emerald-400/25 flex items-center justify-center shrink-0">
                <TokeLogoMark className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-white leading-tight truncate">
                  {complexName}
                </p>
                <p className="text-[10px] font-mono text-[#a3e635] mt-0.5">
                  {isStaffOnly ? "MODO ENCARGADO" : "TOKE PANEL"}
                </p>
              </div>
            </div>

            {/* Accesos rápidos móvil */}
            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              {installPrompt && (
                <button
                  type="button"
                  onClick={() => void handleInstallPwa()}
                  aria-label="Instalar App Toke"
                  className="px-2.5 h-10 rounded-xl bg-[#a3e635] text-[#071a12] text-[11px] font-black inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  App
                </button>
              )}
              <a
                href={supportHref}
                target="_blank"
                rel="noreferrer"
                aria-label="Soporte por WhatsApp"
                className="w-10 h-10 rounded-xl bg-[#0e2b1e] text-[#a3e635] flex items-center justify-center"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
              <Link
                href={`/${slug}`}
                target="_blank"
                aria-label="Ver web del complejo"
                className="w-10 h-10 rounded-xl bg-[#0e2b1e] text-emerald-100 flex items-center justify-center"
              >
                <ExternalLink className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => setLogoutOpen(true)}
                aria-label="Cerrar sesión"
                className="w-10 h-10 rounded-xl bg-rose-950/80 text-rose-300 flex items-center justify-center"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Navegación desktop */}
          <nav
            aria-label="Navegación del panel"
            className="hidden md:flex flex-col gap-4"
          >
            {groups.map((g) => (
              <div key={g.title} className="flex flex-col gap-1">
                <span className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-emerald-300/60">
                  {g.title}
                </span>
                {g.items.map((item) => {
                  const isActive = active === item.key;
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                        isActive
                          ? "bg-[#a3e635] text-[#071a12] shadow-sm"
                          : "text-emerald-100/85 hover:text-white hover:bg-[#0e2b1e]"
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Footer Sidebar desktop */}
        <div className="hidden md:flex flex-col gap-1.5 pt-4 border-t border-white/10">
          {installPrompt && (
            <button
              type="button"
              onClick={() => void handleInstallPwa()}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-black bg-[#a3e635] text-[#071a12] hover:brightness-95 transition"
            >
              <Download className="w-4 h-4" />
              <span>Instalar App Toke</span>
            </button>
          )}
          <a
            href={supportHref}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#a3e635] bg-[#0e2b1e] hover:bg-[#163d2b] transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Ayuda por WhatsApp</span>
          </a>
          <Link
            href={`/${slug}`}
            target="_blank"
            className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-emerald-100 hover:bg-[#0e2b1e] transition"
          >
            <span>Ver web del complejo</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#a3e635]" />
          </Link>
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-950/50 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Contenido principal */}
      <main
        id="contenido-principal"
        className="flex-1 p-4 pb-24 sm:p-8 sm:pb-24 md:pb-8 max-w-6xl w-full mx-auto space-y-5"
      >
        {/* Banner automático de estado de Piloto 15 días / Suscripción (solo para dueño/admin) */}
        {!isStaffOnly && subStatus?.is_blocked && (
          <div className="rounded-2xl bg-rose-50 border-2 border-rose-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-rose-950">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-extrabold text-sm">
                  {subStatus.reason === "TRIAL_EXPIRED"
                    ? "Tu prueba gratuita de 15 días terminó"
                    : "Tu suscripción de Toke está pausada"}
                </p>
                <p className="text-rose-800 leading-relaxed">
                  Las reservas públicas en tu link QR se pausaron
                  automáticamente. Activa tu plan por Yape o Plin para reactivar
                  tu complejo al instante.
                </p>
              </div>
            </div>
            <a
              href={renewHref}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 px-4 py-2.5 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              Activar ahora
            </a>
          </div>
        )}

        {!isStaffOnly &&
          subStatus &&
          !subStatus.is_blocked &&
          subStatus.is_trial &&
          subStatus.days_left !== null && (
            <div
              className={`rounded-2xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                subStatus.days_left <= 4
                  ? "bg-amber-50 border-amber-300 text-amber-950"
                  : "bg-emerald-50 border-emerald-200 text-emerald-950"
              }`}
            >
              <div className="flex items-center gap-2">
                <Clock
                  className={`w-4 h-4 shrink-0 ${
                    subStatus.days_left <= 4
                      ? "text-amber-600"
                      : "text-emerald-700"
                  }`}
                />
                <span>
                  <strong>Prueba gratuita activa:</strong> te{" "}
                  {subStatus.days_left === 1 ? "queda" : "quedan"}{" "}
                  <strong>
                    {subStatus.days_left}{" "}
                    {subStatus.days_left === 1 ? "día" : "días"}
                  </strong>{" "}
                  antes de que las reservas web se pausen automáticamente.
                </span>
              </div>
              <a
                href={renewHref}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-black bg-[#071a12] text-[#a3e635] inline-flex items-center justify-center gap-1"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Activar plan
              </a>
            </div>
          )}

        {children}
      </main>

      {/* Bottom Navigation fija en móvil (adaptada según rol) */}
      <nav
        aria-label="Menú inferior"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#071a12]/95 backdrop-blur-md border-t border-emerald-900 px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
      >
        <div
          className={`grid gap-1 max-w-md mx-auto ${
            isStaffOnly ? "grid-cols-2" : "grid-cols-5"
          }`}
        >
          {mobileTabs.map((t) => {
            const isActive = t.matchKeys.includes(active);
            return (
              <Link
                key={t.key}
                href={t.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold transition ${
                  isActive
                    ? "bg-[#a3e635] text-[#071a12]"
                    : "text-emerald-100/80 hover:text-white"
                }`}
              >
                {t.icon}
                <span className="mt-0.5 leading-none">{t.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Modal confirmar cierre de sesión */}
      <TokeModal
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        busy={signingOut}
        title="¿Cerrar sesión?"
        subtitle={`Saldrás del panel de ${complexName} en este dispositivo.`}
        maxWidthClass="max-w-sm"
      >
        <div className="flex gap-2">
          <button
            type="button"
            disabled={signingOut}
            onClick={() => setLogoutOpen(false)}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold btn-toke-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleConfirmSignOut}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
          >
            {signingOut ? "Saliendo..." : "Sí, salir"}
          </button>
        </div>
      </TokeModal>
    </div>
  );
}
