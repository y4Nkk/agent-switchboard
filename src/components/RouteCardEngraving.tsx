import { useId } from "react";
import type { AppKind } from "../api/client";
import { ClientLogoPath } from "./ClientLogo";

export function RouteCardEngraving({ app }: { app: AppKind }) {
  const id = useId();
  const fade = `${id}-fade`;
  const mask = `${id}-mask`;
  const relief = `${id}-relief`;
  const placement = app === "codex" ? "translate(127 70) scale(1.15)" : "translate(125 70) scale(1.13)";
  return <svg className="asb-route-card-engraving" viewBox="0 0 208 153" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={fade} gradientUnits="userSpaceOnUse" x1="0" y1="84" x2="0" y2="153">
        <stop stopColor="#fff" />
        <stop offset=".86" stopColor="#fff" stopOpacity=".12" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="208" height="153">
        <rect width="208" height="153" fill={`url(#${fade})`} />
      </mask>
      {/* Offsets isolate the two inner edges of the recess. */}
      <filter id={relief} x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
        <feOffset in="SourceAlpha" dx="1.15" dy="1.45" result="shadow-offset" />
        <feComposite in="SourceAlpha" in2="shadow-offset" operator="out" result="shadow-edge" />
        <feFlood floodColor="var(--asb-route-engraving-shadow)"
          floodOpacity="var(--asb-route-engraving-shadow-opacity)" result="shadow-color" />
        <feComposite in="shadow-color" in2="shadow-edge" operator="in" result="shadow" />
        <feOffset in="SourceAlpha" dx="-.85" dy="-1.1" result="light-offset" />
        <feComposite in="SourceAlpha" in2="light-offset" operator="out" result="light-edge" />
        <feFlood floodColor="#fff" floodOpacity="var(--asb-route-engraving-light-opacity)" result="light-color" />
        <feComposite in="light-color" in2="light-edge" operator="in" result="light" />
        <feFlood floodColor="var(--asb-route-engraving-recess)"
          floodOpacity="var(--asb-route-engraving-recess-opacity)" result="recess-color" />
        <feComposite in="recess-color" in2="SourceAlpha" operator="in" result="recess" />
        <feMerge><feMergeNode in="recess" /><feMergeNode in="shadow" /><feMergeNode in="light" /></feMerge>
      </filter>
    </defs>
    <g mask={`url(#${mask})`} filter={`url(#${relief})`}>
      <g transform={placement}><ClientLogoPath app={app} /></g>
    </g>
  </svg>;
}
