import { memo } from "react";
import type { RequestUsageGroup, RequestUsageMetrics } from "../../api/client";
import { useI18n } from "../../i18n";
import { clientName } from "../../lib/client-name";
import { CompositionRing } from "../charts/CompositionRing";
import { cost, duration, nativeOperationLabel, number, percent, speed } from "../../lib/request-format";

type Group = Omit<RequestUsageGroup, "model"> & { model?: string | null };

export const RequestUsageReadouts = memo(function RequestUsageReadouts({ rows, byScope = false }: {
  rows: Group[]; byScope?: boolean;
}) {
  const sections = byScope ? (["generation", "transport"] as const).map((scope) => ({
    key: scope, rows: rows.filter((row) => row.scope === scope),
  })) : [{ key: "models", rows }];
  return <div className="asb-request-readout-stack">
    {sections.filter((section) => section.rows.length > 0).map((section) =>
      <div key={section.key} className="asb-request-readout-grid" data-size={section.rows.length}>
        {section.rows.map((row) => <OperationReadout key={JSON.stringify([row.app, row.scope, row.eventName, row.model])} row={row} />)}
      </div>)}
  </div>;
});

function OperationReadout({ row }: { row: Group }) {
  const { t, language } = useI18n();
  const { app, model, scope, eventName, metrics: m } = row;
  const operation = `${clientName(app)} · ${nativeOperationLabel(eventName, t)}`;
  const generation = scope === "generation";
  const coverage = (count: number) => t("usagePerformance.sampleCoverage", {
    count: number(count, language), total: number(m.records, language),
  });
  const missing = t(m.succeeded === 0 ? "usagePerformance.noSuccessfulRecords" : "usagePerformance.notRecorded");
  const speedMissing = app === "codex" && m.succeeded > 0 ? t("usagePerformance.missingGenerationDuration") : missing;
  const support = (value: number | string | null, count: number, tail?: string, reason = missing) =>
    value === null ? { missing: reason } : { detail: tail ? `${tail} · ${coverage(count)}` : coverage(count) };
  return <article className="asb-request-readout-card">
    <header>
      <div className="asb-request-readout-name">
        <h4>{model === undefined ? operation : model ?? t("usage.model.unrecorded")}</h4>
        <small>{model !== undefined && `${operation} · `}{t(`usagePerformance.scope.${scope}`)} · {t("usagePerformance.recordCount", {
          count: number(m.records, language),
        })}</small>
      </div>
      <SuccessReadout metrics={m} />
    </header>
    <dl className="asb-request-readout-values">
      <Reading label={t("usagePerformance.durationP50")} value={duration(m.durationP50Ms, language)}
        {...support(m.durationP50Ms, m.durationSamples,
          m.durationP95Ms === null ? undefined : `P95 ${duration(m.durationP95Ms, language)}`)} />
      {generation && <>
        <Reading label={t("usagePerformance.firstToken")} value={duration(m.firstTokenP50Ms, language)}
          {...support(m.firstTokenP50Ms, m.firstTokenSamples,
            m.firstTokenP95Ms === null ? undefined : `P95 ${duration(m.firstTokenP95Ms, language)}`)} />
        <Reading label={t("usagePerformance.speed")} value={speed(m.outputRateP50, language)}
          {...support(m.outputRateP50, m.speedSamples,
            m.outputRateP10 === null ? undefined : `P10 ${speed(m.outputRateP10, language)}`, speedMissing)} />
        <Reading label={t("usagePerformance.firstContentColumn")} value={duration(m.firstContentP50Ms, language)}
          {...support(m.firstContentP50Ms, m.firstContentSamples)} />
      </>}
      <Reading label={t("usagePerformance.cache")} value={percent(m.cacheHitRate, language)}
        {...support(m.cacheHitRate, m.cacheSamples)} />
      {model !== undefined && <Reading label={t("usagePerformance.cost")} value={cost(m.estimatedCostUsd, language)}
        {...support(m.estimatedCostUsd, m.costSamples, undefined, t("usagePerformance.notRecorded"))} />}
    </dl>
  </article>;
}

function SuccessReadout({ metrics: m }: { metrics: RequestUsageMetrics }) {
  const { t, language } = useI18n();
  const known = m.succeeded + m.failed;
  const missing = m.successRatio === null;
  return <div className="asb-request-success">
    <span className="asb-request-success-ring">
      <CompositionRing parts={[
        { id: "success", value: m.succeeded, color: "var(--asb-safe)" },
        { id: "failure", value: m.failed, color: "var(--asb-danger)" },
      ]} />
    </span>
    <span>
      <strong data-missing={missing || undefined} title={known > 0 ? t("usagePerformance.sampleCoverage", {
        count: number(known, language), total: number(m.records, language),
      }) : undefined}>{missing ? t("usagePerformance.notRecorded") : percent(m.successRatio, language)}</strong>
      <small>{t("usagePerformance.successRatio")}</small>
    </span>
  </div>;
}

function Reading({ label, value, detail, missing }: { label: string; value: string; detail?: string; missing?: string }) {
  return <div>
    <dt>{label}</dt>
    <dd>
      <strong data-missing={missing !== undefined || undefined} title={detail}>{missing ?? value}</strong>
    </dd>
  </div>;
}
