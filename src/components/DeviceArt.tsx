import { useId } from "react";

export function devicePaint(id: string, layer: string) {
  return `url(#${id}-${layer})`;
}

export function ClientTerminalArt() {
  const id = useId();
  return (
    <svg className="asb-gateway-device is-client" viewBox="0 0 160 116"
      fill="none" aria-hidden="true" focusable="false">
      <DevicePaints id={id} />
      <ellipse cx="80" cy="103" rx="65" ry="12" fill={devicePaint(id, "shadow")} />
      <Terminal id={id} />
    </svg>
  );
}

/** Shared material definitions for the client device illustrations. */
export function DevicePaints({ id }: { id: string }) {
  return <defs>
    <radialGradient id={`${id}-shadow`}>
      <stop stopColor="#263a57" stopOpacity=".32" />
      <stop offset="1" stopColor="#263a57" stopOpacity="0" />
    </radialGradient>
    <linearGradient id={`${id}-alloy`} x2="95%" y2="100%">
      <stop stopColor="#f1f6fb" />
      <stop offset=".48" stopColor="#c3d1e0" />
      <stop offset="1" stopColor="#7e93ad" />
    </linearGradient>
    <linearGradient id={`${id}-edge`} x2="100%" y2="90%">
      <stop stopColor="#8da2bc" />
      <stop offset="1" stopColor="#536a88" />
    </linearGradient>
    <linearGradient id={`${id}-recess`} x2="72%" y2="100%">
      <stop stopColor="#344d69" />
      <stop offset="1" stopColor="#152439" />
    </linearGradient>
    <linearGradient id={`${id}-screen`} x2="26%" y2="100%">
      <stop stopColor="#192f48" />
      <stop offset=".68" stopColor="#213754" />
      <stop offset="1" className="asb-gateway-device-screen-tint" />
    </linearGradient>
  </defs>;
}

function Terminal({ id }: { id: string }) {
  return <g>
    <path d="M68 79h21v14l15 6v5H49v-5l19-6Z" fill={devicePaint(id, "edge")} />
    <path d="M68 93h21l15 6H49Z" fill={devicePaint(id, "alloy")} stroke="#8196b0" />
    <path d="M22 27 36 17Q39 15 44 15h83q10 0 10 11v48l-12 11Z" fill={devicePaint(id, "edge")} />
    <path d="M25 27 37 18q3-2 7-2h83q5 0 7 3l-13 10Z" fill={devicePaint(id, "alloy")} />
    <rect x="20" y="24" width="108" height="62" rx="9" fill={devicePaint(id, "alloy")} stroke="#889db5" />
    <rect x="24" y="28" width="100" height="54" rx="6" fill={devicePaint(id, "recess")} stroke="#546d88" />
    <rect x="29" y="33" width="90" height="44" rx="4" fill={devicePaint(id, "screen")} />
    <path d="M35 37h77" stroke="#e2effc" strokeOpacity=".18" strokeLinecap="round" />
    <path className="asb-gateway-device-accent" d="m40 44 8 6-8 6m14 0h16"
      strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M41 64h33m-33 5h49" stroke="#a0b7d3" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
  </g>;
}
