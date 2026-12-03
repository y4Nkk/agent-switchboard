import type { CSSProperties } from "react";
import type { GatewayMetricsStatus, GatewaySample, UpstreamProtocol } from "../api/client";
import { useI18n } from "../i18n";
import { protocolLabel } from "../lib/protocol";
import { duration, number, percent } from "../lib/request-format";
import { formatUsageValue } from "../lib/usage-format";
import { CompositionRing } from "./charts/CompositionRing";
import { LatencyHistogram } from "./charts/LatencyHistogram";

const LATENCY_LIMITS = [250, 500, 1000, 2000, null];
const PROTOCOL_TONES: Record<UpstreamProtocol, string> = {
  responses: "var(--asb-action)",
  chatCompletions: "var(--asb-claude)",
  anthropicMessages: "var(--asb-safe)",
  geminiGenerateContent: "var(--asb-warning)",
};

interface CompositionEntry {
  id: string;
  label: string;
  value: number;
  color: string;
}

export function GatewayCharts({ metrics }: { metrics: GatewayMetricsStatus }) {
  const { t } = useI18n();
  return <div className="asb-gateway-chart-grid">
    <RequestLatency samples={metrics.samples} />
    <RequestComposition title={t("gateway.requestOutcomes")} totalLabel={t("gateway.totalRequests")}
      empty={t("gateway.noRecords")} parts={[
        { id: "success", label: t("gateway.succeededRequests"), value: metrics.totalRequests - metrics.failedRequests, color: "var(--asb-safe)" },
        { id: "failure", label: t("gateway.failedRequests"), value: metrics.failedRequests, color: "var(--asb-danger)" },
      ]} />
    <ProtocolDistribution samples={metrics.samples} />
  </div>;
}

function RequestLatency({ samples }: { samples: GatewaySample[] }) {
  const { t, language } = useI18n();
  const durations = samples.filter(({ status }) => status !== null)
    .map(({ durationMs }) => durationMs).sort((a, b) => a - b);
  const bins = LATENCY_LIMITS.map((upperMs) => ({ upperMs, count: 0 }));
  for (const ms of durations) {
    const index = bins.findIndex(({ upperMs }) => upperMs === null || ms < upperMs);
    bins[index].count += 1;
  }
  const percentile = (fraction: number) => durations[Math.ceil(durations.length * fraction) - 1];
  return <LatencyHistogram title={t("gateway.latencyTitle")} empty={t("gateway.latencyNoCompleted")}
    series={[{ id: "gateway", color: "var(--asb-action)", bins }]}
    reading={durations.length > 0 && <div className="asb-gateway-latency-reading">
      <small>{t("gateway.latencyMedian")}</small>
      <strong title={`P95 ${duration(percentile(0.95), language)} · ${t("gateway.chartSampleCount", {
        count: number(durations.length, language),
      })}`}>{duration(percentile(0.5), language)}</strong>
    </div>} />;
}

function ProtocolDistribution({ samples }: { samples: GatewaySample[] }) {
  const { t } = useI18n();
  const counts = new Map<UpstreamProtocol, number>();
  for (const { upstreamProtocol } of samples) {
    if (upstreamProtocol !== null) counts.set(upstreamProtocol, (counts.get(upstreamProtocol) ?? 0) + 1);
  }
  const parts = [...counts].sort((a, b) => b[1] - a[1]).map(([protocol, value]) => ({
    id: protocol, label: protocolLabel(t, protocol), value, color: PROTOCOL_TONES[protocol],
  }));
  return <RequestComposition title={t("gateway.protocolTitle")} totalLabel={t("gateway.chartSamples")}
    empty={t("gateway.protocolEmpty")} parts={parts} />;
}

function RequestComposition({ title, totalLabel, empty, parts }: {
  title: string;
  totalLabel: string;
  empty: string;
  parts: CompositionEntry[];
}) {
  const { language } = useI18n();
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const totalText = number(total, language);
  return <figure className="asb-request-chart-card" aria-label={title}>
    <figcaption className="asb-group-title">{title}</figcaption>
    {total === 0 ? <p className="asb-request-chart-empty">{empty}</p> :
      <div className="asb-request-composition asb-gateway-composition">
        <div className="asb-request-composition-ring">
          <CompositionRing parts={parts} />
          <span title={`${totalLabel} · ${totalText}`}>
            <strong>{total < 10000 ? totalText : formatUsageValue(total, null, "compact")}</strong>
            <small>{totalLabel}</small>
          </span>
        </div>
        <ul className="asb-request-composition-legend">
          {parts.map(({ id, label, color, value }) => <li key={id} style={{ "--asb-request-category": color } as CSSProperties}>
            <small>{label}</small><strong>{number(value, language)} · {percent(value / total * 100, language)}</strong>
          </li>)}
        </ul>
      </div>}
  </figure>;
}
