import { useState } from "react";
import type { CodexProbeObservation } from "../api/client";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { CodexProbeSetup, type CodexProbeSetupProps } from "./CodexProbeSetup";
import { ProbeBatchDetails } from "./ProbeBatchDetails";
import { ProbeQuestionCards } from "./ProbeQuestionCards";
import { ProbeBatchOutcome, ProbeRecord } from "./ProbeRecord";
import { ProbeTaskProgress } from "./ProbeTaskProgress";
import { formatDuration, summarizeRuns } from "./probe-shared";
import { Time } from "./Time";
import { useCodexProbeDetail } from "./use-codex-probe-detail";

type Probe = CodexProbeSetupProps["probe"];

function ProbeFeedback({ probe }: { probe: Probe }) {
  const { t } = useI18n();
  const status = probe.status;
  const readingError = probe.catalogError || probe.readError;
  const actionErrors = [
    probe.startError && t("codex.probe.startError", { error: probe.startError }),
    probe.cancelError && t("codex.probe.cancelError", { error: probe.cancelError }),
    probe.retryError && t("codex.probe.retryError", { error: probe.retryError }),
    status?.persistPending ? status.persistError ?? t("codex.probe.persistPending") : status?.statusError,
  ];
  return <>
    {readingError && <div className="asb-probe-state-row">
      <div>
        {probe.catalogError && <p className="asb-warn-text" role="alert">{t("codex.probe.catalogError", { error: probe.catalogError })}</p>}
        {probe.readError && <p className="asb-warn-text" role="alert">{t("codex.probe.readError", { error: probe.readError })}</p>}
      </div>
      <Button variant="secondary" size="compact" onClick={probe.refresh}>{t("codex.probe.retryRead")}</Button>
    </div>}
    {actionErrors.some(Boolean) && <div className="asb-probe-feedback-lines">
      {actionErrors.map((error, index) => error && <p className="asb-warn-text" role="alert" key={index}>{error}</p>)}
    </div>}
    {probe.starting ? <p className="asb-codex-probe-meta" role="status">{t("codex.probe.preparing")}</p>
      : status?.status === "running" ? <ProbeTaskProgress batch={status} stale={!probe.synchronized} />
      : !probe.questions && !probe.catalogError ? <p className="asb-codex-probe-meta" role="status">{t("usage.radar.questionsLoading")}</p>
      : !probe.synchronized && !probe.readError &&
        <p className="asb-codex-probe-meta" role="status">{t("codex.probe.readingProgress")}</p>}
  </>;
}

function ProbeResult({ status, revision, active, leaving }: {
  status: CodexProbeObservation; revision: string; active: boolean; leaving: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const detail = useCodexProbeDetail(active, status.batchId, revision, leaving);
  const batch = detail.detail;
  const totalMs = batch && status.status !== "running" ? summarizeRuns(batch.runs).totalDurationMs : null;
  return <div className="asb-probe-recent">
    <ProbeRecord title={t(status.status === "running" ? "codex.probe.currentHeading" : "codex.probe.lastHeading")}
      subtitle={<>{status.questionLabel}{batch && <> · <Time iso={batch.startedAt} /></>}</>} result={<>
        <ProbeBatchOutcome status={status.status} grading={status.gradingVersion} passed={status.passedRuns}
          judged={status.judgedRuns} completed={status.completedRuns} persistPending={status.persistPending} />
        {totalMs !== null && <strong>{formatDuration(totalMs, t)}</strong>}
      </>} open={open} onToggle={() => setOpen((current) => !current)}>
      {detail.detailError && <div className="asb-probe-state-row">
        <p className="asb-warn-text" role="alert">{detail.detailError}</p>
        <Button variant="secondary" size="compact" onClick={detail.refreshDetail}>{t("codex.probe.retryRead")}</Button>
      </div>}
      {batch ? <ProbeBatchDetails batch={batch} /> : !detail.detailError &&
        <p className="asb-codex-probe-meta" role="status">{t("codex.history.detailLoading")}</p>}
    </ProbeRecord>
  </div>;
}

export function CodexProbePanel({ onQuestionChange, leaving, ...props }: CodexProbeSetupProps & {
  onQuestionChange: (id: string) => void;
  leaving: boolean;
}) {
  const { t } = useI18n();
  const { probe, active, form } = props;
  const locked = !active || probe.running || probe.starting || Boolean(probe.status?.persistPending);

  return <div className="asb-usage-stack asb-probe-workspace">
    <ProbeQuestionCards questions={probe.questions} selectedId={form.questionId} disabled={locked} onSelect={onQuestionChange} />
    <section className="asb-usage-surface asb-codex-probe" aria-label={t("codex.probe.title")}>
      <CodexProbeSetup {...props} locked={locked}>{(active || leaving) && <ProbeFeedback probe={probe} />}</CodexProbeSetup>
      {(active || leaving) && probe.status && <ProbeResult key={probe.status.batchId} status={probe.status}
        revision={probe.detailRevision} active={active} leaving={leaving} />}
    </section>
  </div>;
}
