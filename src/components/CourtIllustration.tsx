import type { SportType, SurfaceType } from "@/types/database";

interface Props {
  sportType: SportType;
  surfaceType?: SurfaceType;
  lengthM?: number | null;
  widthM?: number | null;
  className?: string;
}

export default function CourtIllustration({
  sportType,
  surfaceType,
  lengthM,
  widthM,
  className = "w-36 h-56",
}: Props) {
  const dimensionText =
    lengthM && widthM ? `${Number(lengthM)}m × ${Number(widthM)}m` : null;

  const renderDimensionPill = () =>
    dimensionText ? (
      <g>
        <rect
          x="44"
          y="128"
          width="92"
          height="24"
          rx="12"
          fill="rgba(6, 8, 13, 0.78)"
        />
        <text
          x="90"
          y="144"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="11"
          fontWeight="700"
          fontFamily="system-ui, sans-serif"
        >
          {dimensionText}
        </text>
      </g>
    ) : null;

  // Fútbol vertical (5, 7, 8, 11)
  if (
    sportType === "futbol_5" ||
    sportType === "futbol_7" ||
    sportType === "futbol_8" ||
    sportType === "futbol_11"
  ) {
    return (
      <svg
        viewBox="0 0 180 280"
        className={className}
        role="img"
        aria-label="Cancha de fútbol vertical"
      >
        <defs>
          <pattern
            id={`grass-v-${sportType}`}
            width="180"
            height="36"
            patternUnits="userSpaceOnUse"
          >
            <rect width="180" height="18" fill="#16a34a" />
            <rect y="18" width="180" height="18" fill="#15803d" />
          </pattern>
        </defs>
        <rect
          x="0"
          y="0"
          width="180"
          height="280"
          rx="18"
          fill={`url(#grass-v-${sportType})`}
        />
        <rect
          x="14"
          y="16"
          width="152"
          height="248"
          rx="4"
          fill="none"
          stroke="rgba(255,255,255,0.92)"
          strokeWidth="2.5"
        />
        <line
          x1="14"
          y1="140"
          x2="166"
          y2="140"
          stroke="rgba(255,255,255,0.92)"
          strokeWidth="2.5"
        />
        <circle
          cx="90"
          cy="140"
          r="24"
          fill="none"
          stroke="rgba(255,255,255,0.92)"
          strokeWidth="2.5"
        />
        <circle cx="90" cy="140" r="3.5" fill="#ffffff" />
        <rect
          x="46"
          y="16"
          width="88"
          height="42"
          fill="none"
          stroke="rgba(255,255,255,0.92)"
          strokeWidth="2.5"
        />
        <rect
          x="66"
          y="16"
          width="48"
          height="16"
          fill="none"
          stroke="rgba(255,255,255,0.92)"
          strokeWidth="2"
        />
        <rect
          x="72"
          y="8"
          width="36"
          height="8"
          rx="2"
          fill="rgba(255,255,255,0.2)"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <rect
          x="46"
          y="222"
          width="88"
          height="42"
          fill="none"
          stroke="rgba(255,255,255,0.92)"
          strokeWidth="2.5"
        />
        <rect
          x="66"
          y="248"
          width="48"
          height="16"
          fill="none"
          stroke="rgba(255,255,255,0.92)"
          strokeWidth="2"
        />
        <rect
          x="72"
          y="264"
          width="36"
          height="8"
          rx="2"
          fill="rgba(255,255,255,0.2)"
          stroke="#ffffff"
          strokeWidth="2"
        />
        {renderDimensionPill()}
      </svg>
    );
  }

  // Vóley vertical
  if (sportType === "voley") {
    return (
      <svg
        viewBox="0 0 180 280"
        className={className}
        role="img"
        aria-label="Cancha de vóley vertical"
      >
        <rect x="0" y="0" width="180" height="280" rx="18" fill="#0284c7" />
        <rect
          x="22"
          y="24"
          width="136"
          height="232"
          rx="4"
          fill="#f97316"
          stroke="#ffffff"
          strokeWidth="3"
        />
        <line
          x1="22"
          y1="96"
          x2="158"
          y2="96"
          stroke="rgba(255,255,255,0.9)"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
        <line
          x1="22"
          y1="184"
          x2="158"
          y2="184"
          stroke="rgba(255,255,255,0.9)"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
        <line
          x1="12"
          y1="140"
          x2="168"
          y2="140"
          stroke="#ffffff"
          strokeWidth="4"
        />
        <line
          x1="12"
          y1="140"
          x2="168"
          y2="140"
          stroke="#0f172a"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
        <circle
          cx="12"
          cy="140"
          r="4.5"
          fill="#facc15"
          stroke="#0f172a"
          strokeWidth="1.5"
        />
        <circle
          cx="168"
          cy="140"
          r="4.5"
          fill="#facc15"
          stroke="#0f172a"
          strokeWidth="1.5"
        />
        {renderDimensionPill()}
      </svg>
    );
  }

  // Básquet vertical
  if (sportType === "basket") {
    const isParquet = surfaceType === "parquet";
    const bgColor = isParquet ? "#d97706" : "#334155";
    const keyColor = isParquet ? "#b45309" : "#e11d48";
    return (
      <svg
        viewBox="0 0 180 280"
        className={className}
        role="img"
        aria-label="Cancha de básquet vertical"
      >
        <rect x="0" y="0" width="180" height="280" rx="18" fill={bgColor} />
        <rect
          x="14"
          y="16"
          width="152"
          height="248"
          rx="4"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
        <line
          x1="14"
          y1="140"
          x2="166"
          y2="140"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
        <circle
          cx="90"
          cy="140"
          r="22"
          fill={keyColor}
          fillOpacity="0.45"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
        <rect
          x="60"
          y="16"
          width="60"
          height="52"
          fill={keyColor}
          fillOpacity="0.85"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <circle
          cx="90"
          cy="68"
          r="18"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <path
          d="M 28 16 Q 90 110 152 16"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
        <rect
          x="60"
          y="212"
          width="60"
          height="52"
          fill={keyColor}
          fillOpacity="0.85"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <circle
          cx="90"
          cy="212"
          r="18"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <path
          d="M 28 264 Q 90 170 152 264"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
        {renderDimensionPill()}
      </svg>
    );
  }

  // Pádel o Tenis vertical
  if (sportType === "padel" || sportType === "tenis") {
    const isClay = surfaceType === "arcilla";
    const courtBg = isClay
      ? "#c2410c"
      : sportType === "padel"
      ? "#1d4ed8"
      : "#0f766e";
    return (
      <svg
        viewBox="0 0 180 280"
        className={className}
        role="img"
        aria-label={
          sportType === "padel"
            ? "Cancha de pádel vertical"
            : "Cancha de tenis vertical"
        }
      >
        <rect x="0" y="0" width="180" height="280" rx="18" fill={courtBg} />
        <rect
          x="18"
          y="20"
          width="144"
          height="240"
          rx="4"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3"
        />
        <line
          x1="18"
          y1="82"
          x2="162"
          y2="82"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <line
          x1="18"
          y1="198"
          x2="162"
          y2="198"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <line
          x1="90"
          y1="82"
          x2="90"
          y2="198"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <line
          x1="10"
          y1="140"
          x2="170"
          y2="140"
          stroke="#ffffff"
          strokeWidth="3.5"
          strokeDasharray="5 3"
        />
        {renderDimensionPill()}
      </svg>
    );
  }

  // Multiusos vertical
  return (
    <svg
      viewBox="0 0 180 280"
      className={className}
      role="img"
      aria-label="Cancha multiusos vertical"
    >
      <rect x="0" y="0" width="180" height="280" rx="18" fill="#0f766e" />
      <rect
        x="16"
        y="18"
        width="148"
        height="244"
        rx="6"
        fill="#115e59"
        stroke="#ffffff"
        strokeWidth="2.5"
      />
      <line
        x1="16"
        y1="140"
        x2="164"
        y2="140"
        stroke="#ffffff"
        strokeWidth="2.5"
      />
      <circle
        cx="90"
        cy="140"
        r="24"
        fill="none"
        stroke="#facc15"
        strokeWidth="2.5"
      />
      <rect
        x="52"
        y="18"
        width="76"
        height="40"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2"
      />
      <rect
        x="52"
        y="222"
        width="76"
        height="40"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2"
      />
      {renderDimensionPill()}
    </svg>
  );
}
