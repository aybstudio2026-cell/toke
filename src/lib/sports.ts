import type { BookingStatus, SportType, SurfaceType } from "@/types/database";

export const SPORT_LABELS: Record<SportType, string> = {
  futbol_5: "Fútbol 5 / Fulbito",
  futbol_7: "Fútbol 7",
  futbol_8: "Fútbol 8",
  futbol_11: "Fútbol 11",
  voley: "Vóley",
  basket: "Básquet",
  padel: "Pádel",
  tenis: "Tenis",
  multiusos: "Multiusos",
};

export const SURFACE_LABELS: Record<SurfaceType, string> = {
  grass_sintetico: "Grass sintético",
  grass_natural: "Grass natural",
  losa_cemento: "Losa de cemento",
  parquet: "Parquet",
  arcilla: "Arcilla",
  acrilico: "Acrílico",
};

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; badgeClass: string }
> = {
  HOLD: {
    label: "Esperando Yape",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  PENDING_REVIEW: {
    label: "Por validar",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
  CONFIRMED: {
    label: "Confirmada",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  COMPLETED: {
    label: "Jugada y cobrada",
    badgeClass: "bg-lime-100 text-emerald-950 border-lime-300",
  },
  CANCELLED: {
    label: "Cancelada",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
  NO_SHOW: {
    label: "No llegó",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
};
