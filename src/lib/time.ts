export const PERU_TIMEZONE = "America/Lima";

/** Fecha actual en Trujillo/Perú en formato YYYY-MM-DD */
export function getTodayPeru(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PERU_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Suma días a una fecha YYYY-MM-DD (sin corrimiento UTC-5) */
export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

/** Día de la semana (0=Dom..6=Sáb) para una fecha YYYY-MM-DD en Perú */
export function getDayOfWeekPeru(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
}

/** Minutos transcurridos hoy en hora de Trujillo/Perú (0..1439) */
export function getCurrentMinutesPeru(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: PERU_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value || 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value || 0);
  return h * 60 + m;
}

/** Convierte "HH:MM" o "HH:MM:SS" a minutos */
export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Formatea "19:00:00" -> "7:00 pm" (y "24:00" -> "12:00 am") */
export function formatHour12(t: string): string {
  const [hRaw, mRaw] = t.split(":").map(Number);
  const h = (hRaw || 0) % 24;
  const m = mRaw || 0;
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Formatea "YYYY-MM-DD" -> "Dom 06 dic" en español Perú */
export function formatYmdShort(ymd: string): string {
  try {
    const [y, m, d] = ymd.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    return new Intl.DateTimeFormat("es-PE", {
      timeZone: "UTC",
      weekday: "short",
      day: "2-digit",
      month: "short",
    }).format(dt);
  } catch {
    return ymd;
  }
}

/** Formatea timestamp ISO en fecha y hora exacta de Trujillo/Perú */
export function formatDateTimePeru(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-PE", {
      timeZone: PERU_TIMEZONE,
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function formatSoles(amount: number): string {
  const num = Number(amount) || 0;
  return `S/ ${Number.isInteger(num) ? num : num.toFixed(2)}`;
}

export function safeExternalUrl(
  raw: string | null | undefined
): string | null {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:"
      ? u.toString()
      : null;
  } catch {
    return null;
  }
}

export function buildWhatsAppUrl(
  rawPhone: string | null | undefined,
  message?: string
): string | null {
  let digits = (rawPhone || "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length === 9 && digits.startsWith("9")) {
    digits = `51${digits}`;
  }
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}${
    message ? `?text=${encodeURIComponent(message)}` : ""
  }`;
}

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 5 * 1024 * 1024;

export async function compressVoucherImage(file: File): Promise<File> {
  if (!ALLOWED_MIMES.has(file.type)) {
    throw new Error("Solo se permiten capturas JPG, PNG o WebP.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("La imagen supera los 5 MB.");
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxW = 1080;
      const scale = Math.min(1, maxW / (img.width || maxW));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(
            new File([blob], file.name.replace(/\.[^.]+$/, ".webp"), {
              type: "image/webp",
            })
          );
        },
        "image/webp",
        0.8
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo leer la captura seleccionada."));
    };
    img.src = url;
  });
}
