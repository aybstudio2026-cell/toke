"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

interface Props {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  busy?: boolean;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export default function TokeModal({
  open,
  title,
  subtitle,
  onClose,
  busy = false,
  maxWidthClass = "max-w-lg",
  children,
}: Props) {
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  const mouseDownOnBackdrop = useRef(false);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyRef.current) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      prevFocusRef.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onMouseDown={(e) => {
        mouseDownOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (
          mouseDownOnBackdrop.current &&
          e.target === e.currentTarget &&
          !busy
        ) {
          onClose();
        }
        mouseDownOnBackdrop.current = false;
      }}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-t-3xl sm:rounded-3xl bg-white border border-[#dce5df] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col`}
      >
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-[#f8faf8]">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base font-extrabold text-[#071a12] truncate"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="shrink-0 w-11 h-11 -mr-1.5 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-600 hover:text-slate-900 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
