import type { CSSProperties, ReactNode } from "react";
import { useI18n } from "../../i18n";
import { duration, number } from "../../lib/request-format";

interface LatencyBin {
  upperMs: number | null;
  count: number;
}

interface LatencySeries {
  id: string;
  label?: string;
  color: string;
  bins: readonly LatencyBin[];
}

export function LatencyHistogram({ title, series, empty, reading }: {
  title: string;
  series: readonly LatencySeries[];
  empty: string;
  reading?: ReactNode;
}) {
  const { language } = useI18n();
  const observed = series.filter(({ bins }) => bins.some(({ count }) => count > 0));
  const legend = observed.filter(({ label }) => label !== undefined);
  const bins = observed[0]?.bins ?? [];
  const totals = bins.map((_, index) => observed.reduce((sum, item) => sum + item.bins[index].count, 0));
  const maximum = Math.max(1, ...totals);
  return <figure className="asb-request-chart-card" aria-label={title}>
    <figcaption className="asb-group-title">{title}</figcaption>
    {reading}
    {legend.length > 0 && <ul className="asb-request-chart-legend">
      {legend.map(({ id, label, color, bins }) => <li key={id} style={{ "--asb-request-series-color": color } as CSSProperties}>
        {label} · {number(bins.reduce((sum, bin) => sum + bin.count, 0), language)}
      </li>)}
    </ul>}
    {observed.length > 0 ? <ol className="asb-request-histogram">
      {bins.map((bin, index) => {
        const label = binLabel(bins, index, language);
        const total = totals[index];
        const detail = observed.map((item) => [
          item.label, number(item.bins[index].count, language),
        ].filter(Boolean).join(" ")).join(" · ");
        return <li key={bin.upperMs ?? "last"} title={`${label} · ${detail}`} aria-label={`${label} · ${detail}`}>
          <strong aria-hidden="true">{total > 0 ? number(total, language) : ""}</strong>
          <span className="asb-request-histogram-column" aria-hidden="true">
            {total > 0 && <span className="asb-request-histogram-fill" style={{ height: `${total / maximum * 100}%` }}>
              {observed.map(({ id, color, bins }) => <span key={id}
                style={{ flexGrow: bins[index].count, backgroundColor: color }} />)}
            </span>}
          </span>
          <small aria-hidden="true">{label}</small>
        </li>;
      })}
    </ol> : <p className="asb-request-chart-empty">{empty}</p>}
  </figure>;
}

function binLabel(bins: readonly LatencyBin[], index: number, language: string) {
  const previous = bins[index - 1]?.upperMs ?? 0;
  const upper = bins[index].upperMs;
  if (upper === null) return `≥${duration(previous, language)}`;
  if (index === 0) return `<${duration(upper, language)}`;
  if (upper < 1000) return `${number(previous, language)}–${duration(upper, language)}`;
  return previous >= 1000 ? `${number(previous / 1000, language)}–${duration(upper, language)}`
    : `${duration(previous, language)}–${duration(upper, language)}`;
}
