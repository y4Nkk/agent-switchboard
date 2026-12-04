import type {
  CodexProbeBatch, CodexProbeBatchStatus, CodexProbeRun, CodexProbeRunStatus,
} from "../api/client";
import type { MessageKey, TFunction } from "../i18n";

export const BATCH_STATUS_LABEL: Record<CodexProbeBatchStatus, MessageKey> = {
  running: "codex.probe.statusRunning",
  completed: "codex.probe.statusCompleted",
  cancelled: "codex.probe.statusCancelled",
  failed: "codex.probe.statusFailed",
  interrupted: "codex.probe.statusInterrupted",
  "config-changed": "codex.probe.statusConfigChanged",
};

export const RUN_STATUS_LABEL: Record<CodexProbeRunStatus, MessageKey> = {
  running: "codex.probe.runRunning",
  passed: "codex.probe.runPassed",
  failed: "codex.probe.runFailed",
  undetermined: "codex.probe.runUndetermined",
};

export const RUN_STATUS_CLASS: Record<CodexProbeRunStatus, string> = {
  running: "",
  passed: "asb-ok-text",
  failed: "asb-fail-text",
  undetermined: "asb-warn-text",
};

export function formatDuration(totalMs: number, t: TFunction): string {
  const seconds = Math.round(totalMs / 1000);
  if (seconds < 60) return t("codex.duration.seconds", { count: seconds });
  const minutes = Math.floor(seconds / 60);
  const restSeconds = seconds % 60;
  if (minutes < 60) return restSeconds
    ? t("codex.duration.minutesSeconds", { minutes, seconds: restSeconds })
    : t("codex.duration.minutes", { minutes });
  const hours = Math.floor(minutes / 60);
  const restMinutes = minutes % 60;
  return restMinutes
    ? t("codex.duration.hoursMinutes", { hours, minutes: restMinutes })
    : t("codex.duration.hours", { hours });
}

/** The configuration the batch ran against, as one compact line. */
export function configSummary(batch: CodexProbeBatch, t: TFunction): string {
  const profile = batch.config.profileName ?? t("codex.probe.unlinkedProfile");
  const model = batch.config.profileModel ?? t("codex.probe.unknownModel");
  const effort = batch.config.reasoningEffort
    ? t("codex.probe.effortValue", { value: batch.config.reasoningEffort })
    : t("codex.probe.effortAuto");
  const connection = batch.config.connectionIdentity ?? t("codex.probe.unknownConnection");
  return `${profile} · ${model} · ${effort} · ${connection}`;
}

export interface ProbeRunSummary {
  recordedRuns: number;
  runCount: number;
  totalTokens: number | null;
  totalDurationMs: number | null;
  averageReasoning: number | null;
}

/** Aggregates that keep unknown usage unknown — a missing total is never
 * counted as zero. */
export function summarizeRuns(runs: CodexProbeRun[]): ProbeRunSummary {
  const finished = runs.filter((run) => run.status !== "running");
  const reasoningRuns = finished.filter((run) => run.reasoningTokens !== null);
  const totals = finished.flatMap((run) => run.totalTokens === null ? [] : [run.totalTokens]);
  const durations = finished.flatMap((run) => run.durationMs === null ? [] : [run.durationMs]);
  return {
    recordedRuns: totals.length,
    runCount: finished.length,
    totalTokens: totals.length ? totals.reduce((total, tokens) => total + tokens, 0) : null,
    totalDurationMs: durations.length
      ? durations.reduce((total, duration) => total + duration, 0)
      : null,
    averageReasoning: reasoningRuns.length
      ? Math.round(
          reasoningRuns.reduce((total, run) => total + (run.reasoningTokens ?? 0), 0) /
            reasoningRuns.length,
        )
      : null,
  };
}
