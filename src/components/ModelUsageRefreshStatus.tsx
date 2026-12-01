import { useEffect, useState } from "react";
import { useI18n, type MessageKey } from "../i18n";
import type { ModelUsageActivity, ModelUsageRunning } from "../pages/model-usage-reader";
import { modelUsageProgress } from "../pages/model-usage-progress";
import { SettingsGroup } from "./SettingsLayout";

const PHASES = {
  discovering: "usage.progress.discovering", checking: "usage.progress.checking",
  reading: "usage.progress.reading", verifying: "usage.progress.verifying",
  aggregating: "usage.progress.aggregating", publishing: "usage.progress.publishing",
} as const satisfies Record<string, MessageKey>;

function bytes(value: number, language: string) {
  const units = ["B", "KB", "MB", "GB"];
  const unit = value > 0 ? Math.min(3, Math.floor(Math.log10(value) / 3)) : 0;
  return `${new Intl.NumberFormat(language, { maximumFractionDigits: unit ? 1 : 0 }).format(value / 1000 ** unit)} ${units[unit]}`;
}

export function ModelUsageRefreshStatus({ activity, task, hasReport }: {
  activity: ModelUsageActivity; task: ModelUsageRunning | null; hasReport: boolean;
}) {
  const { t, language } = useI18n();
  const [seconds, setSeconds] = useState(0);
  const startedAt = task?.startedAt;
  useEffect(() => {
    const started = startedAt ? new Date(startedAt).getTime() : Date.now();
    const tick = () => setSeconds(Math.max(0, Math.floor((Date.now() - started) / 1_000)));
    tick();
    if (activity === null) return undefined;
    const timer = setInterval(tick, 1_000);
    return () => clearInterval(timer);
  }, [activity, startedAt]);
  if (activity === null) return null;
  const progress = task?.progress;
  const metric = modelUsageProgress(progress);
  const label = activity === "snapshot" ? t("usage.status.readingSnapshot")
    : progress ? t(PHASES[progress.phase]) : t("usage.progress.starting");
  const detail = metric ? t(`usage.progress.${metric.unit}`, {
    done: metric.unit === "bytes" ? bytes(metric.done, language) : metric.done.toLocaleString(language),
    total: metric.unit === "bytes" ? bytes(metric.total, language) : metric.total.toLocaleString(language),
  }) : t("usage.progress.preparing");
  const sources = progress?.totalSources != null && metric?.unit !== "sources" ? t("usage.progress.sources", {
    done: progress.completedSources.toLocaleString(language), total: progress.totalSources.toLocaleString(language),
  }) : null;
  return <SettingsGroup className={hasReport ? "asb-usage-progress" : "asb-usage-progress is-initial"}
    title={label} description={<>
      <span className="asb-num" role="status" aria-label={label}>{detail}</span>
      {sources && <span>{sources}</span>}
      {!hasReport && <span>{t("usage.loading.firstRun")}</span>}
    </>} actions={<div className="asb-usage-progress-indicator">
      {metric ? <svg className="asb-usage-ring" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" className="asb-usage-ring-track" />
        <circle cx="12" cy="12" r="9" pathLength="100" strokeDasharray="100"
          strokeDashoffset={100 - metric.percent} className="asb-usage-ring-value" />
      </svg> : <span className="asb-usage-spinner" aria-hidden="true" />}
      {metric && <span className="asb-num" aria-hidden="true">{metric.percent}%</span>}
      <span className="asb-num" role="timer" aria-live="off">{t("usage.status.elapsed", { seconds })}</span>
    </div>}>
    <div className="asb-usage-progress-track" role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={metric?.percent}
      aria-valuetext={`${label} · ${detail}`} data-indeterminate={metric === null}>
      <span style={metric ? { width: `${metric.percent}%` } : undefined} />
    </div>
  </SettingsGroup>;
}
