"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Keyboard,
  LayoutGrid,
  List,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  Repeat,
  X,
  XCircle,
} from "lucide-react";
import { getTokeBrowserClient } from "@/lib/supabase/client";
import { checkComplexAccess } from "@/lib/supabase/auth";
import ComplexAdminShell from "@/components/ComplexAdminShell";
import QrCheckinScanner from "@/components/QrCheckinScanner";
import TokeModal from "@/components/TokeModal";
import { buildHourlySlots, resolveSlotPrice } from "@/lib/pricing";
import { BOOKING_STATUS_META } from "@/lib/sports";
import {
  addDaysYmd,
  formatDateTimePeru,
  formatHour12,
  formatSoles,
  getCurrentMinutesPeru,
  getTodayPeru,
  safeExternalUrl,
  timeToMinutes,
} from "@/lib/time";
import type {
  Booking,
  Complex,
  Court,
  PaymentMethod,
  PaymentVoucher,
  PriceRule,
} from "@/types/database";

interface Props {
  complex: Complex;
  courts: Court[];
  priceRules: PriceRule[];
}

export default function AdminPanelClient({
  complex,
  courts,
  priceRules,
}: Props) {
  const [auth, setAuth] = useState<
    "checking" | "unauthenticated" | "unauthorized" | "authorized"
  >("checking");
  const [userRole, setUserRole] = useState<string | null>(null);
  const [date, setDate] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [vouchers, setVouchers] = useState<PaymentVoucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Modal reserva manual (con auto-tarifa, método de pago y repetición semanal)
  const [manualOpen, setManualOpen] = useState(false);
  const [mCourtId, setMCourtId] = useState(courts[0]?.id || "");
  const [mStart, setMStart] = useState("19:00");
  const [mEnd, setMEnd] = useState("20:00");
  const [mName, setMName] = useState("");
  const [mPhone, setMPhone] = useState("");
  const [mTotal, setMTotal] = useState("100");
  const [mDeposit, setMDeposit] = useState("50");
  const [mPayMethod, setMPayMethod] = useState<PaymentMethod>("EFECTIVO");
  const [mRecurring, setMRecurring] = useState(false);
  const [mWeeks, setMWeeks] = useState("4");
  const [savingManual, setSavingManual] = useState(false);

  // Modal detalle rápido desde celda de la grilla
  const [inspectTarget, setInspectTarget] = useState<Booking | null>(null);

  // Modal check-in por cámara QR o código TK-
  const [checkinOpen, setCheckinOpen] = useState(false);
  const [checkinMode, setCheckinMode] = useState<"camera" | "manual">("camera");
  const [checkinCode, setCheckinCode] = useState("");
  const [checkinMatch, setCheckinMatch] = useState<Booking | null>(null);
  const [checkinError, setCheckinError] = useState<string | null>(null);
  const [checkinLoading, setCheckinLoading] = useState(false);
  const [scannerKey, setScannerKey] = useState(0);

  // Modal cobrar saldo
  const [completeTarget, setCompleteTarget] = useState<Booking | null>(null);
  const [balanceMethod, setBalanceMethod] = useState<PaymentMethod>("EFECTIVO");

  // Modal confirmar cancelación
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);

  // Reloj en vivo (hora Perú UTC-5) para controlar salidas puntuales
  const [nowInfo, setNowInfo] = useState<{ today: string; mins: number } | null>(
    null
  );

  useEffect(() => {
    const tick = () => {
      setNowInfo({
        today: getTodayPeru(),
        mins: getCurrentMinutesPeru(),
      });
    };
    const init = setTimeout(tick, 0);
    const id = setInterval(tick, 15000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, []);

  const hourSlots = useMemo(
    () =>
      buildHourlySlots(
        complex.open_time || "07:00",
        complex.close_time || "23:00"
      ),
    [complex.open_time, complex.close_time]
  );

  const computeAutoPrice = useCallback(
    (courtId: string, start: string, end: string, ymd: string) => {
      const court = courts.find((c) => c.id === courtId);
      if (!court || !ymd) return 80;
      const startH = Math.floor(timeToMinutes(start) / 60);
      const endH = Math.max(startH + 1, Math.ceil(timeToMinutes(end) / 60));
      let sum = 0;
      for (let h = startH; h < endH; h++) {
        sum += resolveSlotPrice(
          court,
          ymd,
          `${String(h).padStart(2, "0")}:00`,
          priceRules
        );
      }
      return sum;
    },
    [courts, priceRules]
  );

  function openManualModal(prefill?: {
    courtId: string;
    start: string;
    end: string;
  }) {
    const cId = prefill?.courtId || courts[0]?.id || "";
    const s = prefill?.start || "19:00";
    const e = prefill?.end || "20:00";
    const autoTotal = computeAutoPrice(cId, s, e, date || getTodayPeru());
    const autoDep = Math.round((autoTotal * complex.deposit_percentage) / 100);
    setMCourtId(cId);
    setMStart(s);
    setMEnd(e);
    setMTotal(String(autoTotal));
    setMDeposit(String(autoDep));
    setMPayMethod("EFECTIVO");
    setMRecurring(false);
    setMWeeks("4");
    setManualOpen(true);
  }

  useEffect(() => {
    let active = true;
    // En celular (<640px) abrir en Vista Lista por defecto para evitar scroll horizontal nocturno
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setTimeout(() => {
        if (active) setViewMode("list");
      }, 0);
    }
    checkComplexAccess(complex.id)
      .then((res) => {
        if (!active) return;
        setAuth(res.status);
        setUserRole(res.role);
        setDate(getTodayPeru());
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
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 4800);
    return () => clearTimeout(t);
  }, [msg]);

  const loadDay = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    try {
      const supabase = getTokeBrowserClient();
      const { data: bData, error: bErr } = await supabase
        .from("bookings")
        .select("*")
        .eq("complex_id", complex.id)
        .eq("booking_date", date)
        .order("start_time", { ascending: true });
      if (bErr) throw bErr;

      const list = (bData ?? []) as Booking[];
      setBookings(list);

      const ids = list.map((b) => b.id);
      if (ids.length > 0) {
        const { data: vData } = await supabase
          .from("payment_vouchers")
          .select("*")
          .eq("complex_id", complex.id)
          .in("booking_id", ids)
          .order("created_at", { ascending: false });
        setVouchers((vData ?? []) as PaymentVoucher[]);
      } else {
        setVouchers([]);
      }
    } catch {
      setMsg({ type: "err", text: "No se pudo cargar la agenda del día." });
    } finally {
      setLoading(false);
    }
  }, [complex.id, date]);

  useEffect(() => {
    if (auth !== "authorized" || !date) return;
    const t = setTimeout(() => {
      void loadDay();
    }, 0);
    return () => clearTimeout(t);
  }, [auth, date, loadDay]);

  const isExpiredHold = useCallback((b: Booking) => {
    if (b.status !== "HOLD" || !b.hold_expires_at) return false;
    return new Date(b.hold_expires_at).getTime() <= Date.now();
  }, []);

  const visibleBookings = useMemo(() => {
    const activeList = bookings.filter((b) => !isExpiredHold(b));
    if (!pendingOnly) return activeList;
    return activeList.filter(
      (b) => b.status === "PENDING_REVIEW" || b.status === "HOLD"
    );
  }, [bookings, isExpiredHold, pendingOnly]);

  const kpis = useMemo(() => {
    const active = bookings.filter(
      (b) =>
        b.status !== "CANCELLED" &&
        b.status !== "NO_SHOW" &&
        !isExpiredHold(b)
    );
    const pendingReview = active.filter(
      (b) => b.status === "PENDING_REVIEW" || b.status === "HOLD"
    ).length;
    const confirmed = active.filter(
      (b) => b.status === "CONFIRMED" || b.status === "COMPLETED"
    ).length;
    const collected = active.reduce(
      (sum, b) => sum + (Number(b.deposit_paid) || 0),
      0
    );
    return { total: active.length, pendingReview, confirmed, collected };
  }, [bookings, isExpiredHold]);

  const getLiveMatchStatus = useCallback(
    (b: Booking) => {
      if (!nowInfo || date !== nowInfo.today) return null;
      if (b.status !== "CONFIRMED" && b.status !== "COMPLETED") return null;
      const startM = timeToMinutes(b.start_time);
      const endM = timeToMinutes(b.end_time);
      const nowM = nowInfo.mins;

      if (nowM >= startM && nowM < endM) {
        const minsLeft = endM - nowM;
        if (minsLeft <= 5) {
          return {
            kind: "ending" as const,
            priority: 1,
            label: `Faltan ${minsLeft} min · Avisar salida`,
            shortLabel: `${minsLeft} min`,
          };
        }
        return {
          kind: "playing" as const,
          priority: 2,
          label: `En juego · ${minsLeft} min`,
          shortLabel: `En juego · ${minsLeft}m`,
        };
      }

      if (nowM >= endM && nowM <= endM + 15) {
        const over = nowM - endM;
        return {
          kind: "overdue" as const,
          priority: 0,
          label:
            over === 0
              ? "¡Tiempo cumplido! Tocar salida"
              : `¡Tiempo cumplido! (+${over} min)`,
          shortLabel: over === 0 ? "¡Fin!" : `+${over}m`,
        };
      }

      return null;
    },
    [nowInfo, date]
  );

  const liveMatches = useMemo(() => {
    const items: Array<{
      booking: Booking;
      courtName: string;
      live: NonNullable<ReturnType<typeof getLiveMatchStatus>>;
    }> = [];
    for (const b of bookings) {
      const live = getLiveMatchStatus(b);
      if (!live) continue;
      const courtName =
        courts.find((c) => c.id === b.court_id)?.name || "Cancha";
      items.push({ booking: b, courtName, live });
    }
    return items.sort((a, b) => a.live.priority - b.live.priority);
  }, [bookings, courts, getLiveMatchStatus]);

  function isCellBuffered(courtId: string, start: string, end: string) {
    if (!complex.block_next_hour) return false;
    const sMin = timeToMinutes(start);
    const eMin = timeToMinutes(end);
    return bookings.some((b) => {
      if (b.court_id !== courtId) return false;
      if (
        b.status === "CANCELLED" ||
        b.status === "NO_SHOW" ||
        isExpiredHold(b)
      ) {
        return false;
      }
      const bs = timeToMinutes(b.start_time);
      const be = timeToMinutes(b.end_time);
      return bs < eMin + 60 && be + 60 > sMin;
    });
  }

  function findBookingForCell(courtId: string, start: string, end: string) {
    const sMin = timeToMinutes(start);
    const eMin = timeToMinutes(end);
    return bookings.find((b) => {
      if (b.court_id !== courtId) return false;
      if (
        b.status === "CANCELLED" ||
        b.status === "NO_SHOW" ||
        isExpiredHold(b)
      ) {
        return false;
      }
      const bs = timeToMinutes(b.start_time);
      const be = timeToMinutes(b.end_time);
      return bs < eMin && be > sMin;
    });
  }

  async function handleConfirmBooking(b: Booking) {
    setBusyId(b.id);
    setMsg(null);
    try {
      const supabase = getTokeBrowserClient();
      const { error } = await supabase
        .from("bookings")
        .update({
          status: "CONFIRMED",
          deposit_paid: b.deposit_required,
        })
        .eq("id", b.id);
      if (error) throw error;

      await supabase
        .from("payment_vouchers")
        .update({ ocr_status: "MANUAL_APPROVED" })
        .eq("booking_id", b.id)
        .eq("ocr_status", "PENDING");

      setInspectTarget(null);
      setMsg({ type: "ok", text: `Reserva ${b.verification_code} confirmada.` });
      await loadDay();
    } catch {
      setMsg({ type: "err", text: "No se pudo confirmar la reserva." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelBooking() {
    if (!cancelTarget) return;
    const b = cancelTarget;
    setBusyId(b.id);
    setMsg(null);
    try {
      const supabase = getTokeBrowserClient();
      const { error } = await supabase
        .from("bookings")
        .update({ status: "CANCELLED" })
        .eq("id", b.id);
      if (error) throw error;
      setCancelTarget(null);
      setInspectTarget(null);
      setMsg({ type: "ok", text: `Turno ${b.verification_code} liberado.` });
      await loadDay();
    } catch {
      setMsg({ type: "err", text: "No se pudo cancelar el turno." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCompletePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!completeTarget) return;
    setBusyId(completeTarget.id);
    try {
      const supabase = getTokeBrowserClient();
      const { error } = await supabase
        .from("bookings")
        .update({
          status: "COMPLETED",
          deposit_paid: completeTarget.total_amount,
          balance_method: balanceMethod,
          is_verified: true,
        })
        .eq("id", completeTarget.id);
      if (error) throw error;
      setMsg({
        type: "ok",
        text: `Partido ${completeTarget.verification_code} cerrado (${balanceMethod}).`,
      });
      setCompleteTarget(null);
      setInspectTarget(null);
      await loadDay();
    } catch {
      setMsg({ type: "err", text: "No se pudo registrar el cobro final." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateManual(e: React.FormEvent) {
    e.preventDefault();
    if (savingManual || !mCourtId || !date) return;
    setSavingManual(true);
    setMsg(null);
    try {
      const supabase = getTokeBrowserClient();
      const totalNum = Math.max(0, Number(mTotal) || 0);
      const depNum = Math.min(totalNum, Math.max(0, Number(mDeposit) || 0));
      const cleanName = mName.trim() || "Reserva manual";
      const cleanPhone = mPhone.trim() || "No registrado";
      const weeksCount = mRecurring ? Math.min(12, Math.max(2, Number(mWeeks) || 4)) : 1;

      let created = 0;
      let skipped = 0;

      for (let w = 0; w < weeksCount; w++) {
        const targetDate = addDaysYmd(date, w * 7);
        const { error } = await supabase.from("bookings").insert({
          complex_id: complex.id,
          court_id: mCourtId,
          booking_date: targetDate,
          start_time: mStart,
          end_time: mEnd,
          customer_name: cleanName,
          customer_phone: cleanPhone,
          status:
            w === 0 && depNum >= totalNum && totalNum > 0
              ? "COMPLETED"
              : "CONFIRMED",
          total_amount: totalNum,
          deposit_required: depNum,
          deposit_paid: w === 0 ? depNum : 0,
          balance_method: mPayMethod,
          is_verified: false,
          is_recurring: mRecurring,
          notes: mRecurring
            ? `Reserva fija semanal (${w + 1}/${weeksCount}) · Adelanto ${mPayMethod}`
            : `Reserva manual · Adelanto ${mPayMethod}`,
        });

        if (error) {
          if (weeksCount === 1) throw new Error(error.message || "Error al registrar reserva");
          skipped++;
        } else {
          created++;
        }
      }

      setManualOpen(false);
      setMName("");
      setMPhone("");
      setMsg({
        type: "ok",
        text:
          weeksCount > 1
            ? `¡${created} fechas fijas semanales registradas!${
                skipped > 0 ? ` (${skipped} omitidas por cruce de horario)` : ""
              }`
            : `Reserva manual confirmada (${mPayMethod}).`,
      });
      await loadDay();
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message?: unknown }).message ?? "")
          : "";
      setMsg({
        type: "err",
        text: /pausa/i.test(errMsg)
          ? "Esa hora está en pausa automática de 1h entre reservas (puedes desactivarlo en Datos & Pagos)."
          : "Ese horario ya está ocupado o tiene datos inválidos. Revisa la cancha y las horas.",
      });
    } finally {
      setSavingManual(false);
    }
  }

  async function lookupCheckinRaw(rawInput: string) {
    const trimmed = rawInput.trim();
    if (!trimmed) return;
    setCheckinLoading(true);
    setCheckinError(null);
    setCheckinMatch(null);

    try {
      let tokenMatch: string | null = null;
      let codeMatch: string | null = null;

      // Formato del Ticket QR: TOKE:TK-8F4K2A:<token>
      if (trimmed.toUpperCase().startsWith("TOKE:")) {
        const parts = trimmed.split(":");
        if (parts[2]) tokenMatch = parts[2].trim();
        if (parts[1]) codeMatch = parts[1].trim().toUpperCase();
      } else if (/\/reserva\/([a-f0-9]+)/i.test(trimmed)) {
        const m = trimmed.match(/\/reserva\/([a-f0-9]+)/i);
        if (m?.[1]) tokenMatch = m[1];
      } else {
        const upper = trimmed.toUpperCase();
        codeMatch = upper.startsWith("TK-") ? upper : `TK-${upper}`;
      }

      const supabase = getTokeBrowserClient();
      let found: Booking | null = null;

      if (tokenMatch) {
        const { data } = await supabase
          .from("bookings")
          .select("*")
          .eq("complex_id", complex.id)
          .eq("verification_token", tokenMatch)
          .maybeSingle();
        if (data) found = data as Booking;
      }

      if (!found && codeMatch) {
        const { data } = await supabase
          .from("bookings")
          .select("*")
          .eq("complex_id", complex.id)
          .eq("verification_code", codeMatch)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) found = data as Booking;
      }

      if (!found) {
        setCheckinError(
          `No encontramos ninguna reserva de ${complex.name} con ese QR o código (${
            codeMatch || "desconocido"
          }).`
        );
        return;
      }

      setCheckinCode(found.verification_code);
      setCheckinMatch(found);
    } catch {
      setCheckinError(
        "No pudimos verificar el QR por un fallo de conexión. Intenta nuevamente."
      );
    } finally {
      setCheckinLoading(false);
    }
  }

  async function handleLookupCheckin(e: React.FormEvent) {
    e.preventDefault();
    await lookupCheckinRaw(checkinCode);
  }

  async function handleMarkVerified(b: Booking) {
    setBusyId(b.id);
    try {
      const { error } = await getTokeBrowserClient()
        .from("bookings")
        .update({
          is_verified: true,
          verified_at: new Date().toISOString(),
        })
        .eq("id", b.id);
      if (error) throw error;
      setCheckinMatch({ ...b, is_verified: true });
      setMsg({
        type: "ok",
        text: `Ingreso verificado para ${b.customer_name} (${b.verification_code}).`,
      });
      await loadDay();
    } catch {
      setCheckinError("No se pudo marcar el ingreso.");
    } finally {
      setBusyId(null);
    }
  }

  if (auth === "checking") {
    return (
      <div className="min-h-screen bg-[#f4f7f4] text-slate-500 flex items-center justify-center text-sm font-mono">
        Verificando acceso...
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
          <p className="text-xs text-slate-600">
            Inicia sesión con tu cuenta autorizada de Toke para gestionar{" "}
            {complex.name}.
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

  const todayPeru = nowInfo?.today || "";
  const tomorrowPeru = todayPeru ? addDaysYmd(todayPeru, 1) : "";

  return (
    <ComplexAdminShell
      complexId={complex.id}
      slug={complex.slug}
      complexName={complex.name}
      active="agenda"
      userRole={userRole}
    >
      {/* Toast flotante descartable */}
      {msg && (
        <div
          role="status"
          className={`fixed top-4 right-4 left-4 sm:left-auto z-50 sm:max-w-sm px-4 py-3 rounded-2xl text-xs font-bold border shadow-xl flex items-start justify-between gap-3 ${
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

      <div className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
              OPERACIÓN DIARIA · HORA PERÚ
            </p>
            <h1 className="text-2xl font-black text-[#071a12] mt-0.5">
              Agenda del día
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switch Grilla / Lista */}
            <div className="inline-flex rounded-xl bg-white border border-[#dce5df] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setViewMode("grid");
                  setPendingOnly(false);
                }}
                className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                  viewMode === "grid"
                    ? "bg-[#071a12] text-[#a3e635]"
                    : "text-slate-600"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Grilla
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                  viewMode === "list"
                    ? "bg-[#071a12] text-[#a3e635]"
                    : "text-slate-600"
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Lista
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setCheckinMode("camera");
                setCheckinCode("");
                setCheckinMatch(null);
                setCheckinError(null);
                setCheckinOpen(true);
              }}
              className="px-3.5 py-2.5 rounded-xl text-xs font-bold btn-toke-secondary inline-flex items-center gap-1.5"
            >
              <QrCode className="w-4 h-4 text-emerald-700" />
              Escanear QR
            </button>

            <button
              type="button"
              onClick={() => openManualModal()}
              className="px-3.5 py-2.5 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Reserva / Fija
            </button>
          </div>
        </div>

        {/* Barra rápida de fechas: < Hoy | Mañana > + calendario */}
        <div className="flex flex-wrap items-center gap-2 bg-white border border-[#dce5df] rounded-2xl p-2">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={!date}
              onClick={() => date && setDate(addDaysYmd(date, -1))}
              aria-label="Día anterior"
              className="w-9 h-9 rounded-xl bg-[#f4f7f4] hover:bg-emerald-50 text-[#071a12] flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!todayPeru}
              onClick={() => todayPeru && setDate(todayPeru)}
              className={`px-3 h-9 rounded-xl text-xs font-bold transition ${
                date === todayPeru
                  ? "bg-[#071a12] text-[#a3e635]"
                  : "bg-[#f4f7f4] text-slate-700 hover:bg-emerald-50"
              }`}
            >
              Hoy
            </button>
            <button
              type="button"
              disabled={!tomorrowPeru}
              onClick={() => tomorrowPeru && setDate(tomorrowPeru)}
              className={`px-3 h-9 rounded-xl text-xs font-bold transition ${
                date === tomorrowPeru
                  ? "bg-[#071a12] text-[#a3e635]"
                  : "bg-[#f4f7f4] text-slate-700 hover:bg-emerald-50"
              }`}
            >
              Mañana
            </button>
            <button
              type="button"
              disabled={!date}
              onClick={() => date && setDate(addDaysYmd(date, 1))}
              aria-label="Día siguiente"
              className="w-9 h-9 rounded-xl bg-[#f4f7f4] hover:bg-emerald-50 text-[#071a12] flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <input
            type="date"
            aria-label="Seleccionar fecha de la agenda"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="flex-1 min-w-[140px] sm:flex-none rounded-xl bg-[#f4f7f4] border border-transparent focus:border-emerald-500 px-3 h-9 text-base sm:text-xs font-semibold text-[#071a12]"
          />

          <button
            type="button"
            onClick={loadDay}
            disabled={loading}
            aria-label="Actualizar agenda"
            className="ml-auto w-9 h-9 rounded-xl btn-toke-secondary flex items-center justify-center"
          >
            <RefreshCw
              className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
            />
          </button>
        </div>

        {/* KPIs del día (Por validar Yape es clickable como filtro) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-[#071a12] text-white shadow-sm">
            <p className="text-xs text-emerald-200">Cobrado del día</p>
            <p className="text-2xl font-black font-mono text-[#a3e635] mt-1">
              {formatSoles(kpis.collected)}
            </p>
          </div>
          <div className="p-4 rounded-2xl toke-card">
            <p className="text-xs text-slate-500">Turnos activos</p>
            <p className="text-2xl font-black font-mono text-[#071a12] mt-1">
              {kpis.total}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !pendingOnly;
              setPendingOnly(next);
              if (next) setViewMode("list");
            }}
            className={`p-4 rounded-2xl text-left transition border ${
              pendingOnly
                ? "bg-amber-50 border-amber-400 ring-2 ring-amber-300/60"
                : kpis.pendingReview > 0
                ? "bg-amber-50/60 border-amber-300 hover:bg-amber-50"
                : "toke-card hover:border-emerald-400"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs text-slate-600 font-semibold">
                Por validar Yape
              </p>
              <span className="text-[10px] font-bold text-amber-700">
                {pendingOnly ? "Filtro activo" : "Filtrar →"}
              </span>
            </div>
            <p className="text-2xl font-black font-mono text-amber-600 mt-1">
              {kpis.pendingReview}
            </p>
          </button>
          <div className="p-4 rounded-2xl toke-card">
            <p className="text-xs text-slate-500">Confirmadas</p>
            <p className="text-2xl font-black font-mono text-emerald-700 mt-1">
              {kpis.confirmed}
            </p>
          </div>
        </div>

        {pendingOnly && (
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
            <span>
              Mostrando solo turnos <strong>por validar Yape / Plin</strong>.
            </span>
            <button
              type="button"
              onClick={() => setPendingOnly(false)}
              className="font-bold underline text-amber-800"
            >
              Ver todos
            </button>
          </div>
        )}

        {liveMatches.length > 0 && (
          <div className="rounded-2xl bg-[#071a12] text-white p-4 border border-emerald-400/25 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#a3e635] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Control en vivo · Aviso de salida (5 min antes)
              </p>
              <span className="text-[10px] font-mono text-emerald-200/80">
                Hora Perú (UTC-5)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {liveMatches.map(({ booking: b, courtName, live }) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setInspectTarget(b)}
                  className={`p-3 rounded-xl border text-left transition flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    live.kind === "overdue"
                      ? "bg-rose-500/20 border-rose-400 text-rose-50 animate-pulse"
                      : live.kind === "ending"
                      ? "bg-amber-500/20 border-amber-400 text-amber-50"
                      : "bg-emerald-900/60 border-emerald-400/30 text-white hover:bg-emerald-900"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">
                      {courtName} · {b.customer_name}
                    </p>
                    <p className="text-[11px] font-mono opacity-90 truncate">
                      {formatHour12(b.start_time)} – {formatHour12(b.end_time)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] font-mono font-black px-2 py-1 rounded-lg inline-flex items-center gap-1 ${
                      live.kind === "overdue"
                        ? "bg-rose-500 text-white"
                        : live.kind === "ending"
                        ? "bg-amber-400 text-[#071a12]"
                        : "bg-[#a3e635] text-[#071a12]"
                    }`}
                  >
                    {live.kind !== "playing" && (
                      <AlertTriangle className="w-3 h-3" />
                    )}
                    {live.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* VISTA GRILLA (Canchas × Horas — columna HORA fija y fila actual resaltada) */}
        {viewMode === "grid" ? (
          <div className="relative toke-card rounded-3xl overflow-hidden">
            {loading && (
              <div className="absolute inset-0 z-30 bg-white/70 backdrop-blur-[1px] flex items-center justify-center">
                <span className="px-3.5 py-2 rounded-xl bg-[#071a12] text-[#a3e635] text-xs font-mono font-bold inline-flex items-center gap-2 shadow-md">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Cargando agenda...
                </span>
              </div>
            )}
            <div className="overflow-x-auto max-h-[72vh]">
              <table className="w-full text-xs border-collapse min-w-[640px]">
                <thead className="sticky top-0 z-20">
                  <tr className="bg-[#071a12] text-white">
                    <th className="sticky left-0 z-30 bg-[#071a12] p-3 text-left font-mono text-[11px] w-24 border-r border-white/10">
                      HORA
                    </th>
                    {courts.map((c) => (
                      <th
                        key={c.id}
                        className="p-3 text-left font-extrabold border-r border-white/10 last:border-r-0"
                      >
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {hourSlots.map((slot) => {
                    const isCurrentHour =
                      Boolean(nowInfo) &&
                      date === nowInfo?.today &&
                      nowInfo.mins >= timeToMinutes(slot.start) &&
                      nowInfo.mins < timeToMinutes(slot.end);
                    return (
                      <tr
                        key={slot.start}
                        className={`border-t border-slate-100 ${
                          isCurrentHour
                            ? "bg-lime-50/70"
                            : "hover:bg-slate-50/60"
                        }`}
                      >
                        <td
                          className={`sticky left-0 z-10 p-2.5 font-mono font-bold border-r border-slate-200 whitespace-nowrap ${
                            isCurrentHour
                              ? "bg-[#071a12] text-[#a3e635]"
                              : "bg-[#f8faf8] text-slate-600"
                          }`}
                        >
                          {formatHour12(slot.start)}
                          {isCurrentHour && (
                            <span className="block text-[9px] font-sans uppercase tracking-wider text-emerald-200">
                              Ahora
                            </span>
                          )}
                        </td>
                      {courts.map((court) => {
                        const b = findBookingForCell(
                          court.id,
                          slot.start,
                          slot.end
                        );
                        if (!b) {
                          const buffered = isCellBuffered(
                            court.id,
                            slot.start,
                            slot.end
                          );
                          if (buffered) {
                            return (
                              <td
                                key={court.id}
                                className="p-1.5 border-r border-slate-100 last:border-r-0"
                              >
                                <div
                                  title="Pausa automática de 1h entre reservas (configurable en Datos & Pagos)"
                                  className="w-full py-2 px-2 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 text-[11px] text-amber-800/80 font-semibold text-center"
                                >
                                  Pausa auto (1h)
                                </div>
                              </td>
                            );
                          }
                          return (
                            <td
                              key={court.id}
                              className="p-1.5 border-r border-slate-100 last:border-r-0"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  openManualModal({
                                    courtId: court.id,
                                    start: slot.start,
                                    end: slot.end,
                                  })
                                }
                                className="w-full py-2 px-2 rounded-xl border border-dashed border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/60 text-[11px] text-slate-400 hover:text-emerald-700 font-semibold transition text-center"
                              >
                                + Libre
                              </button>
                            </td>
                          );
                        }

                        const live = getLiveMatchStatus(b);
                        const cellStyle =
                          live?.kind === "overdue"
                            ? "bg-rose-100 border-rose-500 text-rose-950 ring-2 ring-rose-400/60"
                            : live?.kind === "ending"
                            ? "bg-amber-100 border-amber-500 text-amber-950 ring-2 ring-amber-400/60"
                            : b.status === "COMPLETED"
                            ? "bg-lime-100 border-lime-300 text-emerald-950"
                            : b.status === "CONFIRMED"
                            ? "bg-emerald-100 border-emerald-300 text-emerald-950"
                            : b.status === "PENDING_REVIEW"
                            ? "bg-sky-100 border-sky-300 text-sky-950"
                            : "bg-amber-100 border-amber-300 text-amber-950";

                        return (
                          <td
                            key={court.id}
                            className="p-1.5 border-r border-slate-100 last:border-r-0"
                          >
                            <button
                              type="button"
                              onClick={() => setInspectTarget(b)}
                              className={`w-full px-2.5 py-2 rounded-xl border text-left transition hover:brightness-95 ${cellStyle}`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <p className="font-extrabold truncate leading-tight flex items-center gap-1">
                                  {b.is_recurring && (
                                    <Repeat className="w-3 h-3 shrink-0" />
                                  )}
                                  <span className="truncate">
                                    {b.customer_name}
                                  </span>
                                </p>
                                {live && (
                                  <span
                                    className={`shrink-0 text-[9px] font-mono font-black px-1.5 py-0.5 rounded-md ${
                                      live.kind === "overdue"
                                        ? "bg-rose-600 text-white"
                                        : live.kind === "ending"
                                        ? "bg-amber-400 text-[#071a12]"
                                        : "bg-[#071a12] text-[#a3e635]"
                                    }`}
                                  >
                                    {live.shortLabel}
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] font-mono opacity-80 truncate">
                                {BOOKING_STATUS_META[b.status].label} ·{" "}
                                {Number(b.balance_due) > 0
                                  ? `Falta ${formatSoles(b.balance_due)}`
                                  : "Pagado"}
                              </p>
                            </button>
                          </td>
                        );
                      })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : loading ? (
          <div className="toke-card rounded-3xl p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-emerald-700" />
            Cargando agenda del día...
          </div>
        ) : visibleBookings.length === 0 ? (
          <div className="toke-card rounded-3xl p-10 text-center space-y-2">
            <p className="text-sm font-bold text-[#071a12]">
              {pendingOnly
                ? "No hay capturas Yape/Plin pendientes por validar"
                : "No hay reservas registradas para esta fecha"}
            </p>
            <p className="text-xs text-slate-500">
              {pendingOnly
                ? "¡Todo validado al día!"
                : "Cambia a Grilla para tocar cualquier hora libre o usa + Reserva / Fija."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleBookings.map((b) => {
              const court = courts.find((c) => c.id === b.court_id);
              const meta = BOOKING_STATUS_META[b.status];
              const bVoucher = vouchers.find((v) => v.booking_id === b.id);
              const isBusy = busyId === b.id;
              const live = getLiveMatchStatus(b);

              return (
                <article
                  key={b.id}
                  className={`toke-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    live?.kind === "overdue"
                      ? "!border-rose-400 !bg-rose-50/50"
                      : live?.kind === "ending"
                      ? "!border-amber-400 !bg-amber-50/40"
                      : ""
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black text-emerald-700">
                        {formatHour12(b.start_time)} –{" "}
                        {formatHour12(b.end_time)}
                      </span>
                      <span className="text-xs font-bold text-[#071a12]">
                        {court?.name || "Cancha"}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {live && (
                        <span
                          className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                            live.kind === "overdue"
                              ? "bg-rose-600 text-white"
                              : live.kind === "ending"
                              ? "bg-amber-400 text-[#071a12]"
                              : "bg-[#071a12] text-[#a3e635]"
                          }`}
                        >
                          <Clock className="w-2.5 h-2.5" />
                          {live.label}
                        </span>
                      )}
                      {b.is_recurring && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 inline-flex items-center gap-1">
                          <Repeat className="w-2.5 h-2.5" />
                          Fija
                        </span>
                      )}
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        {b.verification_code}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">
                      <strong>{b.customer_name}</strong> · {b.customer_phone} ·{" "}
                      <span className="text-slate-500">
                        {formatDateTimePeru(b.created_at)}
                      </span>
                    </p>
                    <p className="text-xs font-mono text-slate-600">
                      Total: {formatSoles(b.total_amount)} · Pagado:{" "}
                      <span className="text-emerald-700 font-bold">
                        {formatSoles(b.deposit_paid)}
                      </span>{" "}
                      · Saldo:{" "}
                      <span className="text-amber-700 font-bold">
                        {formatSoles(b.balance_due)}
                      </span>
                    </p>
                    {bVoucher && (
                      <a
                        href={bVoucher.image_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-600 underline pt-0.5"
                      >
                        Ver captura {bVoucher.payment_method}
                        {bVoucher.operation_code
                          ? ` (Op: ${bVoucher.operation_code})`
                          : ""}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(b.status === "HOLD" || b.status === "PENDING_REVIEW") && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleConfirmBooking(b)}
                        className="px-3 py-2 rounded-xl text-xs font-black btn-toke-primary disabled:opacity-50 inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirmar Yape
                      </button>
                    )}
                    {b.status === "CONFIRMED" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setCompleteTarget(b)}
                        className="px-3 py-2 rounded-xl text-xs font-bold btn-toke-dark"
                      >
                        Cobrar saldo ({formatSoles(b.balance_due)})
                      </button>
                    )}
                    {b.status !== "CANCELLED" && b.status !== "COMPLETED" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setCancelTarget(b)}
                        className="px-2.5 py-2 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancelar
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Inspeccionar Reserva (desde clic en Grilla) */}
      <TokeModal
        open={Boolean(inspectTarget)}
        onClose={() => setInspectTarget(null)}
        title={inspectTarget?.customer_name || "Detalle de reserva"}
        subtitle={`${inspectTarget?.verification_code || ""} · ${
          inspectTarget
            ? `${formatHour12(inspectTarget.start_time)} – ${formatHour12(
                inspectTarget.end_time
              )}`
            : ""
        }`}
        maxWidthClass="max-w-md"
      >
        {inspectTarget && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#f4f7f4] border border-[#dce5df] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Cancha</span>
                <span className="font-bold text-[#071a12]">
                  {courts.find((c) => c.id === inspectTarget.court_id)?.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Teléfono</span>
                <span className="font-semibold">
                  {inspectTarget.customer_phone}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Estado</span>
                <span className="font-bold">
                  {BOOKING_STATUS_META[inspectTarget.status].label}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total / Pagado / Saldo</span>
                <span className="font-mono font-bold">
                  {formatSoles(inspectTarget.total_amount)} /{" "}
                  <span className="text-emerald-700">
                    {formatSoles(inspectTarget.deposit_paid)}
                  </span>{" "}
                  /{" "}
                  <span className="text-amber-700">
                    {formatSoles(inspectTarget.balance_due)}
                  </span>
                </span>
              </div>
              {inspectTarget.notes && (
                <p className="text-[11px] text-slate-500 pt-1 border-t border-[#dce5df]">
                  {inspectTarget.notes}
                </p>
              )}
            </div>

            {(() => {
              const v = vouchers.find((x) => x.booking_id === inspectTarget.id);
              const imgUrl = safeExternalUrl(v?.image_url);
              if (!v || !imgUrl) return null;
              return (
                <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-sky-900">
                      Captura {v.payment_method}
                      {v.operation_code ? ` · Op: ${v.operation_code}` : ""}
                    </span>
                    <a
                      href={imgUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-sky-700 underline"
                    >
                      Abrir grande
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imgUrl}
                    alt="Captura de pago Yape o Plin"
                    className="w-full max-h-64 object-contain rounded-xl bg-white border border-sky-200"
                  />
                </div>
              );
            })()}

            <div className="flex flex-wrap gap-2">
              {(inspectTarget.status === "HOLD" ||
                inspectTarget.status === "PENDING_REVIEW") && (
                <button
                  type="button"
                  disabled={busyId === inspectTarget.id}
                  onClick={() => handleConfirmBooking(inspectTarget)}
                  className="flex-1 py-2.5 rounded-xl font-black btn-toke-primary disabled:opacity-50"
                >
                  {busyId === inspectTarget.id
                    ? "Confirmando..."
                    : "Confirmar Yape"}
                </button>
              )}
              {inspectTarget.status === "CONFIRMED" && (
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectTarget;
                    setInspectTarget(null);
                    setCompleteTarget(target);
                  }}
                  className="flex-1 py-2.5 rounded-xl font-bold btn-toke-dark"
                >
                  Cobrar saldo ({formatSoles(inspectTarget.balance_due)})
                </button>
              )}
              {inspectTarget.status !== "CANCELLED" &&
                inspectTarget.status !== "COMPLETED" && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectTarget;
                      setInspectTarget(null);
                      setCancelTarget(target);
                    }}
                    className="px-3.5 py-2.5 rounded-xl font-bold bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700"
                  >
                    Cancelar
                  </button>
                )}
            </div>
          </div>
        )}
      </TokeModal>

      {/* Modal Reserva Manual / Fija Semanal */}
      <TokeModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        busy={savingManual}
        title="Nueva reserva manual o fija semanal"
        subtitle="Calcula la tarifa automáticamente según tus reglas día/noche."
      >
        <form onSubmit={handleCreateManual} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Cancha
            </label>
            <select
              value={mCourtId}
              onChange={(e) => {
                const next = e.target.value;
                setMCourtId(next);
                const auto = computeAutoPrice(next, mStart, mEnd, date);
                setMTotal(String(auto));
                setMDeposit(
                  String(Math.round((auto * complex.deposit_percentage) / 100))
                );
              }}
              className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
            >
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hora inicio
              </label>
              <input
                type="time"
                value={mStart}
                onChange={(e) => {
                  const next = e.target.value;
                  setMStart(next);
                  const auto = computeAutoPrice(mCourtId, next, mEnd, date);
                  setMTotal(String(auto));
                  setMDeposit(
                    String(
                      Math.round((auto * complex.deposit_percentage) / 100)
                    )
                  );
                }}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hora fin
              </label>
              <input
                type="time"
                value={mEnd}
                onChange={(e) => {
                  const next = e.target.value;
                  setMEnd(next);
                  const auto = computeAutoPrice(mCourtId, mStart, next, date);
                  setMTotal(String(auto));
                  setMDeposit(
                    String(
                      Math.round((auto * complex.deposit_percentage) / 100)
                    )
                  );
                }}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre del cliente / Academia *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Grupo Los Tigres"
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp (opcional)
              </label>
              <input
                type="tel"
                placeholder="999 888 777"
                value={mPhone}
                onChange={(e) => setMPhone(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Total (S/)
              </label>
              <input
                type="number"
                min="0"
                value={mTotal}
                onChange={(e) => setMTotal(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-base sm:text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Adelanto recibido (S/)
              </label>
              <input
                type="number"
                min="0"
                value={mDeposit}
                onChange={(e) => setMDeposit(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-base sm:text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 mr-1">Rápido:</span>
            {[
              { label: "Sin seña (S/ 0)", pct: 0 },
              { label: "50% seña", pct: 50 },
              { label: "100% pagado", pct: 100 },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  const t = Number(mTotal) || 0;
                  setMDeposit(String(Math.round((t * chip.pct) / 100)));
                }}
                className="px-2.5 py-1 rounded-lg bg-[#f4f7f4] hover:bg-emerald-50 border border-[#dce5df] text-[11px] font-bold text-[#071a12]"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ¿Cómo pagó el adelanto?
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {(["EFECTIVO", "YAPE", "PLIN", "TRANSFERENCIA"] as const).map(
                (m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMPayMethod(m)}
                    className={`py-2 rounded-xl text-[11px] font-bold border transition ${
                      mPayMethod === m
                        ? "bg-[#071a12] border-[#071a12] text-[#a3e635]"
                        : "bg-white border-slate-200 text-slate-700"
                    }`}
                  >
                    {m === "TRANSFERENCIA" ? "Transf." : m}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Bloqueo recurrente semanal para caseros / academias */}
          <div className="p-3 rounded-2xl bg-[#f4f7f4] border border-[#dce5df] space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-bold text-[#071a12] cursor-pointer">
              <input
                type="checkbox"
                checked={mRecurring}
                onChange={(e) => setMRecurring(e.target.checked)}
              />
              <Repeat className="w-3.5 h-3.5 text-emerald-700" />
              Repetir todas las semanas (casero fijo o academia)
            </label>
            {mRecurring && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600">Bloquear durante:</span>
                <select
                  value={mWeeks}
                  onChange={(e) => setMWeeks(e.target.value)}
                  className="rounded-lg bg-white border border-slate-300 px-2.5 py-1 text-xs font-bold text-[#071a12]"
                >
                  <option value="2">2 semanas</option>
                  <option value="4">4 semanas (1 mes)</option>
                  <option value="8">8 semanas (2 meses)</option>
                  <option value="12">12 semanas (3 meses)</option>
                </select>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={savingManual}
            className="w-full py-3 rounded-xl text-sm font-black btn-toke-primary disabled:opacity-50"
          >
            {savingManual
              ? "Guardando..."
              : mRecurring
              ? `Bloquear ${mWeeks} semanas seguidas`
              : "Guardar y confirmar turno"}
          </button>
        </form>
      </TokeModal>

      {/* Modal Validar entrada por cámara QR o código TK- */}
      <TokeModal
        open={checkinOpen}
        onClose={() => setCheckinOpen(false)}
        title="Validar entrada (QR)"
        subtitle="Escanea el QR del ticket del jugador con tu cámara o escribe su código."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          {/* Switch Cámara / Manual */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#f4f7f4] border border-[#dce5df]">
            <button
              type="button"
              onClick={() => {
                setCheckinMode("camera");
                setCheckinMatch(null);
                setCheckinError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                checkinMode === "camera"
                  ? "bg-[#071a12] text-[#a3e635] shadow-sm"
                  : "text-slate-600 hover:text-[#071a12]"
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              Cámara QR
            </button>
            <button
              type="button"
              onClick={() => {
                setCheckinMode("manual");
                setCheckinError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                checkinMode === "manual"
                  ? "bg-[#071a12] text-[#a3e635] shadow-sm"
                  : "text-slate-600 hover:text-[#071a12]"
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Código manual
            </button>
          </div>

          {checkinMode === "camera" && !checkinMatch && (
            <QrCheckinScanner
              key={scannerKey}
              active={
                checkinOpen &&
                checkinMode === "camera" &&
                !checkinMatch &&
                !checkinError
              }
              onScan={(text) => {
                void lookupCheckinRaw(text);
              }}
            />
          )}

          {checkinMode === "manual" && (
            <form onSubmit={handleLookupCheckin} className="flex gap-2">
              <input
                type="text"
                placeholder="Ej. TK-8F4K2A"
                value={checkinCode}
                onChange={(e) => setCheckinCode(e.target.value)}
                className="flex-1 rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm font-mono uppercase text-slate-900"
              />
              <button
                type="submit"
                disabled={checkinLoading}
                className="px-4 py-2.5 rounded-xl text-xs font-black btn-toke-dark disabled:opacity-50"
              >
                {checkinLoading ? "..." : "Buscar"}
              </button>
            </form>
          )}

          {checkinLoading && checkinMode === "camera" && (
            <p className="text-xs text-center font-mono text-emerald-700">
              Verificando ticket en sistema...
            </p>
          )}

          {checkinError && (
            <div className="space-y-2">
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
                {checkinError}
              </p>
              {checkinMode === "camera" && (
                <button
                  type="button"
                  onClick={() => {
                    setCheckinError(null);
                    setCheckinMatch(null);
                    setScannerKey((k) => k + 1);
                  }}
                  className="w-full py-2.5 rounded-xl text-xs font-bold btn-toke-secondary"
                >
                  Volver a escanear
                </button>
              )}
            </div>
          )}

          {checkinMatch && (
            <div className="p-4 rounded-2xl bg-[#f4f7f4] border border-[#dce5df] space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-black text-emerald-700">
                  {checkinMatch.verification_code}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    BOOKING_STATUS_META[checkinMatch.status].badgeClass
                  }`}
                >
                  {BOOKING_STATUS_META[checkinMatch.status].label}
                </span>
              </div>

              {checkinMatch.booking_date !== getTodayPeru() && (
                <div className="p-2.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                  <span>
                    ¡Ojo! Esta reserva es para el{" "}
                    <strong>{checkinMatch.booking_date}</strong> (no es de hoy).
                  </span>
                </div>
              )}

              <div>
                <p className="font-extrabold text-sm text-[#071a12]">
                  {checkinMatch.customer_name}
                </p>
                <p className="text-slate-600 mt-0.5">
                  {courts.find((c) => c.id === checkinMatch.court_id)?.name ||
                    "Cancha"}{" "}
                  · {formatHour12(checkinMatch.start_time)} –{" "}
                  {formatHour12(checkinMatch.end_time)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Tel: {checkinMatch.customer_phone}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#dce5df] font-mono">
                <span className="text-slate-600">Saldo pendiente</span>
                <strong
                  className={
                    Number(checkinMatch.balance_due) > 0
                      ? "text-amber-700 text-sm"
                      : "text-emerald-700 text-sm"
                  }
                >
                  {Number(checkinMatch.balance_due) > 0
                    ? formatSoles(checkinMatch.balance_due)
                    : "S/ 0 (Pagado)"}
                </strong>
              </div>

              {(checkinMatch.status === "HOLD" ||
                checkinMatch.status === "PENDING_REVIEW") &&
                (isExpiredHold(checkinMatch) ? (
                  <div className="p-2.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-900 font-bold text-center">
                    Bloqueo vencido sin captura — NO autorizar ingreso
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === checkinMatch.id}
                    onClick={async () => {
                      await handleConfirmBooking(checkinMatch);
                      setCheckinOpen(false);
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-black btn-toke-primary disabled:opacity-50"
                  >
                    Confirmar Yape y dar pase
                  </button>
                ))}

              {checkinMatch.status === "CONFIRMED" &&
                Number(checkinMatch.balance_due) > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = checkinMatch;
                      setCheckinOpen(false);
                      setCompleteTarget(target);
                    }}
                    className="w-full py-2.5 rounded-xl text-xs font-black btn-toke-primary"
                  >
                    Cobrar saldo ({formatSoles(checkinMatch.balance_due)}) y dar
                    ingreso
                  </button>
                )}

              {(checkinMatch.status === "COMPLETED" ||
                (checkinMatch.status === "CONFIRMED" &&
                  Number(checkinMatch.balance_due) <= 0)) && (
                <div className="space-y-2">
                  <div className="p-2.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 font-bold text-center">
                    {checkinMatch.is_verified
                      ? "✓ Ingreso verificado y pagado al 100%"
                      : "Pagado al 100% · Listo para ingresar"}
                  </div>
                  {!checkinMatch.is_verified && (
                    <button
                      type="button"
                      disabled={busyId === checkinMatch.id}
                      onClick={() => handleMarkVerified(checkinMatch)}
                      className="w-full py-2.5 rounded-xl text-xs font-black btn-toke-primary disabled:opacity-50"
                    >
                      Marcar ingreso en puerta
                    </button>
                  )}
                </div>
              )}

              {(checkinMatch.status === "CANCELLED" ||
                checkinMatch.status === "NO_SHOW") && (
                <div className="p-2.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-900 font-bold text-center">
                  Reserva cancelada — NO autorizar ingreso
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setCheckinMatch(null);
                  setCheckinCode("");
                  setCheckinError(null);
                  setScannerKey((k) => k + 1);
                }}
                className="w-full py-2 rounded-xl text-xs font-semibold btn-toke-secondary"
              >
                Escanear otro QR
              </button>
            </div>
          )}
        </div>
      </TokeModal>

      {/* Modal Cobrar Saldo */}
      <TokeModal
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        busy={Boolean(busyId)}
        title={`Cobrar saldo — ${completeTarget?.customer_name || ""}`}
        subtitle={`Saldo pendiente: ${formatSoles(
          completeTarget?.balance_due || 0
        )}`}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleCompletePayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["EFECTIVO", "YAPE", "PLIN", "TRANSFERENCIA"] as const).map(
              (m) => (
                <button
                  key={m}
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => setBalanceMethod(m)}
                  className={`py-2.5 rounded-xl text-xs font-bold border ${
                    balanceMethod === m
                      ? "bg-[#071a12] border-[#071a12] text-[#a3e635]"
                      : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  {m}
                </button>
              )
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={Boolean(busyId)}
              onClick={() => setCompleteTarget(null)}
              className="flex-1 py-2.5 rounded-xl text-xs font-semibold btn-toke-secondary"
            >
              Volver
            </button>
            <button
              type="submit"
              disabled={Boolean(busyId)}
              className="flex-1 py-2.5 rounded-xl text-xs font-black btn-toke-primary disabled:opacity-50"
            >
              {busyId ? "Guardando..." : "Marcar cobrado"}
            </button>
          </div>
        </form>
      </TokeModal>

      {/* Modal Confirmar Cancelación */}
      <TokeModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        busy={Boolean(busyId)}
        title="¿Liberar este horario?"
        subtitle={`Se cancelará la reserva ${
          cancelTarget?.verification_code || ""
        } de ${cancelTarget?.customer_name || ""}.`}
        maxWidthClass="max-w-sm"
      >
        <div className="flex gap-2">
          <button
            type="button"
            disabled={Boolean(busyId)}
            onClick={() => setCancelTarget(null)}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold btn-toke-secondary"
          >
            No, mantener
          </button>
          <button
            type="button"
            disabled={Boolean(busyId)}
            onClick={handleCancelBooking}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
          >
            {busyId ? "Liberando..." : "Sí, liberar turno"}
          </button>
        </div>
      </TokeModal>
    </ComplexAdminShell>
  );
}
