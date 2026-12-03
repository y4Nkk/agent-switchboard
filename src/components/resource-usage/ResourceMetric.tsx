import type { ResourceIssue, ResourceMetric as Metric } from "../../api/client";
import { useI18n, type TFunction } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { Tooltip } from "../Tooltip";

const ISSUE_KEYS = {
  warmingUp: "resources.issue.warmingUp", accessDenied: "resources.issue.accessDenied",
  processExited: "resources.issue.processExited", identityUnavailable: "resources.issue.identityUnavailable",
  identityChanged: "resources.issue.identityChanged", counterReset: "resources.issue.counterReset",
  intervalInterrupted: "resources.issue.intervalInterrupted", cpuTopologyChanged: "resources.issue.cpuTopologyChanged",
  collectionFailed: "resources.issue.collectionFailed", unrecognizedExecutable: "resources.issue.unrecognizedExecutable",
  webviewUnavailable: "resources.issue.webviewUnavailable", webviewPartial: "resources.issue.webviewPartial",
  browserExcluded: "resources.issue.browserExcluded", enumerationRestricted: "resources.issue.enumerationRestricted",
  namespaceBoundary: "resources.issue.namespaceBoundary", approximateRss: "resources.issue.approximateRss",
  parentUnverified: "resources.issue.parentUnverified", notObserved: "resources.issue.notObserved",
} as const satisfies Record<ResourceIssue, MessageKey>;

export function resourceIssueText(issue: ResourceIssue, t: TFunction): string {
  return t(ISSUE_KEYS[issue]);
}

type MetricKind = "cpu" | "memory" | "count";

export function formatResourceValue(value: number, kind: MetricKind, language: string): string {
  if (kind === "cpu") return `${value.toLocaleString(language, { maximumFractionDigits: 1 })}%`;
  if (kind === "memory") {
    const useGB = value >= 1_000_000_000;
    const amount = value / (useGB ? 1_000_000_000 : 1_000_000);
    return `${amount.toLocaleString(language, { maximumFractionDigits: 1 })} ${useGB ? "GB" : "MB"}`;
  }
  return value.toLocaleString(language, { maximumFractionDigits: 0 });
}

function missingReading(issues: ResourceIssue[], t: TFunction): string {
  if (issues.includes("warmingUp") || issues.includes("intervalInterrupted")) return t("resources.metric.warming");
  if (issues.length === 1 && issues[0] === "notObserved") return t("resources.presence.notObserved");
  return issues.length ? resourceIssueText(issues[0], t) : t("resources.metric.unavailable");
}

export function ResourceMetric({ metric, kind }: { metric: Metric; kind: MetricKind }) {
  const { t, language } = useI18n();
  const reading = metric.value === null ? missingReading(metric.issues, t) : formatResourceValue(metric.value, kind, language);
  const value = <div className="asb-resource-metric" data-missing={metric.value === null || undefined}>
    {metric.state === "partial" && metric.value !== null ? t("resources.metric.partial", { value: reading }) : reading}
  </div>;
  return metric.issues.length > 0
    ? <Tooltip asChild label={metric.issues.map((issue) => resourceIssueText(issue, t)).join("\n")}>{value}</Tooltip>
    : value;
}
