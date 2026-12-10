"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  ChevronRight,
  Clock,
  Lightbulb,
  MapPin,
  MessageCircle,
  Moon,
  Ruler,
  ShieldCheck,
  Sun,
  Users,
  X,
  Zap,
} from "lucide-react";
import { getTokeBrowserClient } from "@/lib/supabase/client";
import { fetchComplexSubscription } from "@/lib/supabase/auth";
import TokeLogoMark from "@/components/TokeLogoMark";
import CourtIllustration from "@/components/CourtIllustration";
import { buildHourlySlots, resolveSlotPrice } from "@/lib/pricing";
import { SPORT_LABELS, SURFACE_LABELS } from "@/lib/sports";
import {
  addDaysYmd,
  buildWhatsAppUrl,
  formatHour12,
  formatSoles,
  formatYmdShort,
  getCurrentMinutesPeru,
  getTodayPeru,
  safeExternalUrl,
  timeToMinutes,
} from "@/lib/time";
import type {
  Complex,
  ComplexSubscriptionStatus,
  Court,
  PriceRule,
  PublicSlotAvailability,
  SportType,
} from "@/types/database";

interface Props {
  complex: Complex;
  courts: Court[];
  priceRules: PriceRule[];
}

export default function PublicBookingClient({
  complex,
  courts,
  priceRules,
}: Props) {
  const router = useRouter();

  const [todayPeru, setTodayPeru] = useState<string>("");
  const [nowMinutesPeru, setNowMinutesPeru] = useState<number>(0);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSport, setSelectedSport] = useState<SportType | "ALL">("ALL");

  const [busySlots, setBusySlots] = useState<PublicSlotAvailability[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [selectedCourt, setSelectedCourt] = useState<Court | null>(null);
  const [selectedHours, setSelectedHours] = useState<number[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subStatus, setSubStatus] = useState<ComplexSubscriptionStatus | null>(
    null
  );

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      const today = getTodayPeru();
      setTodayPeru(today);
      setSelectedDate(today);
      setNowMinutesPeru(getCurrentMinutesPeru());
    }, 0);
    fetchComplexSubscription(complex.id).then((res) => {
      if (active) setSubStatus(res);
    });
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [complex.id]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, submitting]);

  const dateOptions = useMemo(() => {
    if (!todayPeru) return [];
    return Array.from({ length: 7 }, (_, i) => addDaysYmd(todayPeru, i));
  }, [todayPeru]);

  const sportsAvailable = useMemo(() => {
    const set = new Set<SportType>();
    courts.forEach((c) => set.add(c.sport_type));
    return Array.from(set);
  }, [courts]);

  const filteredCourts = useMemo(() => {
    if (selectedSport === "ALL") return courts;
    return courts.filter((c) => c.sport_type === selectedSport);
  }, [courts, selectedSport]);

  const hourSlots = useMemo(
    () =>
      buildHourlySlots(
        complex.open_time || "07:00",
        complex.close_time || "23:00"
      ),
    [complex.open_time, complex.close_time]
  );

  const daySlots = useMemo(
    () => hourSlots.filter((s) => s.hour < 18),
    [hourSlots]
  );
  const nightSlots = useMemo(
    () => hourSlots.filter((s) => s.hour >= 18),
    [hourSlots]
  );

  useEffect(() => {
    if (!selectedDate) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoadingSlots(true);
      const supabase = getTokeBrowserClient();
      const { data } = await supabase
        .from("public_court_availability")
        .select("*")
        .eq("complex_id", complex.id)
        .eq("booking_date", selectedDate);
      if (active) {
        setBusySlots((data ?? []) as PublicSlotAvailability[]);
        setLoadingSlots(false);
      }
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [complex.id, selectedDate]);

  function isSlotOccupied(courtId: string, slotStart: string, slotEnd: string) {
    const sMin = timeToMinutes(slotStart);
    const eMin = timeToMinutes(slotEnd);
    return busySlots.some((b) => {
      if (b.court_id !== courtId) return false;
      const bs = timeToMinutes(b.start_time);
      const be = timeToMinutes(b.end_time);
      return bs < eMin && be > sMin;
    });
  }

  function isSlotBuffered(courtId: string, slotStart: string, slotEnd: string) {
    if (!complex.block_next_hour) return false;
    const sMin = timeToMinutes(slotStart);
    const eMin = timeToMinutes(slotEnd);
    return busySlots.some((b) => {
      if (b.court_id !== courtId) return false;
      const bs = timeToMinutes(b.start_time);
      const be = timeToMinutes(b.end_time);
      // Coincide con la ventana de 60 min de pausa alrededor de una reserva activa
      return bs < eMin + 60 && be + 60 > sMin;
    });
  }

  function isSlotPast(slotStart: string) {
    if (!todayPeru || selectedDate !== todayPeru) return false;
    return timeToMinutes(slotStart) <= nowMinutesPeru;
  }

  function getCourtSummary(court: Court) {
    if (!selectedDate) return { minPrice: 0, freeCount: 0 };
    let minPrice = Infinity;
    let freeCount = 0;
    for (const s of hourSlots) {
      const p = resolveSlotPrice(court, selectedDate, s.start, priceRules);
      if (p < minPrice) minPrice = p;
      if (
        !isSlotOccupied(court.id, s.start, s.end) &&
        !isSlotBuffered(court.id, s.start, s.end) &&
        !isSlotPast(s.start)
      ) {
        freeCount++;
      }
    }
    return {
      minPrice: Number.isFinite(minPrice) ? minPrice : 80,
      freeCount,
    };
  }

  function handleToggleHour(hour: number) {
    setError(null);
    setSelectedHours((prev) => {
      if (prev.length === 0) return [hour];
      const sorted = [...prev].sort((a, b) => a - b);
      const min = sorted[0];
      const max = sorted[sorted.length - 1];

      if (hour === min) return sorted.slice(1);
      if (hour === max) return sorted.slice(0, -1);
      if (hour === min - 1 && sorted.length < 3) return [hour, ...sorted];
      if (hour === max + 1 && sorted.length < 3) return [...sorted, hour];
      return [hour];
    });
  }

  const selectionSummary = useMemo(() => {
    if (!selectedCourt || selectedHours.length === 0 || !selectedDate) {
      return null;
    }
    const sorted = [...selectedHours].sort((a, b) => a - b);
    const start = `${String(sorted[0]).padStart(2, "0")}:00`;
    const end = `${String(sorted[sorted.length - 1] + 1).padStart(2, "0")}:00`;

    let total = 0;
    for (const h of sorted) {
      const hStr = `${String(h).padStart(2, "0")}:00`;
      total += resolveSlotPrice(selectedCourt, selectedDate, hStr, priceRules);
    }
    const deposit = Math.round((total * complex.deposit_percentage) / 100);
    return { start, end, hoursCount: sorted.length, total, deposit };
  }, [
    selectedCourt,
    selectedHours,
    selectedDate,
    priceRules,
    complex.deposit_percentage,
  ]);

  async function handleConfirmHold(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourt || !selectionSummary || !selectedDate || submitting) {
      return;
    }

    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();
    if (cleanName.length < 2) {
      setError("Ingresa tu nombre para registrar la reserva.");
      return;
    }
    if (cleanPhone.replace(/\D/g, "").length < 8) {
      setError("Ingresa tu número de WhatsApp (mínimo 8 dígitos).");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const supabase = getTokeBrowserClient();
      const { data, error: rpcErr } = await supabase.rpc(
        "create_public_booking",
        {
          p_complex_id: complex.id,
          p_court_id: selectedCourt.id,
          p_booking_date: selectedDate,
          p_start_time: selectionSummary.start,
          p_end_time: selectionSummary.end,
          p_customer_name: cleanName,
          p_customer_phone: cleanPhone,
          p_total_amount: selectionSummary.total,
          p_deposit_required: selectionSummary.deposit,
        }
      );

      if (rpcErr) throw rpcErr;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row?.verification_token) {
        throw new Error("No se pudo generar tu ticket de reserva.");
      }

      router.push(`/${complex.slug}/reserva/${row.verification_token}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ese horario acaba de ser tomado. Elige otro bloque."
      );
      setSubmitting(false);
    }
  }

  const waComplexHref = buildWhatsAppUrl(
    complex.phone,
    `Hola ${complex.name}, tengo una consulta sobre las canchas en Toke.`
  );
  const customLogoUrl = safeExternalUrl(complex.logo_url);

  function renderSlotButton(
    court: Court,
    slot: { start: string; end: string; hour: number }
  ) {
    const occupied = isSlotOccupied(court.id, slot.start, slot.end);
    const buffered = !occupied && isSlotBuffered(court.id, slot.start, slot.end);
    const past = isSlotPast(slot.start);
    const disabled = occupied || buffered || past || !selectedDate;
    const isSelected = selectedHours.includes(slot.hour);
    const price = selectedDate
      ? resolveSlotPrice(court, selectedDate, slot.start, priceRules)
      : 0;

    return (
      <button
        key={slot.start}
        type="button"
        disabled={disabled}
        onClick={() => handleToggleHour(slot.hour)}
        className={`p-2.5 rounded-xl border text-center transition ${
          isSelected
            ? "bg-[#071a12] text-[#a3e635] border-[#071a12] font-black shadow-md"
            : buffered
            ? "bg-amber-50/70 border-amber-200/80 text-amber-700/80 cursor-not-allowed"
            : disabled
            ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed line-through"
            : "bg-white border-[#dce5df] text-[#071a12] hover:border-emerald-600 hover:bg-emerald-50/50"
        }`}
      >
        <p className="text-xs font-bold leading-none">
          {formatHour12(slot.start)}
        </p>
        <p
          className={`text-[11px] font-mono mt-1 ${
            isSelected
              ? "text-white font-bold"
              : buffered
              ? "text-amber-700 font-semibold"
              : disabled
              ? "text-slate-400"
              : "text-emerald-700 font-semibold"
          }`}
        >
          {occupied
            ? "Ocupado"
            : buffered
            ? "Pausa"
            : past
            ? "Pasó"
            : formatSoles(price)}
        </p>
      </button>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7f4] text-[#071a12] pb-28">
      {/* Header exclusivo del complejo (sin fuga a otros locales ni botón Panel) */}
      <header className="sticky top-0 z-40 bg-[#071a12] text-white border-b border-emerald-950 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {customLogoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={customLogoUrl}
                  alt={complex.name}
                  width={36}
                  height={36}
                  className="w-9 h-9 rounded-xl object-cover border border-emerald-400/30 shrink-0 bg-white"
                />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-[#0e2b1e] border border-emerald-400/25 flex items-center justify-center shrink-0">
                  <TokeLogoMark className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-white truncate leading-tight">
                  {complex.name}
                </h1>
                <p className="text-[11px] text-emerald-200/80 truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#a3e635] shrink-0" />
                  {[complex.address, complex.district, complex.city]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            {waComplexHref && (
              <a
                href={waComplexHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0e2b1e] border border-emerald-400/25 text-[#a3e635] hover:bg-[#163d2b] text-xs font-bold shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span
              className={`px-3 py-1 rounded-full font-bold ${
                !selectedCourt
                  ? "bg-[#a3e635] text-[#071a12]"
                  : "bg-[#0e2b1e] text-[#a3e635]"
              }`}
            >
              1. Elige tu cancha
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-emerald-600" />
            <span
              className={`px-3 py-1 rounded-full font-bold ${
                selectedCourt
                  ? "bg-[#a3e635] text-[#071a12]"
                  : "bg-[#0e2b1e] text-emerald-300/60"
              }`}
            >
              2. Elige tus horas
            </span>
          </div>
        </div>
      </header>

      <main
        id="contenido-principal"
        className="max-w-4xl mx-auto px-4 py-6 space-y-6"
      >
        {subStatus?.is_blocked ? (
          <div className="toke-card rounded-3xl p-8 max-w-lg mx-auto text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
              <Clock className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-black text-[#071a12]">
                Reservas en línea pausadas temporalmente
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Por el momento las reservas web de{" "}
                <strong>{complex.name}</strong> se encuentran en pausa. Puedes
                consultar disponibilidad directamente por WhatsApp.
              </p>
            </div>
            {waComplexHref && (
              <a
                href={waComplexHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-black btn-toke-primary"
              >
                <MessageCircle className="w-4 h-4" />
                Escribir a {complex.name} por WhatsApp
              </a>
            )}
          </div>
        ) : !selectedCourt ? (
          <>
            {sportsAvailable.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  aria-pressed={selectedSport === "ALL"}
                  onClick={() => setSelectedSport("ALL")}
                  className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition ${
                    selectedSport === "ALL"
                      ? "bg-[#071a12] text-[#a3e635] border-[#071a12]"
                      : "bg-white text-slate-700 border-[#dce5df] hover:border-emerald-500"
                  }`}
                >
                  Todos ({courts.length})
                </button>
                {sportsAvailable.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    aria-pressed={selectedSport === sp}
                    onClick={() => setSelectedSport(sp)}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition ${
                      selectedSport === sp
                        ? "bg-[#071a12] text-[#a3e635] border-[#071a12]"
                        : "bg-white text-slate-700 border-[#dce5df] hover:border-emerald-500"
                    }`}
                  >
                    {SPORT_LABELS[sp]}
                  </button>
                ))}
              </div>
            )}

            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#071a12]">
                ¿En qué cancha quieres jugar?
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Toca el campo que prefieras para ver sus horarios libres y
                separar 1 o más horas.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredCourts.map((court) => {
                const { minPrice, freeCount } = getCourtSummary(court);
                return (
                  <button
                    key={court.id}
                    type="button"
                    onClick={() => {
                      setSelectedCourt(court);
                      setSelectedHours([]);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="group text-left bg-white rounded-3xl border border-[#dce5df] hover:border-emerald-500 shadow-sm hover:shadow-md transition overflow-hidden flex flex-col"
                  >
                    {/* Figura VERTICAL del campo con badges arriba sin solapar */}
                    <div className="p-4 pb-3 bg-slate-50 border-b border-slate-100 flex flex-col items-center gap-3">
                      <div className="w-full flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold bg-[#071a12] text-white px-2.5 py-1 rounded-full">
                          {SPORT_LABELS[court.sport_type]}
                        </span>
                        <span className="text-[11px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">
                          {selectedDate ? `Desde ${formatSoles(minPrice)}/h` : "..."}
                        </span>
                      </div>
                      <CourtIllustration
                        sportType={court.sport_type}
                        surfaceType={court.surface_type}
                        lengthM={court.length_m}
                        widthM={court.width_m}
                        className="w-36 h-52 rounded-2xl shadow-md transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <h3 className="font-extrabold text-base text-[#071a12] group-hover:text-emerald-700 transition">
                          {court.name}
                        </h3>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                          <span>{SURFACE_LABELS[court.surface_type]}</span>
                          {court.length_m && court.width_m && (
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                              <Ruler className="w-3.5 h-3.5 text-emerald-600" />
                              {Number(court.length_m)}m × {Number(court.width_m)}m
                            </span>
                          )}
                          {court.capacity_players && (
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {court.capacity_players} jug.
                            </span>
                          )}
                        </div>

                        {court.description && (
                          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                            {court.description}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {court.has_lighting && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">
                              <Lightbulb className="w-3 h-3" />
                              Reflectores LED
                            </span>
                          )}
                          {court.is_roofed && (
                            <span className="text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200 px-2 py-0.5 rounded-full">
                              Techada
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-600">
                          {loadingSlots || !selectedDate
                            ? "Consultando..."
                            : freeCount > 0
                            ? `${freeCount} horarios libres ${
                                selectedDate === todayPeru
                                  ? "hoy"
                                  : `el ${formatYmdShort(selectedDate)}`
                              }`
                            : `Sin turnos libres ${
                                selectedDate === todayPeru
                                  ? "hoy"
                                  : `el ${formatYmdShort(selectedDate)}`
                              }`}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 group-hover:translate-x-0.5 transition">
                          Ver horas
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => {
                setSelectedCourt(null);
                setSelectedHours([]);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#071a12]"
            >
              <ArrowLeft className="w-4 h-4" />
              Cambiar cancha
            </button>

            <div className="toke-card rounded-3xl p-4 flex items-center gap-4">
              <CourtIllustration
                sportType={selectedCourt.sport_type}
                surfaceType={selectedCourt.surface_type}
                lengthM={selectedCourt.length_m}
                widthM={selectedCourt.width_m}
                className="w-16 h-24 rounded-xl shrink-0 shadow-sm"
              />
              <div className="min-w-0 space-y-1">
                <span className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
                  {SPORT_LABELS[selectedCourt.sport_type]}
                </span>
                <h2 className="text-base sm:text-lg font-extrabold text-[#071a12] truncate">
                  {selectedCourt.name}
                </h2>
                <p className="text-xs text-slate-600">
                  {SURFACE_LABELS[selectedCourt.surface_type]}
                  {selectedCourt.length_m && selectedCourt.width_m
                    ? ` · ${Number(selectedCourt.length_m)}m × ${Number(
                        selectedCourt.width_m
                      )}m`
                    : ""}
                </p>
              </div>
            </div>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold uppercase tracking-wider text-emerald-800 inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Elige el día
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  Hora Perú (UTC-5)
                </span>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {dateOptions.map((ymd, idx) => {
                  const active = selectedDate === ymd;
                  return (
                    <button
                      key={ymd}
                      type="button"
                      onClick={() => {
                        setSelectedDate(ymd);
                        setSelectedHours([]);
                      }}
                      className={`shrink-0 px-3.5 py-2.5 rounded-2xl border text-left transition ${
                        active
                          ? "bg-[#071a12] border-[#071a12] text-white shadow-sm"
                          : "bg-white border-[#dce5df] text-slate-700 hover:border-emerald-500"
                      }`}
                    >
                      <p
                        className={`text-[10px] font-mono uppercase font-bold min-h-[14px] ${
                          active ? "text-[#a3e635]" : "text-emerald-700"
                        }`}
                      >
                        {idx === 0 ? "Hoy" : idx === 1 ? "Mañana" : "Próx."}
                      </p>
                      <p className="text-xs font-bold capitalize">
                        {formatYmdShort(ymd)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="toke-card rounded-3xl p-4 sm:p-5 space-y-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold uppercase tracking-wider text-emerald-800 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Toca 1 a 3 horas seguidas
                </span>
                {loadingSlots && (
                  <span className="text-[11px] font-mono text-slate-500">
                    Actualizando...
                  </span>
                )}
              </div>

              {daySlots.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-amber-700 inline-flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5" />
                    Turno Día (sin reflectores)
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {daySlots.map((slot) =>
                      renderSlotButton(selectedCourt, slot)
                    )}
                  </div>
                </div>
              )}

              {nightSlots.length > 0 && (
                <div className="space-y-2.5 pt-3 border-t border-slate-100">
                  <p className="text-xs font-bold text-indigo-700 inline-flex items-center gap-1.5">
                    <Moon className="w-3.5 h-3.5" />
                    Turno Noche (con reflectores LED)
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {nightSlots.map((slot) =>
                      renderSlotButton(selectedCourt, slot)
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="max-w-4xl mx-auto px-4 pt-4 pb-6 text-center text-[11px] text-slate-400">
        {complex.name} · Reservas al toque con{" "}
        <span className="font-bold text-emerald-700">Toke</span>
      </footer>

      {/* Barra fija inferior de reserva */}
      {selectionSummary && selectedCourt && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-emerald-900 bg-[#071a12] text-white px-4 py-3.5 shadow-2xl">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {selectedCourt.name} · {formatHour12(selectionSummary.start)} –{" "}
                {formatHour12(selectionSummary.end)}
              </p>
              <p className="text-xs text-emerald-200 font-mono">
                Total {formatSoles(selectionSummary.total)} · Seña (
                {complex.deposit_percentage}%):{" "}
                <strong className="text-[#a3e635]">
                  {formatSoles(selectionSummary.deposit)}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="shrink-0 px-5 py-3 rounded-xl text-xs sm:text-sm font-black btn-toke-primary inline-flex items-center gap-1.5"
            >
              <Zap className="w-4 h-4" />
              Reservar al toque
            </button>
          </div>
        </div>
      )}

      {/* Modal de datos del jugador (blanco limpio) */}
      {modalOpen && selectionSummary && selectedCourt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setModalOpen(false);
            }
          }}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-[#dce5df] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2
                  id="booking-modal-title"
                  className="text-base font-extrabold text-[#071a12]"
                >
                  Separa tu turno ahora
                </h2>
                <p className="text-xs text-slate-500">
                  Bloquearemos tu horario por {complex.hold_minutes} min para tu
                  Yape/Plin.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
                aria-label="Cerrar"
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#f4f7f4] border border-[#dce5df] text-xs space-y-1">
              <p className="font-bold text-[#071a12]">{selectedCourt.name}</p>
              <p className="text-slate-600 capitalize">
                {formatYmdShort(selectedDate)} ·{" "}
                {formatHour12(selectionSummary.start)} –{" "}
                {formatHour12(selectionSummary.end)}
              </p>
              <p className="text-emerald-800 font-mono pt-1">
                Total: {formatSoles(selectionSummary.total)} · Adelanto
                Yape/Plin:{" "}
                <strong className="text-emerald-700">
                  {formatSoles(selectionSummary.deposit)}
                </strong>
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50/90 border border-amber-200/80 text-[11px] text-amber-950 flex items-start gap-2 leading-relaxed">
              <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong>Puntualidad:</strong> llega 10 min antes. El turno
                cierra 5 min antes de la hora en punto para cambio de equipo;
                los minutos de retraso no se extienden.
              </span>
            </div>

            <form onSubmit={handleConfirmHold} className="space-y-3.5">
              <div>
                <label
                  htmlFor="booking-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tu nombre *
                </label>
                <input
                  id="booking-name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Ej. Diego Ramos"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-emerald-600"
                />
              </div>
              <div>
                <label
                  htmlFor="booking-phone"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tu WhatsApp *
                </label>
                <input
                  id="booking-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="999 888 777"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900 focus:border-emerald-600"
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
                disabled={submitting}
                className="w-full py-3.5 rounded-xl text-sm font-black btn-toke-primary disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {submitting
                  ? "Bloqueando turno..."
                  : `Continuar a Yape / Plin (${formatSoles(
                      selectionSummary.deposit
                    )})`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
