import { Activity, Clock3, Hash, MessagesSquare, Tag, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { RequestUsageReport, RequestUsageRow } from "../../api/client";
import { useI18n } from "../../i18n";
import { clientName } from "../../lib/client-name";
import { cost, duration, nativeOperationLabel, number, speed, tokens } from "../../lib/request-format";
import { FactList, type FactListRow } from "../FactList";
import { Pagination } from "../Pagination";
import { RequestRecord } from "../RequestRecord";
import { Time } from "../Time";

export function RequestUsageRows({ report, onPage }: { report: RequestUsageReport; onPage: (page: number) => void }) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState<string | null>(null);
  return <>
    <ol className="asb-request-record-list" aria-label={t("usagePerformance.view.requests")}>
      {report.rows.map((row) => <RequestReadout key={row.id} row={row} open={expanded === row.id}
        onToggle={() => setExpanded(expanded === row.id ? null : row.id)} />)}
    </ol>
    <Pagination total={report.totalRecords} page={report.page} pageSize={report.pageSize}
      onPageChange={(page) => { setExpanded(null); onPage(page); }} label={t("usagePerformance.recordPages")} />
  </>;
}

function RequestReadout({ row, open, onToggle }: {
  row: RequestUsageRow; open: boolean; onToggle: () => void;
}) {
  const { t, language } = useI18n();
  const subtitle = `${clientName(row.app)} · ${nativeOperationLabel(row.eventName, t)} · ${t(`usagePerformance.scope.${row.scope}`)}`;
  return <RequestRecord title={row.model ?? t("usage.model.unrecorded")} subtitle={subtitle} open={open} onToggle={onToggle}
    timing={<>
      {row.durationMs !== null && <span><small>{t("usagePerformance.durationColumn")}</small> <strong>{duration(row.durationMs, language)}</strong></span>}
      {row.firstTokenMs !== null && <span><small>{t("usagePerformance.firstColumn")}</small> <strong>{duration(row.firstTokenMs, language)}</strong></span>}
      {row.firstContentMs !== null && <span><small>{t("usagePerformance.firstContentColumn")}</small> <strong>{duration(row.firstContentMs, language)}</strong></span>}
      {row.durationMs === null && row.firstTokenMs === null && row.firstContentMs === null && <small>{t("usagePerformance.noTiming")}</small>}
    </>}
    result={<>
      <span className={`asb-request-outcome is-${row.outcome}`}>
        {t(row.eventKind === "response.incomplete" ? "usagePerformance.incomplete" : `usagePerformance.outcome.${row.outcome}`)}
        {row.status !== null && ` · ${row.status}`}
      </span>
      {row.outputTokensPerSecond !== null && <small>{speed(row.outputTokensPerSecond, language)}</small>}
      {(row.inputTokens !== null || row.outputTokens !== null) && <small>
        {t("usagePerformance.inputOutput")} · {tokens(row.inputTokens)} / {tokens(row.outputTokens)}
      </small>}
    </>}>
    <RequestDetails row={row} />
  </RequestRecord>;
}

function RequestDetails({ row }: { row: RequestUsageRow }) {
  const { t, language } = useI18n();
  const tokenValues = [
    ["usagePerformance.token.cacheRead", row.cacheReadTokens],
    ["usagePerformance.token.cacheCreation", row.cacheCreationTokens],
    ["usagePerformance.token.reasoning", row.reasoningTokens],
  ] as const;
  const facts: FactListRow[] = [
    { label: t("usagePerformance.recordedTime"), icon: Clock3, value: <Time iso={new Date(row.atMs).toISOString()} precision="second" /> },
    { label: t("usagePerformance.eventName"), icon: Activity, value: row.eventName },
    { label: t("usagePerformance.eventKind"), icon: Tag, value: row.eventKind },
    { label: t("usagePerformance.timeSource"), icon: Clock3, value: t(`usagePerformance.timeSource.${row.timeSource}`) },
    { label: t("usagePerformance.sessionId"), icon: Hash, format: "code", value: row.sessionId },
    { label: t("usagePerformance.requestId"), icon: Hash, format: "code", value: row.requestId },
    { label: t("usagePerformance.errorType"), icon: TriangleAlert, tone: "warning", value: row.errorType },
    ...tokenValues.filter(([, value]) => value !== null).map<FactListRow>(([key, value]) => ({
      label: t(key), icon: MessagesSquare, format: "number", value: tokens(value),
    })),
    { label: t("usagePerformance.cost"), icon: Tag, format: "number",
      value: row.estimatedCostUsd === null ? null : cost(row.estimatedCostUsd, language) },
    { label: t("usagePerformance.attempts"), icon: Activity, format: "number",
      value: row.attemptCount === null ? null : number(row.attemptCount, language) },
  ];
  return <FactList rows={facts.filter((fact) => fact.value !== null)} />;
}
