interface Props {
  className?: string;
  animated?: boolean;
}

/** Logo 5 oficial de Toke — T cinética de doble cinta (lima eléctrico + esmeralda) */
export default function TokeLogoMark({
  className = "w-8 h-8",
  animated = false,
}: Props) {
  return (
    <svg
      viewBox="0 0 188 170"
      className={`${className} overflow-visible`}
      aria-hidden="true"
    >
      {/* Cinta izquierda/superior lima eléctrico (#a3e635) */}
      <g className={animated ? "toke-anim-top" : undefined}>
        <path
          d="M 46 24 H 132 L 141 41 H 106 L 67 130 L 53 116 L 88 41 H 59 L 54 50 H 78 L 70 66 H 26 Z"
          fill="#a3e635"
        />
      </g>

      {/* Cinta derecha/inferior esmeralda (#00b86b) */}
      <g className={animated ? "toke-anim-stem" : undefined}>
        <path
          d="M 132 24 H 150 L 164 48 L 153 66 H 127 L 91 152 L 77 139 L 116 49 H 145 L 141 41 Z"
          fill="#00b86b"
        />
      </g>
    </svg>
  );
}
