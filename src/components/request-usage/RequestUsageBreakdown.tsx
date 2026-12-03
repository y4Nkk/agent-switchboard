import type { CSSProperties } from "react";
import type { RequestUsageReport, RequestUsageScopeTotals } from "../../api/client";
import { useI18n } from "../../i18n";
import { clientName } from "../../lib/client-name";
import { CompositionRing } from "../charts/CompositionRing";
import { cost, number, percent, tokens } from "../../lib/request-format";

export function RequestUsageBreakdown({ report }: { report: RequestUsageReport }) {
  const { t, language } = useI18n();
  return <>
    {report.totalRecords > 0 && <div className="asb-request-visual-grid">
      <section className="asb-request-chart-card" aria-label={t("usagePerformance.tokenFacts")}>
        <h4 className="asb-group-title">{t("usagePerformance.tokenFacts")}</h4>
        <div className="asb-request-breakdown-columns">
          {report.scopes.map((scope) => <ScopeTokens key={scope.scope} source={scope} />)}
        </div>
      </section>
      <section className="asb-request-chart-card" aria-label={t("usagePerformance.quality")}>
        <h4 className="asb-group-title">{t("usagePerformance.quality")}</h4>
        <div className="asb-request-breakdown-columns">
          {report.scopes.map((scope) => <ScopeQuality key={scope.scope} source={scope} />)}
        </div>
      </section>
    </div>}
    <ul className="asb-request-source-list" aria-label={t("usagePerformance.sourceCoverage")}>
      {report.sources.map(({ app, scope, verifiedRecords }) => <li key={`${app}:${scope}`}>
        {clientName(app)} · {t(`usagePerformance.scope.${scope}`)}
        <strong>{t("usagePerformance.recordCount", { count: number(verifiedRecords, language) })}</strong>
      </li>)}
    </ul>
  </>;
}

function ScopeTokens({ source }: { source: RequestUsageScopeTotals }) {
  const { t, language } = useI18n();
  const coverage = (count: number) => t("usagePerformance.sampleCoverage", {
    count: number(count, language), total: number(source.records, language),
  });
  return <div className="asb-request-breakdown-scope">
    <h5>{t(`usagePerformance.scope.${source.scope}`)}</h5>
    {source.records === 0 ? <p className="asb-request-chart-empty">{t("usagePerformance.noSourceRecords")}</p>
      : <dl className="asb-request-breakdown-facts">
        {source.tokens.map((item) => <div key={item.kind}>
          <dt>{t(`usagePerformance.token.${item.kind}`)}</dt>
          <dd>{item.tokens === null ? <small>{t("usagePerformance.notRecorded")}</small>
            : <strong title={coverage(item.samples)}>{tokens(item.tokens)}</strong>}</dd>
        </div>)}
        <div>
          <dt>{t("usagePerformance.cost")}</dt>
          <dd>{source.estimatedCostUsd === null ? <small>{t("usagePerformance.notRecorded")}</small>
            : <strong title={coverage(source.costSamples)}>{cost(source.estimatedCostUsd, language)}</strong>}</dd>
        </div>
      </dl>}
  </div>;
}

function ScopeQuality({ source: m }: { source: RequestUsageScopeTotals }) {
  const { t, language } = useI18n();
  const failures = [
    { id: "limited", label: t("usagePerformance.rateLimited"), value: m.rateLimited, color: "var(--asb-warning)" },
    { id: "server", label: t("usagePerformance.serverErrors"), value: m.upstreamErrors, color: "var(--asb-danger)" },
    { id: "unknown", label: t("usagePerformance.unclassified"), value: m.unclassifiedFailures, color: "var(--asb-text-muted)" },
    { id: "other", label: t("usagePerformance.otherFailures"),
      value: m.failed - m.rateLimited - m.upstreamErrors - m.unclassifiedFailures, color: "var(--asb-claude)" },
  ].filter(({ value }) => value > 0);
  const attempts = (count: number, total: number) =>
    `${number(count, language)} / ${number(total, language)} · ${percent(count / total * 100, language)}`;
  return <div className="asb-request-breakdown-scope">
    <h5>{t(`usagePerformance.scope.${m.scope}`)}</h5>
    {m.records === 0 ? <p className="asb-request-chart-empty">{t("usagePerformance.noSourceRecords")}</p> : <>
      <div className="asb-request-composition">
        <div className="asb-request-composition-ring">
          <CompositionRing parts={failures} />
          <span><strong>{number(m.failed, language)}</strong><small>{t("usagePerformance.outcome.failed")}</small></span>
        </div>
        <ul className="asb-request-composition-legend">
          <li><small>{t("usagePerformance.outcome.succeeded")}</small><strong>{number(m.succeeded, language)}</strong></li>
          {m.unknown > 0 && <li><small>{t("usagePerformance.outcome.unknown")}</small><strong>{number(m.unknown, language)}</strong></li>}
          {failures.map(({ id, label, color, value }) => <li key={id} style={{ "--asb-request-category": color } as CSSProperties}>
            <small>{label}</small><strong>{number(value, language)} · {percent(value / m.failed * 100, language)}</strong>
          </li>)}
        </ul>
      </div>
      <dl className="asb-request-breakdown-facts">
        <div><dt>{t("usagePerformance.retries")}</dt>
          <dd>{m.attemptSamples > 0 ? number(m.retries, language) : <small>{t("usagePerformance.retryUnavailable")}</small>}</dd></div>
        {m.attemptSamples > 0 && <>
          <div><dt>{t("usagePerformance.retryCoverage")}</dt><dd>{attempts(m.retryRecords, m.attemptSamples)}</dd></div>
          {m.retryRecords > 0 && <div><dt>{t("usagePerformance.recoveryCoverage")}</dt>
            <dd>{attempts(m.recoveredRecords, m.retryRecords)}</dd></div>}
        </>}
      </dl>
    </>}
  </div>;
}
