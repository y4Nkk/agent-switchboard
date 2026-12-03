import { useId } from "react";
import type { Slice } from "./resource-composition";

export function ResourceUsageRing({ slices, total }: { slices: Slice[]; total: number | null }) {
  const hatch = useId();
  let offset = 0;
  const arcs = slices.flatMap((slice) => {
    if (!total || !slice.value) return [];
    const length = 100 * slice.value / total;
    const start = offset;
    offset += length;
    return [{ slice, start, length }];
  });
  const circle = { cx: 50, cy: 50, r: 42, pathLength: 100 };
  return <svg className="asb-resource-ring" viewBox="0 0 100 100" fill="none" aria-hidden="true" focusable="false">
    <defs><pattern id={hatch} patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">
      <rect width="1.5" height="5" className="asb-resource-hatch" />
    </pattern></defs>
    {!arcs.length && <circle {...circle} className="asb-resource-ring-track" strokeDasharray="2 3" />}
    <g transform="rotate(-90 50 50)">
      {arcs.map(({ slice, start, length }) => <g key={slice.key} data-resource-group={slice.key}
        strokeDasharray={`${length} 100`} strokeDashoffset={-start}>
        <circle {...circle} className="asb-resource-ring-value" />
        {slice.metric?.state === "partial" && <circle {...circle} stroke={`url(#${hatch})`} />}
      </g>)}
    </g>
  </svg>;
}
