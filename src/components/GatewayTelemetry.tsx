import { ArrowRightLeft, Clock3, GitCommitHorizontal } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type { GatewayMetricsStatus, GatewaySample } from "../api/client";
import { useI18n, type TFunction } from "../i18n";
import { clientFullName } from "../lib/client-name";
import { isProtocolTranslation, protocolLabel } from "../lib/protocol";
import { duration } from "../lib/request-format";
import type { ClientFilterValue } from "./ClientFilter";
import { FactList, type FactListRow } from "./FactList";
import { GatewayCharts } from "./GatewayCharts";
import { Pagination } from "./Pagination";
import { RequestRecord } from "./RequestRecord";
import { Time } from "./Time";
import { ModuleHeader } from "./WorkspaceHeader";

const PAGE_SIZE = 20;

interface TelemetryProps {
  metrics: GatewayMetricsStatus | undefined;
  unavailable: boolean;
  profileNames: Map<string, string>;
  focus: ClientFilterValue;
}

interface SequencedSample {
  sequence: number;
  sample: GatewaySample;
}

export function GatewayTelemetry({ metrics, unavailable, profileNames, focus }: TelemetryProps) {
  const { t } = useI18n();
  const titleId = useId();
  return <section className="asb-usage-surface asb-gateway-monitoring" aria-labelledby={titleId}>
    <ModuleHeader id={titleId} title={t("gateway.monitorTitle")} />
    {metrics ? <>
      <GatewayCharts metrics={metrics} />
      <GatewayRecentRequests key={`${metrics.startedAtMs}:${focus}`}
        metrics={metrics} profileNames={profileNames} focus={focus} />
    </> : <p className="asb-field-help" role="status">
      {t(unavailable ? "gateway.monitorUnavailable" : "gateway.monitorLoading")}
    </p>}
  </section>;
}

function GatewayRecentRequests({ metrics, profileNames, focus }: {
  metrics: GatewayMetricsStatus;
  profileNames: Map<string, string>;
  focus: ClientFilterValue;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const [history, setHistory] = useState<{ page: number; rows: SequencedSample[] } | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);
  const latest = useMemo(() => {
    // Each completed request increments the counter and appends one sample under the same lock.
    const first = metrics.totalRequests - metrics.samples.length + 1;
    return metrics.samples.map((sample, index) => ({ sequence: first + index, sample }))
      .filter(({ sample }) => focus === "all" || sample.app === focus).reverse();
  }, [metrics.samples, metrics.totalRequests, focus]);
  const rows = history?.rows ?? latest;
  const page = history?.page ?? 1;
  const start = (page - 1) * PAGE_SIZE;
  const title = focus === "all" ? t("gateway.recentTitle") : t("gateway.clientRequests", { app: clientFullName(focus) });
  function changePage(next: number) {
    setExpanded(null);
    setHistory(next === 1 ? null : { page: next, rows });
  }
  return <section className="asb-gateway-requests" aria-labelledby={titleId}>
    <header className="asb-gateway-requests-heading">
      <h4 className="asb-group-title" id={titleId}>{title}</h4>
      <Pagination total={rows.length} page={page} pageSize={PAGE_SIZE} onPageChange={changePage} label={title} />
    </header>
    {rows.length > 0 ? <ol className="asb-request-record-list" aria-labelledby={titleId}>
      {rows.slice(start, start + PAGE_SIZE).map(({ sequence, sample }) => <GatewayRequest key={sequence}
        sample={sample} profileNames={profileNames} open={expanded === sequence}
        onToggle={() => setExpanded(expanded === sequence ? null : sequence)} />)}
    </ol> : <p className="asb-request-chart-empty" role="status">{t("gateway.noRecords")}</p>}
  </section>;
}

function GatewayRequest({ sample, profileNames, open, onToggle }: {
  sample: GatewaySample;
  profileNames: Map<string, string>;
  open: boolean;
  onToggle: () => void;
}) {
  const { t, language } = useI18n();
  const date = new Date(sample.atMs);
  const iso = date.toISOString();
  const clock = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const title = sample.profileId === null ? t("gateway.noRouteMatch")
    : profileNames.get(sample.profileId) ?? t("gateway.deletedProvider");
  const app = clientFullName(sample.app);
  const subtitle = sample.upstreamProtocol === null ? app : `${app} · ${protocolLabel(t, sample.upstreamProtocol)}`;
  const { status } = sample;
  const failed = status === null || status === 206 || status >= 400;
  return <RequestRecord title={title} subtitle={subtitle} open={open} onToggle={onToggle}
    timing={<span><small>{t("gateway.colDuration")}</small> <strong>{duration(sample.durationMs, language)}</strong></span>}
    result={<>
      <span className={`asb-request-outcome is-${failed ? "failed" : "succeeded"}`}>{requestResult(status, t)}</span>
      <small><time dateTime={iso}>{clock}</time></small>
    </>}>
    <GatewayRequestDetails sample={sample} iso={iso} />
  </RequestRecord>;
}

function requestResult(status: number | null, t: TFunction) {
  if (status === null) return t("gateway.interrupted");
  if (status === 206) return t("gateway.partialOutput");
  if (status === 499) return t("gateway.requestClientDisconnected");
  return t(status >= 400 ? "gateway.requestFailed" : "gateway.requestSucceeded", { status });
}

function GatewayRequestDetails({ sample, iso }: { sample: GatewaySample; iso: string }) {
  const { t } = useI18n();
  const { clientProtocol, upstreamProtocol, routeRevision } = sample;
  const from = protocolLabel(t, clientProtocol);
  const translated = upstreamProtocol !== null && isProtocolTranslation(clientProtocol, upstreamProtocol);
  const format = translated && upstreamProtocol !== null ? `${from} → ${protocolLabel(t, upstreamProtocol)}` : from;
  const rows: FactListRow[] = [
    { label: t("gateway.colTime"), icon: Clock3, value: <Time iso={iso} precision="second" /> },
    { label: t("gateway.colPath"), icon: ArrowRightLeft, value: <span className="asb-gateway-request-format">
      <span>{format}</span>
      {upstreamProtocol !== null && <small>{t(translated ? "gateway.modeTranslation" : "gateway.modeRelay")}</small>}
    </span> },
  ];
  if (routeRevision !== null) rows.push({
    label: t("gateway.colRouteRevision"), value: routeRevision, icon: GitCommitHorizontal, format: "code",
  });
  return <FactList rows={rows} />;
}
