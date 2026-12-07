import type { Court, PriceRule } from "@/types/database";
import { getDayOfWeekPeru, timeToMinutes } from "@/lib/time";

export interface HourSlot {
  start: string; // "18:00"
  end: string;   // "19:00"
  hour: number;
}

/** Genera bloques de 1 hora entre open_time y close_time del complejo */
export function buildHourlySlots(
  openTime = "07:00",
  closeTime = "23:00"
): HourSlot[] {
  const startH = Math.floor(timeToMinutes(openTime) / 60);
  const endH = Math.ceil(timeToMinutes(closeTime) / 60);
  const slots: HourSlot[] = [];
  for (let h = startH; h < endH; h++) {
    const s = `${String(h).padStart(2, "0")}:00`;
    const e = `${String(h + 1).padStart(2, "0")}:00`;
    slots.push({ start: s, end: e, hour: h });
  }
  return slots;
}

/** Calcula tarifa por hora para una cancha, fecha YYYY-MM-DD (Perú) y hora de inicio */
export function resolveSlotPrice(
  court: Court,
  ymd: string,
  slotStart: string,
  rules: PriceRule[]
): number {
  const dow = getDayOfWeekPeru(ymd);
  const slotMin = timeToMinutes(slotStart);

  const matching = rules
    .filter((r) => {
      if (!r.is_active) return false;
      if (r.court_id && r.court_id !== court.id) return false;
      if (!r.court_id && r.sport_type && r.sport_type !== court.sport_type) {
        return false;
      }
      if (!r.days_of_week.includes(dow)) return false;
      const rStart = timeToMinutes(r.start_time);
      const rEnd = timeToMinutes(r.end_time);
      return slotMin >= rStart && slotMin < rEnd;
    })
    .sort((a, b) => {
      // Más específico primero (court_id > sport_type > general), luego mayor priority
      const specA = a.court_id ? 3 : a.sport_type ? 2 : 1;
      const specB = b.court_id ? 3 : b.sport_type ? 2 : 1;
      if (specB !== specA) return specB - specA;
      return b.priority - a.priority;
    });

  return matching[0] ? Number(matching[0].price_per_hour) : 80;
}
