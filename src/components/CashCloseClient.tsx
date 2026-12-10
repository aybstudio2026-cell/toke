"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  RefreshCw,
} from "lucide-react";
import { getTokeBrowserClient } from "@/lib/supabase/client";
import { checkComplexAccess } from "@/lib/supabase/auth";
import ComplexAdminShell from "@/components/ComplexAdminShell";
import {
  addDaysYmd,
  formatHour12,
  formatSoles,
  getTodayPeru,
} from "@/lib/time";
import type { Booking, Complex, Court } from "@/types/database";

interface Props {
  complex: Complex;
}

export default function CashCloseClient({ complex }: Props) {
  const [auth, setAuth] = useState<
    "checking" | "unauthenticated" | "unauthorized" | "authorized"
  >("checking");
  const [userRole, setUserRole] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [todayPeru, setTodayPeru] = useState("");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    checkComplexAccess(complex.id)
      .then((res) => {
        if (!active) return;
        setAuth(res.status);
        setUserRole(res.role);
        const t = getTodayPeru();
        setTodayPeru(t);
        setDate(t);
      })
      .catch(() => {
        if (!active) return;
        setAuth("unauthenticated");
      });
    return () => {
      active = false;
    };
  }, [complex.id]);

  useEffect(() => {
    if (auth !== "authorized" || !date) return;
    let active = true;
    const t = setTimeout(async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const supabase = getTokeBrowserClient();
        const [{ data: bData, error: bErr }, { data: cData }] =
          await Promise.all([
            supabase
              .from("bookings")
              .select("*")
              .eq("complex_id", complex.id)
              .eq("booking_date", date)
              .in("status", ["CONFIRMED", "COMPLETED"])
              .order("start_time", { ascending: true }),
            supabase
              .from("courts")
              .select("id, name")
              .eq("complex_id", complex.id),
          ]);
        if (bErr) throw bErr;
        if (active) {
          setBookings((bData ?? []) as Booking[]);
          setCourts((cData ?? []) as Court[]);
        }
      } catch {
        if (active) setLoadError("No se pudo cargar los movimientos de caja.");
      } finally {
        if (active) setLoading(false);
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [auth, complex.id, date]);

  const totals = useMemo(() => {
    let collected = 0;
    let pending = 0;
    let cash = 0;
    let digital = 0;

    for (const b of bookings) {
      const paid = Number(b.deposit_paid) || 0;
      const depReq = Number(b.deposit_required) || 0;
      collected += paid;
      pending += Number(b.balance_due) || 0;

      if (b.balance_method === "EFECTIVO") {
        // Si fue reserva manual en efectivo o fija semanal sin seña digital previa
        const isCashOnlyOrigin =
          b.notes?.includes("Adelanto EFECTIVO") ||
          b.notes?.includes("Reserva fija semanal");
        if (isCashOnlyOrigin) {
          cash += paid;
        } else if (b.status === "COMPLETED") {
          const digitalPart = Math.min(depReq, paid);
          cash += Math.max(0, paid - digitalPart);
          digital += digitalPart;
        } else {
          cash += paid;
        }
      } else {
        digital += paid;
      }
    }
    return { collected, pending, cash, digital };
  }, [bookings]);

  function sanitizeCsvCell(val: string | number | null | undefined): string {
    const str = String(val ?? "").replace(/\r?\n/g, " ");
    const safe = /^[=+\-@\t]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  }

  function handleExportCsv() {
    const header = [
      "Fecha",
      "Cancha",
      "Inicio",
      "Fin",
      "Codigo",
      "Cliente",
      "Telefono",
      "Estado",
      "Metodo",
      "Total_Soles",
      "Pagado_Soles",
      "Saldo_Pendiente",
    ];
    const rows = bookings.map((b) => {
      const courtName =
        courts.find((c) => c.id === b.court_id)?.name || "Cancha";
      return [
        sanitizeCsvCell(b.booking_date),
        sanitizeCsvCell(courtName),
        sanitizeCsvCell(b.start_time.slice(0, 5)),
        sanitizeCsvCell(b.end_time.slice(0, 5)),
        sanitizeCsvCell(b.verification_code),
        sanitizeCsvCell(b.customer_name),
        sanitizeCsvCell(b.customer_phone),
        sanitizeCsvCell(b.status),
        sanitizeCsvCell(b.balance_method || "YAPE/PLIN"),
        Number(b.total_amount).toFixed(2),
        Number(b.deposit_paid).toFixed(2),
        Number(b.balance_due).toFixed(2),
      ];
    });

    const csv =
      "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `caja-toke-${complex.slug}-${date || "hoy"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (auth === "checking") {
    return (
      <div className="min-h-screen bg-[#f4f7f4] text-slate-500 flex items-center justify-center text-sm font-mono">
        Cargando caja...
      </div>
    );
  }

  if (auth !== "authorized") {
    return (
      <main
        id="contenido-principal"
        className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4"
      >
        <div className="toke-card max-w-sm w-full rounded-3xl p-6 text-center space-y-4">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <h1 className="text-lg font-extrabold">Acceso restringido</h1>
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
    <ComplexAdminShell
      complexId={complex.id}
      slug={complex.slug}
      complexName={complex.name}
      active="caja"
      userRole={userRole}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
              FINANZAS DIARIAS · HORA PERÚ
            </p>
            <h1 className="text-2xl font-black text-[#071a12] mt-0.5">
              Caja diaria
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 bg-white border border-[#dce5df] rounded-xl p-1">
              <button
                type="button"
                disabled={!date}
                onClick={() => date && setDate(addDaysYmd(date, -1))}
                aria-label="Día anterior"
                className="w-8 h-8 rounded-lg bg-[#f4f7f4] hover:bg-emerald-50 flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!todayPeru}
                onClick={() => todayPeru && setDate(todayPeru)}
                className={`px-2.5 h-8 rounded-lg text-xs font-bold ${
                  date === todayPeru
                    ? "bg-[#071a12] text-[#a3e635]"
                    : "bg-[#f4f7f4] text-slate-700"
                }`}
              >
                Hoy
              </button>
              <button
                type="button"
                disabled={!date}
                onClick={() => date && setDate(addDaysYmd(date, 1))}
                aria-label="Día siguiente"
                className="w-8 h-8 rounded-lg bg-[#f4f7f4] hover:bg-emerald-50 flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <input
              type="date"
              aria-label="Seleccionar fecha de caja"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl bg-white border border-[#dce5df] px-3 py-2 text-base sm:text-xs font-semibold text-[#071a12]"
            />
            {userRole !== "STAFF" && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={bookings.length === 0}
                className="px-3.5 py-2.5 rounded-xl text-xs font-black btn-toke-primary disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Exportar Excel
              </button>
            )}
          </div>
        </div>

        {loadError && (
          <p
            role="alert"
            className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3"
          >
            {loadError}
          </p>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-[#071a12] text-white shadow-sm">
            <p className="text-xs text-emerald-200">Cobrado hoy</p>
            <p className="text-2xl font-black text-[#a3e635] font-mono mt-1">
              {formatSoles(totals.collected)}
            </p>
          </div>
          <div className="p-4 rounded-2xl toke-card">
            <p className="text-xs text-slate-500">Yape / Plin / Digital</p>
            <p className="text-2xl font-black text-emerald-700 font-mono mt-1">
              {formatSoles(totals.digital)}
            </p>
          </div>
          <div className="p-4 rounded-2xl toke-card">
            <p className="text-xs text-slate-500">Efectivo en caja</p>
            <p className="text-2xl font-black text-[#071a12] font-mono mt-1">
              {formatSoles(totals.cash)}
            </p>
          </div>
          <div className="p-4 rounded-2xl toke-card">
            <p className="text-xs text-slate-500">Saldos por cobrar</p>
            <p className="text-2xl font-black text-amber-600 font-mono mt-1">
              {formatSoles(totals.pending)}
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {loading ? (
            <div className="toke-card rounded-3xl p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-emerald-700" />
              Cargando movimientos...
            </div>
          ) : bookings.length === 0 ? (
            <div className="toke-card rounded-3xl p-10 text-center text-xs text-slate-500">
              No hay ingresos confirmados en esta fecha.
            </div>
          ) : (
            bookings.map((b) => {
              const courtName =
                courts.find((c) => c.id === b.court_id)?.name || "Cancha";
              return (
                <div
                  key={b.id}
                  className="px-4 py-3.5 rounded-2xl toke-card flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-emerald-700">
                      {formatHour12(b.start_time)} – {formatHour12(b.end_time)}
                    </span>{" "}
                    ·{" "}
                    <span className="font-semibold text-slate-700">
                      {courtName}
                    </span>{" "}
                    · <strong className="text-[#071a12]">{b.customer_name}</strong>{" "}
                    <span className="text-slate-500">
                      ({b.verification_code} · {b.balance_method || "YAPE/PLIN"})
                    </span>
                  </div>
                  <div className="font-mono">
                    <span className="text-emerald-700 font-bold">
                      {formatSoles(b.deposit_paid)}
                    </span>
                    {Number(b.balance_due) > 0 && (
                      <span className="text-amber-700 ml-2 font-semibold">
                        (Falta {formatSoles(b.balance_due)})
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </ComplexAdminShell>
  );
}
