import { useEffect, useId, useRef, useState } from "react";
import type { ResourceGroup, ResourceIssue } from "../api/client";
import { Button } from "../components/Button";
import { Collapsible, CollapsibleTrigger } from "../components/Collapsible";
import { SettingsGroup } from "../components/SettingsLayout";
import { ReloadIcon } from "../components/icons";
import { Time } from "../components/Time";
import { ModuleHeader } from "../components/WorkspaceHeader";
import { resourceIssueText } from "../components/resource-usage/ResourceMetric";
import { ResourceProcessDetails } from "../components/resource-usage/ResourceProcessDetails";
import { ResourceOverview } from "../components/resource-usage/ResourceOverview";
import { useI18n } from "../i18n";
import { errorText } from "../i18n/errors";
import type { useWorkspaceVisibility } from "../hooks/use-workspace-visibility";
import type { useResourceUsage } from "./use-resource-usage";

type Resources = ReturnType<typeof useResourceUsage>;
const GROUPS: readonly ResourceGroup[] = ["switchboard", "codex", "claude"];
const PLATFORM_NAMES: Record<string, string> = { windows: "Windows", macos: "macOS", linux: "Linux" };

function ResourceSamplingDetails({ platform }: { platform: string }) {
  const { t } = useI18n();
  return <div className="asb-resource-sampling">
    <p className="asb-field-help">{t(platform === "macos" || platform === "linux" ? "resources.memoryNoteSharedPages" : "resources.memoryNote")}</p>
    <p className="asb-field-help">{t("resources.chart.memoryNote")}</p>
    <p className="asb-field-help">{t("resources.scope")}</p>
  </div>;
}

function samplingIssues(read: NonNullable<Resources["read"]>): ResourceIssue[] {
  const issues = new Set(read.scope.issues);
  if (read.scope.interfaceCoverage === "partial") issues.add("webviewPartial");
  if (read.scope.interfaceCoverage === "browserExcluded") issues.add("browserExcluded");
  return [...issues];
}

function ResourceGroups({ resources, id }: { resources: Resources & { read: NonNullable<Resources["read"]> }; id: string }) {
  const { t } = useI18n();
  const { read, selection } = resources;
  const requestedScroll = useRef<ResourceGroup | null>(null);
  const group = selection?.group;
  useEffect(() => {
    if (requestedScroll.current !== group) return;
    requestedScroll.current = null;
    const frame = requestAnimationFrame(() => document.getElementById(`${id}-${group}`)?.scrollIntoView({ block: "nearest" }));
    return () => cancelAnimationFrame(frame);
  }, [group, id]);
  const issues = samplingIssues(read);
  return <>
    {issues.length > 0 && <p className="asb-resource-note">{issues.map((issue) => resourceIssueText(issue, t)).join(" · ")}</p>}
    <ResourceOverview rows={read.groups} machine={read.machine} scopeIssues={issues} selected={group}
      detailId={id} onToggle={(next) => {
        requestedScroll.current = group === next ? null : next;
        resources.toggle(next);
      }} />
    {read.groups.map((row) => {
      const label = t("resources.details.for", { name: t(`resources.group.${row.group}`) });
      const detailId = `${id}-${row.group}`;
      return <Collapsible key={row.group} open={group === row.group} id={detailId} ariaLabel={label}>
        <div className="asb-usage-surface">
          <ModuleHeader title={label} />
          <ResourceProcessDetails details={resources.details?.group === row.group ? resources.details : null}
            requestedPage={selection?.group === row.group ? selection.page : null}
            loading={resources.detailsLoading} onPageChange={resources.setPage} />
        </div>
      </Collapsible>;
    })}
  </>;
}

export function ResourceUsagePage({ resources, active, visibility }: {
  resources: Resources; active: boolean; visibility: ReturnType<typeof useWorkspaceVisibility>;
}) {
  const { t } = useI18n();
  const id = useId();
  const [samplingOpen, setSamplingOpen] = useState(false);
  const { read, refreshing, initialLoading, resampling } = resources;
  const platform = read?.scope.platform;
  const samplingId = `${id}-sampling`;
  const error = visibility.failure
    ? t("resources.visibilityPaused", { detail: errorText(visibility.failure.reason, t) })
    : resources.error;
  const busy = refreshing || visibility.retrying;
  return <SettingsGroup className="asb-resource-usage" title={t("resources.overview")} busy={initialLoading}
    description={read && <div className="asb-resource-meta">
      <span>{t(resampling ? "resources.resampling" : "resources.sampledAt")}<Time iso={read.sampledAt} precision="second" /></span>
    </div>} actions={<>
      {platform && <CollapsibleTrigger open={samplingOpen} onOpenChange={setSamplingOpen} contentId={samplingId}
        label={t("resources.measurementNotes")} value={PLATFORM_NAMES[platform] ?? platform} />}
      <Button variant="secondary" size="compact" className="asb-resource-refresh" aria-busy={busy}
        disabled={initialLoading || busy || (!active && !visibility.failure)}
        onClick={visibility.failure ? visibility.retry : resources.refresh}>
        <ReloadIcon />{t(busy ? "usage.action.refreshing" : visibility.failure ? "resources.retryVisibility" : "usage.action.refresh")}
      </Button>
    </>}>
    {platform && <Collapsible id={samplingId} open={samplingOpen} ariaLabel={t("resources.measurementNotes")}>
      <ResourceSamplingDetails platform={platform} />
    </Collapsible>}
    {error && <p className="asb-warn-text asb-resource-error" role="alert">
      {error}{read && <> {t("resources.previousReading")}</>}
    </p>}
    {read ? <ResourceGroups resources={{ ...resources, read }} id={id} /> : initialLoading
      ? <div className="asb-resource-loading" role="status" aria-label={t("resources.loading")}>
        {GROUPS.map((item) => <span key={item} className="asb-skeleton asb-resource-row-skeleton" aria-hidden="true" />)}
      </div>
      : active && !error && <p className="asb-field-help">{t("resources.noReadings")}</p>}
  </SettingsGroup>;
}
