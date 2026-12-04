import type { ReactNode } from "react";
import type { CodexProbeBatch, CodexProbeRun } from "../api/client";
import { useI18n } from "../i18n";
import { formatCompactTokenCount, formatTokenCount, TOKEN_UNIT } from "../lib/token-format";
import { FactList } from "./FactList";
import { ProbeAnswer } from "./ProbeAnswer";
import { configSummary, formatDuration, RUN_STATUS_CLASS, RUN_STATUS_LABEL, summarizeRuns } from "./probe-shared";
import { Time } from "./Time";

export function ProbeBatchDetails({ batch, action }: { batch: CodexProbeBatch; action?: ReactNode }) {
  const { t } = useI18n();
  const summary = summarizeRuns(batch.runs);
  const partial = summary.recordedRuns < summary.runCount;
  const answerFormat = batch.gradingVersion === "1" ? "codex.probe.visual.integerFormat"
    : batch.gradingVersion === "svg-visual-v1" ? "codex.probe.visual.svgFormat" : "codex.probe.visual.htmlFormat";
  return <div className="asb-probe-batch-detail">
    <div className="asb-probe-detail-heading">
      <div className="asb-probe-detail-context">
        <p className="asb-codex-probe-meta"><strong>{t("codex.probe.configLabel")}</strong>
          {" "}{configSummary(batch, t)}{batch.cliVersion && ` · CLI ${batch.cliVersion}`}
        </p>
        <p className="asb-codex-probe-meta">{t("codex.probe.startedAt")} <Time iso={batch.startedAt} />
          {batch.finishedAt && <> · {t("codex.probe.finishedAt")} <Time iso={batch.finishedAt} /></>}
        </p>
      </div>
      {action}
    </div>
    <div className="asb-probe-question-body">
      <p className="asb-probe-question-text">{batch.question.text}</p>
      <p className="asb-codex-probe-meta" title={t("codex.probe.gradingVersion", { version: batch.gradingVersion })}>
        {t(answerFormat)}
        {batch.gradingVersion === "1" && ` · ${t("codex.probe.expectedAnswer")} ${batch.question.expectedAnswer}`}
      </p>
    </div>
    {summary.runCount > 0 && <FactList inline rows={[
      { label: t(partial ? "codex.probe.cardRecordedUsage" : "codex.probe.cardMeasuredUsage"),
        value: summary.totalTokens === null ? t("codex.probe.notRecorded") : <span title={partial
          ? t("codex.probe.usageCoverage", { recorded: summary.recordedRuns, total: summary.runCount }) : undefined}>
          {formatCompactTokenCount(summary.totalTokens)} {TOKEN_UNIT}
        </span> },
      { label: t("codex.probe.cardAvgReasoning"), value: summary.averageReasoning === null
        ? t("codex.probe.notRecorded") : `${formatCompactTokenCount(summary.averageReasoning)} ${TOKEN_UNIT}` },
      { label: t("codex.probe.cardTotalTime"), value: summary.totalDurationMs === null
        ? t("codex.probe.notRecorded") : formatDuration(summary.totalDurationMs, t) },
    ]} />}
    {batch.runs.length > 0 ? <ol className="asb-probe-runs" aria-label={t("codex.probe.runsAria")}>
      {batch.runs.map((run) => <ProbeRun key={run.seq} run={run} grading={batch.gradingVersion} />)}
    </ol> : <p className="asb-codex-probe-meta">{t("codex.history.noRuns")}</p>}
    {(batch.status === "cancelled" || batch.status === "interrupted") && <p className="asb-codex-probe-meta">
      {t("codex.probe.cancelledNote")}
    </p>}
    {batch.status === "interrupted" && !batch.statusError && <p className="asb-codex-probe-meta">{t("codex.probe.interruptedLine")}</p>}
    {batch.status === "config-changed" && !batch.statusError && <p className="asb-codex-probe-meta">{t("codex.probe.configChangedLine")}</p>}
  </div>;
}

function ProbeRun({ run, grading }: { run: CodexProbeRun; grading: CodexProbeBatch["gradingVersion"] }) {
  const { t } = useI18n();
  const integer = grading === "1";
  const manual = !integer && run.status === "undetermined" && !run.executionError;
  const usage = [
    run.reportedModel,
    run.reasoningTokens === null ? null : t("codex.probe.reasoningReading", { count: formatTokenCount(run.reasoningTokens), unit: TOKEN_UNIT }),
    run.totalTokens === null ? null : `${formatTokenCount(run.totalTokens)} ${TOKEN_UNIT}`,
  ].filter(Boolean).join(" · ");
  return <li className="asb-probe-run-record">
    <div className="asb-probe-run-head">
      <div className="asb-probe-run-label">
        <strong>{t("codex.probe.runNumber", { run: run.seq })}</strong>
        <span className={manual ? undefined : RUN_STATUS_CLASS[run.status]}>
          {t(manual ? "codex.probe.visual.manualReview" : RUN_STATUS_LABEL[run.status])}
        </span>
      </div>
      <div className="asb-probe-run-readouts">
        {integer && run.finalAnswer !== null && <strong>{t("codex.probe.answerReading", { answer: run.finalAnswer })}</strong>}
        {run.durationMs !== null && <span>{formatDuration(run.durationMs, t)}</span>}
      </div>
    </div>
    {usage && <p className="asb-codex-probe-meta">{usage}</p>}
    {run.executionError && <p className="asb-warn-text">{run.executionError}</p>}
    {run.usageError && <p className="asb-codex-probe-meta">{t("codex.probe.usageUnavailable", { error: run.usageError })}</p>}
    {grading !== "1" && run.finalAnswer && <ProbeAnswer answer={run.finalAnswer} gradingVersion={grading} seq={run.seq} />}
    {run.status !== "running" && !run.finalAnswer && !run.executionError &&
      <p className="asb-codex-probe-meta">{t("codex.probe.answerNotRecorded")}</p>}
  </li>;
}
