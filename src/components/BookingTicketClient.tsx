"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Upload,
} from "lucide-react";
import { getTokeBrowserClient } from "@/lib/supabase/client";
import TokeLogoMark from "@/components/TokeLogoMark";
import { BOOKING_STATUS_META, SPORT_LABELS } from "@/lib/sports";
import {
  buildWhatsAppUrl,
  compressVoucherImage,
  formatHour12,
  formatSoles,
  formatYmdShort,
  safeExternalUrl,
} from "@/lib/time";
import type { Complex, PaymentMethod, VerifiedTicket } from "@/types/database";

interface Props {
  complex: Complex;
  initialTicket: VerifiedTicket;
  token: string;
}

export default function BookingTicketClient({
  complex,
  initialTicket,
  token,
}: Props) {
  const [ticket, setTicket] = useState<VerifiedTicket>(initialTicket);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const [payMethod, setPayMethod] = useState<PaymentMethod>("YAPE");
  const [opCode, setOpCode] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedOk, setUploadedOk] = useState(false);

  useEffect(() => {
    if (ticket.status !== "HOLD" || !ticket.hold_expires_at) {
      const t = setTimeout(() => setSecondsLeft(null), 0);
      return () => clearTimeout(t);
    }

    const update = () => {
      const diff = Math.max(
        0,
        Math.floor(
          (new Date(ticket.hold_expires_at!).getTime() - Date.now()) / 1000
        )
      );
      setSecondsLeft(diff);
    };
    const init = setTimeout(update, 0);
    const id = setInterval(update, 1000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, [ticket.status, ticket.hold_expires_at]);

  async function copyNumber(num: string) {
    try {
      await navigator.clipboard.writeText(num.replace(/\s+/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleUploadVoucher(file: File) {
    if (uploading) return;
    setUploading(true);
    setUploadError(null);

    try {
      const compressed = await compressVoucherImage(file);
      const supabase = getTokeBrowserClient();
      const unique =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}`;
      const ext =
        compressed.type === "image/png"
          ? "png"
          : compressed.type === "image/jpeg"
          ? "jpg"
          : "webp";
      const filePath = `${complex.id}/${ticket.booking_id}-${unique}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from("toke-vouchers")
        .upload(filePath, compressed, {
          contentType: compressed.type || "image/webp",
          upsert: false,
        });

      if (upErr) throw new Error(`Error subiendo captura: ${upErr.message}`);

      const { data: pub } = supabase.storage
        .from("toke-vouchers")
        .getPublicUrl(filePath);

      const { error: insErr } = await supabase.from("payment_vouchers").insert({
        complex_id: complex.id,
        booking_id: ticket.booking_id,
        payment_method: payMethod,
        image_url: pub.publicUrl,
        extracted_amount: ticket.deposit_required,
        operation_code: opCode.trim() || null,
        ocr_status: "PENDING",
      });

      if (insErr) throw insErr;

      setTicket((prev) => ({ ...prev, status: "PENDING_REVIEW" }));
      setUploadedOk(true);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "No se pudo subir el comprobante."
      );
    } finally {
      setUploading(false);
    }
  }

  const meta = BOOKING_STATUS_META[ticket.status];
  const mins = secondsLeft !== null ? Math.floor(secondsLeft / 60) : 0;
  const secs = secondsLeft !== null ? secondsLeft % 60 : 0;
  const isHoldExpired = ticket.status === "HOLD" && secondsLeft === 0;

  const waHref = buildWhatsAppUrl(
    complex.phone,
    `Hola ${complex.name}, envié mi reserva ${ticket.verification_code} en ${
      ticket.court_name
    } (${formatYmdShort(ticket.booking_date)} ${formatHour12(
      ticket.start_time
    )}).`
  );
  const customLogoUrl = safeExternalUrl(complex.logo_url);
  const yapeQrImgUrl = safeExternalUrl(complex.yape_qr_url);
  const activePayNumber =
    payMethod === "PLIN"
      ? complex.plin_number || complex.yape_number
      : complex.yape_number || complex.plin_number;
  const activePayLabel =
    payMethod === "PLIN" && complex.plin_number
      ? "PLIN DEL COMPLEJO"
      : payMethod === "YAPE" && complex.yape_number
      ? "YAPE DEL COMPLEJO"
      : "YAPE / PLIN DEL COMPLEJO";

  return (
    <div className="min-h-screen bg-[#f4f7f4] text-[#071a12]">
      <header className="bg-[#071a12] text-white px-4 h-14 flex items-center justify-between">
        <Link
          href={`/${complex.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-100 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a {complex.name}
        </Link>
        {customLogoUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={customLogoUrl}
            alt={complex.name}
            width={28}
            height={28}
            className="w-7 h-7 rounded-lg object-cover border border-emerald-400/30 bg-white"
          />
        ) : (
          <TokeLogoMark className="w-6 h-6" />
        )}
      </header>

      <main id="contenido-principal" className="max-w-md mx-auto px-4 py-6">
        <div className="toke-card rounded-3xl p-6 space-y-5 text-center">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">
              {complex.name}
            </span>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${meta.badgeClass}`}
            >
              {meta.label}
            </span>
          </div>

          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
              Código de ingreso
            </p>
            <p className="text-3xl font-black font-mono text-[#071a12] tracking-widest mt-1">
              {ticket.verification_code}
            </p>
          </div>

          <div className="inline-block p-3.5 rounded-2xl bg-white border-2 border-[#dce5df]">
            <QRCodeSVG
              value={`TOKE:${ticket.verification_code}:${token}`}
              size={156}
              level="M"
            />
          </div>

          <div className="text-left p-4 rounded-2xl bg-[#f4f7f4] border border-[#dce5df] space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Cancha</span>
              <span className="font-bold text-[#071a12]">
                {ticket.court_name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Deporte</span>
              <span className="text-slate-700 font-medium">
                {SPORT_LABELS[ticket.sport_type]}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Fecha</span>
              <span className="text-slate-700 font-medium capitalize">
                {formatYmdShort(ticket.booking_date)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Horario</span>
              <span className="font-bold text-emerald-700">
                {formatHour12(ticket.start_time)} –{" "}
                {formatHour12(ticket.end_time)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#dce5df]">
              <span className="text-slate-500">Total / Adelanto</span>
              <span className="font-mono font-bold text-[#071a12]">
                {formatSoles(ticket.total_amount)} /{" "}
                <span className="text-emerald-700">
                  {formatSoles(ticket.deposit_required)}
                </span>
              </span>
            </div>
          </div>

          <div className="text-left p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] text-emerald-950 flex items-start gap-2 leading-relaxed">
            <Clock className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              <strong>Regla del turno:</strong> llega 10 min antes. La salida de
              cancha es 5 min antes de la hora en punto para no atrasar al
              siguiente grupo.
            </span>
          </div>

          {isHoldExpired && (
            <div className="text-left p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3 text-xs text-rose-900">
              <p className="font-bold">
                Tiempo vencido (00:00) — este bloqueo fue liberado
              </p>
              <p className="text-rose-800/90 leading-relaxed">
                El tiempo para subir tu captura terminó y el horario volvió a
                quedar libre. Vuelve a elegir tu cancha y hora para generar un
                nuevo ticket.
              </p>
              <Link
                href={`/${complex.slug}`}
                className="block w-full py-2.5 rounded-xl text-center font-black btn-toke-dark"
              >
                Elegir nuevo horario
              </Link>
            </div>
          )}

          {ticket.status === "HOLD" && !isHoldExpired && (
            <div className="text-left p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-900 inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  Sube tu captura Yape/Plin
                </span>
                {secondsLeft !== null && (
                  <span className="font-mono font-extrabold text-amber-800 tabular-nums">
                    {String(mins).padStart(2, "0")}:
                    {String(secs).padStart(2, "0")}
                  </span>
                )}
              </div>

              {activePayNumber && (
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-amber-200 text-xs">
                  <div>
                    <p className="text-[10px] font-mono text-slate-500">
                      {activePayLabel}
                    </p>
                    <p className="font-mono font-extrabold text-[#071a12] text-sm">
                      {activePayNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyNumber(activePayNumber)}
                    className="px-3 py-2 rounded-lg bg-[#071a12] text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#a3e635]" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
              )}

              {yapeQrImgUrl && (
                <div className="flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={yapeQrImgUrl}
                    alt={`QR de pago de ${complex.name}`}
                    className="w-40 h-40 object-contain rounded-xl bg-white border border-amber-200 p-1.5"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {(["YAPE", "PLIN"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMethod(m)}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      payMethod === m
                        ? "bg-[#071a12] border-[#071a12] text-[#a3e635]"
                        : "bg-white border-slate-200 text-slate-700"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="N.° de operación (opcional)"
                value={opCode}
                onChange={(e) => setOpCode(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-base sm:text-xs text-slate-900"
              />

              <label
                className={`w-full py-3 rounded-xl text-xs font-black btn-toke-primary flex items-center justify-center gap-2 ${
                  uploading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                <Upload className="w-4 h-4" />
                {uploading
                  ? "Subiendo captura..."
                  : `Subir captura (${formatSoles(ticket.deposit_required)})`}
                <input
                  type="file"
                  disabled={uploading}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) handleUploadVoucher(f);
                  }}
                />
              </label>

              {uploadError && (
                <p role="alert" className="text-xs text-rose-700">
                  {uploadError}
                </p>
              )}
            </div>
          )}

          {(uploadedOk || ticket.status === "PENDING_REVIEW") && (
            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-start gap-2 text-left">
              <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <span>
                ¡Captura recibida! Tu horario está asegurado mientras el
                encargado valida tu pago.
              </span>
            </div>
          )}

          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 rounded-xl text-xs font-bold btn-toke-secondary inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              Avisar al complejo por WhatsApp
            </a>
          )}
        </div>
      </main>
    </div>
  );
}
