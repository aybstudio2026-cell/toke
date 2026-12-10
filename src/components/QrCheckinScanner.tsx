"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, RefreshCw } from "lucide-react";

interface Props {
  active: boolean;
  onScan: (decodedText: string) => void;
}

interface ScannerLike {
  stop: () => Promise<void>;
  clear: () => void;
  isScanning?: boolean;
}

function safeStopScanner(inst: ScannerLike | null) {
  if (!inst) return Promise.resolve();
  try {
    if (inst.isScanning === false) {
      try {
        inst.clear();
      } catch {
        // ignore
      }
      return Promise.resolve();
    }
    const maybePromise = inst.stop();
    return Promise.resolve(maybePromise)
      .catch(() => {})
      .finally(() => {
        try {
          inst.clear();
        } catch {
          // ignore
        }
      });
  } catch {
    try {
      inst.clear();
    } catch {
      // ignore
    }
    return Promise.resolve();
  }
}

export default function QrCheckinScanner({ active, onScan }: Props) {
  const rawId = useId();
  const containerId = `toke-qr-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const onScanRef = useRef(onScan);
  const [status, setStatus] = useState<"starting" | "scanning" | "error">(
    "starting"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    let scannedOnce = false;
    let scannerInstance: ScannerLike | null = null;

    async function startCamera() {
      setStatus("starting");
      setErrorMsg(null);

      if (typeof window === "undefined") return;
      if (!window.isSecureContext && window.location.hostname !== "localhost") {
        setStatus("error");
        setErrorMsg(
          "La cámara requiere conexión segura (HTTPS). Si estás probando por IP local, usa la pestaña Código manual."
        );
        return;
      }

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;

        const qr = new Html5Qrcode(containerId, { verbose: false });
        scannerInstance = qr;

        const config = {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1,
        };

        const handleSuccess = (decodedText: string) => {
          if (cancelled || scannedOnce) return;
          scannedOnce = true;
          const inst = scannerInstance;
          scannerInstance = null;

          if (typeof navigator !== "undefined" && "vibrate" in navigator) {
            try {
              navigator.vibrate(80);
            } catch {
              // ignore
            }
          }

          void safeStopScanner(inst).finally(() => {
            if (!cancelled) {
              onScanRef.current(decodedText);
            }
          });
        };

        try {
          await qr.start(
            { facingMode: "environment" },
            config,
            handleSuccess,
            () => {}
          );
        } catch (rearErr) {
          const rMsg =
            rearErr instanceof Error
              ? `${rearErr.name} ${rearErr.message}`
              : String(rearErr || "");
          if (/OverconstrainedError|NotFoundError/i.test(rMsg)) {
            await qr.start(
              { facingMode: "user" },
              config,
              handleSuccess,
              () => {}
            );
          } else {
            throw rearErr;
          }
        }

        if (cancelled) {
          const inst = scannerInstance;
          scannerInstance = null;
          void safeStopScanner(inst);
          return;
        }

        setStatus("scanning");
      } catch (err) {
        scannerInstance = null;
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? `${err.name} ${err.message}`
            : String(err || "");
        setStatus("error");
        if (/NotAllowedError|Permission/i.test(msg)) {
          setErrorMsg(
            "Permiso de cámara denegado. Permite el acceso en tu navegador o usa la pestaña Código manual."
          );
        } else if (/NotFoundError|Requested device not found/i.test(msg)) {
          setErrorMsg(
            "No detectamos cámara disponible en este equipo. Usa la pestaña Código manual."
          );
        } else {
          setErrorMsg(
            "No se pudo iniciar la cámara. Verifica los permisos o ingresa el código TK- manualmente."
          );
        }
      }
    }

    const t = setTimeout(() => {
      void startCamera();
    }, 80);

    return () => {
      cancelled = true;
      clearTimeout(t);
      const inst = scannerInstance;
      scannerInstance = null;
      void safeStopScanner(inst);
    };
  }, [active, containerId, retryKey]);

  return (
    <div className="space-y-2.5">
      <div className="relative rounded-2xl overflow-hidden bg-[#071a12] border-2 border-emerald-500/30 min-h-[260px] flex items-center justify-center">
        <div id={containerId} className="w-full" />

        {status === "starting" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#071a12]/90 text-emerald-100 text-xs px-4 text-center">
            <Camera className="w-7 h-7 text-[#a3e635] animate-pulse" />
            <p className="font-semibold">Activando cámara trasera...</p>
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#071a12] text-white text-xs px-5 text-center">
            <CameraOff className="w-7 h-7 text-amber-400" />
            <p className="text-emerald-100/90 leading-relaxed">{errorMsg}</p>
            <button
              type="button"
              onClick={() => setRetryKey((k) => k + 1)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0e2b1e] hover:bg-[#163d2b] border border-emerald-400/30 text-[#a3e635] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reintentar cámara
            </button>
          </div>
        )}
      </div>

      {status === "scanning" && (
        <p className="text-[11px] text-center text-slate-500">
          Apunta la cámara al <strong>código QR</strong> del ticket del jugador.
          Se detectará automáticamente.
        </p>
      )}
    </div>
  );
}
