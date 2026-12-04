import { useId } from "react";
import type { ResourceGroup, ResourceGroupReading, ResourceIssue, ResourceRead } from "../../api/client";
import { useI18n } from "../../i18n";
import { ClientLabel } from "../ClientLogo";
import { CollapsibleTrigger } from "../Collapsible";
import { StatusDot } from "../StatusDot";
import { formatResourceValue, ResourceMetric, resourceIssueText } from "./ResourceMetric";
import { ResourceUsageRing } from "./ResourceUsageRing";
import { resourceComposition, type Measure } from "./resource-composition";

function CompositionChart({ rows, measure, machine, title }: {
  rows: ResourceGroupReading[]; measure: Measure; machine: ResourceRead["machine"]; title: string;
}) {
  const { t, language } = useI18n();
  const kind = measure === "cpu" ? "cpu" : measure === "residentBytes" ? "memory" : "count";
  const { slices, total, drawable } = resourceComposition(rows, machine, measure);
  const id = useId();
  return <figure className="asb-resource-chart" aria-labelledby={id}>
    <figcaption><h4 id={id}>{title}</h4>
      {!drawable && <span className="asb-resource-note">{t("resources.chart.noSplit")}</span>}
    </figcaption>
    <div className="asb-resource-donut">
      <ResourceUsageRing slices={slices} total={drawable ? total : null} />
      <div className="asb-resource-center">
        <span>{t(measure === "processCount" ? "resources.chart.systemProcesses" : "resources.chart.capacity")}</span>
        <strong>{total === null ? t("resources.metric.unavailable") : formatResourceValue(total, kind, language)}</strong>
      </div>
    </div>
    <ul className="asb-resource-legend">
      {slices.map((slice) => <li key={slice.key} data-resource-group={slice.key}>
        <i aria-hidden="true" /><span>{t(`resources.group.${slice.key}`)}</span>
        {slice.metric ? <ResourceMetric metric={slice.metric} kind={kind} />
          : slice.value !== null && <span className="asb-resource-metric">{formatResourceValue(slice.value, kind, language)}</span>}
      </li>)}
    </ul>
  </figure>;
}

interface Props {
  rows: ResourceGroupReading[];
  machine: ResourceRead["machine"];
  scopeIssues: ResourceIssue[];
  selected?: ResourceGroup;
  detailId: string;
  onToggle: (group: ResourceGroup) => void;
}

export function ResourceOverview({ rows, machine, scopeIssues, selected, detailId, onToggle }: Props) {
  const { t } = useI18n();
  return <>
    <div className="asb-resource-charts">
      <CompositionChart rows={rows} measure="cpu" machine={machine} title="CPU" />
      <CompositionChart rows={rows} measure="residentBytes" machine={machine} title={t("resources.column.memory")} />
      <CompositionChart rows={rows} measure="processCount" machine={machine}
        title={t("resources.column.count")} />
    </div>
    <div className="asb-resource-choices" role="group" aria-label={t("resources.details.title")}>
      <h4>{t("resources.details.title")}</h4>
      {rows.map((row) => {
        const label = t(`resources.group.${row.group}`);
        const status = t(`resources.presence.${row.presence}`);
        const issues = row.issues.filter((issue) => !scopeIssues.includes(issue));
        return <div key={row.group} className="asb-resource-choice">
          <CollapsibleTrigger open={selected === row.group} contentId={`${detailId}-${row.group}`}
            disabled={row.presence === "notObserved" && selected !== row.group}
            label={row.group === "switchboard" ? label : <ClientLabel app={row.group} label={label} />}
            onOpenChange={() => onToggle(row.group)} />
          <span className="asb-resource-presence">
            <StatusDot tone={row.presence === "running" ? "success" : row.presence === "indeterminate" ? "warning" : "neutral"} label={status} />
            <span aria-hidden="true">{status}</span>
          </span>
          {issues.length > 0 && <span className="asb-resource-note">{issues.map((issue) => resourceIssueText(issue, t)).join(" · ")}</span>}
        </div>;
      })}
    </div>
  </>;
}
