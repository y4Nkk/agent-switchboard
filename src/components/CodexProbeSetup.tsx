import { useId, useMemo, type ReactNode } from "react";
import { CUSTOM_PROBE_QUESTION_ID, type CodexProbeGradingVersion, type CodexProbeQuestion } from "../api/client";
import type { useCodexProbe } from "../app/useCodexProbe";
import { useI18n } from "../i18n";
import { createProbeHtmlPreview } from "../lib/probe-html";
import { Button } from "./Button";
import { Input } from "./Input";
import { probeTime } from "./ProbeTaskProgress";
import { Select } from "./Select";
import { Textarea } from "./Textarea";

export interface CodexProbeFormState {
  questionId: string | null;
  customQuestion: string;
  customAnswer: string;
  customGradingVersion: CodexProbeGradingVersion;
  onCustomQuestionChange: (value: string) => void;
  onCustomAnswerChange: (value: string) => void;
  onCustomGradingChange: (value: CodexProbeGradingVersion) => void;
}

export interface CodexProbeSetupProps {
  active: boolean;
  probe: ReturnType<typeof useCodexProbe>;
  form: CodexProbeFormState;
  runCount: number;
  onRunCountChange: (count: number) => void;
}

export function CodexProbeSetup({
  active, probe, form, runCount, onRunCountChange, locked, children,
}: CodexProbeSetupProps & { locked: boolean; children: ReactNode }) {
  const { t } = useI18n();
  const custom = form.questionId === CUSTOM_PROBE_QUESTION_ID;
  const selected = probe.questions?.find((question) => question.id === form.questionId);
  const maxRuns = (custom ? probe.customMaxRuns : selected?.maxRuns) ?? null;
  const effectiveRuns = maxRuns === null ? runCount : Math.min(runCount, maxRuns);
  const integer = form.customGradingVersion === "1";
  const ready = probe.synchronized && maxRuns !== null && probe.customTimeoutSeconds !== null
    && (!custom || (form.customQuestion.trim().length > 0 && (!integer || /^\d+$/.test(form.customAnswer.trim()))));

  function start() {
    if (!form.questionId || locked || !ready) return;
    void probe.start({ runCount: effectiveRuns, questionId: form.questionId,
      customQuestion: custom ? form.customQuestion.trim() : undefined,
      customAnswer: custom && integer ? form.customAnswer.trim() : undefined,
      customGradingVersion: custom ? form.customGradingVersion : undefined });
  }

  return <>
    <div className="asb-probe-toolbar">
      <div className="asb-probe-fields">
        {custom && <div className="asb-probe-picker" data-field="format">
          <span className="asb-codex-probe-meta" aria-hidden="true">{t("codex.probe.visual.answerFormat")}</span>
          <Select value={form.customGradingVersion} disabled={locked}
            ariaLabel={t("codex.probe.visual.answerFormat")} options={[
              { value: "1", label: t("codex.probe.visual.integerFormat") },
              { value: "svg-visual-v1", label: t("codex.probe.visual.svgFormat") },
              { value: "html-visual-v1", label: t("codex.probe.visual.htmlFormat") },
            ]} onChange={(value) => form.onCustomGradingChange(value as CodexProbeGradingVersion)} />
        </div>}
        {maxRuns === 1 ? <span className="asb-codex-probe-meta">{t("usage.radar.singleRun")}</span>
          : maxRuns !== null && <ProbeRunCount value={effectiveRuns} max={maxRuns} disabled={locked} onChange={onRunCountChange} />}
      </div>
      <ProbeAction probe={probe} active={active} canStart={!locked && ready && Boolean(form.questionId)} onStart={start} />
    </div>
    {children}
    {custom ? <CustomQuestionForm form={form} disabled={locked}
      timeoutSeconds={probe.customTimeoutSeconds?.[form.customGradingVersion]} />
      : selected && <CatalogQuestion question={selected} active={active} />}
  </>;
}

function ProbeAction({ probe, active, canStart, onStart }: {
  probe: CodexProbeSetupProps["probe"];
  active: boolean;
  canStart: boolean;
  onStart: () => void;
}) {
  const { t } = useI18n();
  if (probe.status?.persistPending) return <div className="asb-probe-action">
    <Button variant="primary" disabled={!active || probe.retrying} onClick={() => void probe.retrySave()}>
      {t(probe.retrying ? "codex.probe.retryingSave" : "codex.probe.retrySave")}
    </Button>
  </div>;
  if (probe.running) return <div className="asb-probe-action">
    <Button variant="secondary" disabled={!active || probe.cancelling || probe.starting} onClick={() => void probe.cancel()}>
      {t(probe.cancelling ? "usage.radar.cancelling" : "usage.radar.cancel")}
    </Button>
  </div>;
  return <div className="asb-probe-action">
    <small className="asb-codex-probe-meta">{t("usage.radar.cost")}</small>
    <Button variant="primary" disabled={!canStart} onClick={onStart}>
      {t(probe.starting ? "usage.radar.starting" : "usage.radar.start")}
    </Button>
  </div>;
}

function ProbeRunCount({ value, max, disabled, onChange }: {
  value: number;
  max: number;
  disabled: boolean;
  onChange: (count: number) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  return <div className="asb-probe-picker">
    <label className="asb-codex-probe-meta" htmlFor={id}>{t("usage.radar.runCountAria")}</label>
    <div className="asb-probe-stepper">
      <Button variant="ghost" disabled={disabled || value <= 1}
        aria-label={t("usage.radar.decreaseRuns")} onClick={() => onChange(value - 1)}>−</Button>
      <Input id={id} type="number" min={1} max={max} step={1} value={value} disabled={disabled}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          if (Number.isInteger(next)) onChange(Math.min(max, Math.max(1, next)));
        }} />
      <Button variant="ghost" disabled={disabled || value >= max}
        aria-label={t("usage.radar.increaseRuns")} onClick={() => onChange(value + 1)}>+</Button>
    </div>
  </div>;
}

function QuestionLimit({ grading, timeoutSeconds }: { grading: CodexProbeGradingVersion; timeoutSeconds?: number }) {
  const { t } = useI18n();
  return <p className="asb-codex-probe-meta">
    {t(grading === "1" ? "codex.probe.automaticGrading" : "codex.probe.visual.manualReview")}
    {timeoutSeconds !== undefined && ` · ${t("codex.probe.timeLimit", { time: probeTime(timeoutSeconds) })}`}
  </p>;
}

function CatalogQuestion({ question, active }: { question: CodexProbeQuestion; active: boolean }) {
  const { t } = useI18n();
  const reference = useMemo(() => active && question.referenceVisual ? createProbeHtmlPreview(question.referenceVisual) : null,
    [active, question.referenceVisual]);
  const referenceTitle = t("codex.probe.visual.referenceTitle");
  return <div className="asb-probe-question-layout" data-reference={reference ? true : undefined}>
    <div className="asb-probe-question-body">
      <h4 className="asb-group-title">{t("codex.probe.questionBody")}</h4>
      <p className="asb-probe-question-text">{question.text}</p>
      <QuestionLimit grading={question.gradingVersion} timeoutSeconds={question.timeoutSeconds} />
    </div>
    {reference && <figure className="asb-probe-reference">
      <figcaption className="asb-codex-probe-meta">{referenceTitle}</figcaption>
      <iframe className="asb-probe-html" srcDoc={reference} sandbox="allow-scripts"
        referrerPolicy="no-referrer" loading="lazy" title={referenceTitle} />
    </figure>}
  </div>;
}

function CustomQuestionForm({ form, disabled, timeoutSeconds }: {
  form: CodexProbeFormState;
  disabled: boolean;
  timeoutSeconds: number | undefined;
}) {
  const { t } = useI18n();
  const id = useId();
  const integer = form.customGradingVersion === "1";
  return <div className="asb-probe-custom">
    <div className="asb-probe-question-body">
      <label className="asb-group-title" htmlFor={`${id}-question`}>{t("codex.probe.questionBody")}</label>
      <Textarea id={`${id}-question`} rows={3} value={form.customQuestion}
        placeholder={t(integer ? "codex.probe.customQuestionPlaceholder" : "codex.probe.visual.questionPlaceholder")}
        disabled={disabled} onChange={(event) => form.onCustomQuestionChange(event.target.value)} />
      <QuestionLimit grading={form.customGradingVersion} timeoutSeconds={timeoutSeconds} />
    </div>
    {integer && <div className="asb-probe-question-body">
      <label className="asb-group-title" htmlFor={`${id}-answer`}>{t("codex.probe.expectedAnswer")}</label>
      <Input id={`${id}-answer`} inputMode="numeric" value={form.customAnswer}
        placeholder={t("codex.probe.exampleAnswer")} disabled={disabled} onChange={(event) => form.onCustomAnswerChange(event.target.value)} />
    </div>}
  </div>;
}
