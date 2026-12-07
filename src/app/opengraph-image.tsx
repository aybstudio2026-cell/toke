import { ImageResponse } from "next/og";

export const alt = "Toke — Reserva tu cancha al toque";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "radial-gradient(circle at 25% 25%, #0a2a1a 0%, #06080d 60%, #051610 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "14px",
                background: "linear-gradient(135deg, #a3e635, #00b86b)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 900,
                fontSize: "30px",
                color: "#06080d",
              }}
            >
              T
            </div>
            <span
              style={{
                fontSize: "34px",
                fontWeight: 900,
                letterSpacing: "0.18em",
              }}
            >
              TOKE
            </span>
          </div>
          <div
            style={{
              fontSize: "18px",
              padding: "10px 20px",
              borderRadius: "999px",
              border: "1px solid rgba(163, 230, 53, 0.45)",
              background: "rgba(16, 185, 129, 0.16)",
              color: "#bef264",
              fontWeight: 700,
            }}
          >
            RESERVA AL TOQUE · PERÚ
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 900,
              lineHeight: 1.06,
              letterSpacing: "-0.02em",
            }}
          >
            Reserva tu cancha en 3 toques sin esperar WhatsApp.
          </div>
          <div style={{ fontSize: "26px", color: "#cbd5e1", lineHeight: 1.4 }}>
            Horarios libres en vivo, pago fácil por Yape o Plin y ticket QR al
            instante.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(148, 163, 184, 0.2)",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#94a3b8",
          }}
        >
          <span>100% Móvil · Yape / Plin · Ticket QR</span>
          <span style={{ color: "#a3e635", fontWeight: 800 }}>
            by A&amp;B Studio
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
