import { useId, type ReactNode } from "react";
import type { CodexProbeBatchStatus, CodexProbeGradingVersion } from "../api/client";
import { useI18n } from "../i18n";
import { Collapsible, CollapsibleChevron } from "./Collapsible";
import { BATCH_STATUS_LABEL } from "./probe-shared";

export function ProbeRecord({ title, subtitle, result, selection, open, onToggle, children }: {
  title: string;
  subtitle?: ReactNode;
  result: ReactNode;
  selection?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return <div className="asb-probe-record">
    <div className="asb-probe-record-head" data-open={open || undefined}>
      {selection && <div className="asb-probe-record-check">{selection}</div>}
      <button type="button" className="asb-probe-record-trigger" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={onToggle}>
        <span className="asb-probe-record-name"><strong>{title}</strong>
          {subtitle && <small className="asb-codex-probe-meta">{subtitle}</small>}
        </span>
        <span className="asb-probe-record-result">{result}</span>
        <CollapsibleChevron open={open} />
      </button>
    </div>
    <Collapsible id={id} open={open}><div className="asb-probe-record-detail">{children}</div></Collapsible>
  </div>;
}

export function ProbeBatchOutcome({ status, grading, passed, judged, completed, persistPending }: {
  status: CodexProbeBatchStatus;
  grading: CodexProbeGradingVersion;
  passed: number;
  judged: number;
  completed: number;
  persistPending?: boolean;
}) {
  const { t } = useI18n();
  return <>
    <span className="asb-probe-batch-status" data-status={status} data-pending={persistPending || undefined}>
      {t(persistPending ? "codex.probe.unsaved" : BATCH_STATUS_LABEL[status])}
    </span>
    {grading !== "1" ? <small className="asb-codex-probe-meta">{t("codex.probe.visual.manualReview")}</small> : <>
      {passed > 0 && <span className="asb-ok-text">{t("codex.probe.passedCount", { count: passed })}</span>}
      {judged > passed && <span className="asb-fail-text">{t("codex.probe.failedCount", { count: judged - passed })}</span>}
      {completed > judged && <span className="asb-warn-text">{t("codex.probe.undeterminedCount", { count: completed - judged })}</span>}
    </>}
  </>;
}
