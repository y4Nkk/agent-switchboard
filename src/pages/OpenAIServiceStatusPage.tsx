import { useId, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { OpenAIIncident } from "../api/client";
import { Button } from "../components/Button";
import { Collapsible, CollapsibleChevron, CollapsibleSection } from "../components/Collapsible";
import { ChevronLeftIcon, ChevronRightIcon } from "../components/icons";
import { OpenAIServiceGroups, ServiceStatusLabel } from "../components/OpenAIServiceGroups";
import { OpenAIServiceStatusArt } from "../components/OpenAIServiceStatusArt";
import type { StatusTone } from "../components/StatusDot";
import { Time } from "../components/Time";
import { Tooltip } from "../components/Tooltip";
import { ModuleHeader } from "../components/WorkspaceHeader";
import { useI18n } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { useMessageState } from "../i18n/use-message-state";
import { overallCondition, serviceConditions } from "../lib/openai-service-status";
import { isBrowserDevelopment } from "../lib/runtime";
import type { useOpenAIServiceStatus } from "./use-openai-service-status";

const OFFICIAL_STATUS_URL = "https://status.openai.com/";
const OFFICIAL_HISTORY_URL = `${OFFICIAL_STATUS_URL}history`;
type StatusLabel = [tone: StatusTone, label: MessageKey];
type ServiceStatus = ReturnType<typeof useOpenAIServiceStatus>;

const incidentStates = new Map<string, StatusLabel>([
  ["investigating", ["warning", "usage.serviceStatus.investigating"]],
  ["identified", ["warning", "usage.serviceStatus.identified"]],
  ["monitoring", ["warning", "usage.serviceStatus.monitoring"]],
  ["resolved", ["success", "usage.serviceStatus.resolved"]],
  ["postmortem", ["success", "usage.serviceStatus.postmortem"]],
]);

function ReadFeedback({ checkedAt, error, loading }: { checkedAt?: string; error: string | null; loading: boolean }) {
  const { t } = useI18n();
  return <>
    {checkedAt && <p className="asb-usage-stat-detail" role="status">
      {t(error ? "usage.serviceStatus.previous" : "usage.serviceStatus.checked")} <Time iso={checkedAt} />
    </p>}
    {!checkedAt && (loading || !error) && <p className="asb-usage-stat-detail" role="status">
      {t("usage.serviceStatus.loading")}
    </p>}
    {error && <p className="asb-warn-text asb-service-status-error" role="alert">{error}</p>}
  </>;
}

function Incident({ incident }: { incident: OpenAIIncident }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const state = incidentStates.get(incident.status);
  return <li>
    <CollapsibleSection quiet open={open} onOpenChange={setOpen} label={incident.name} value={
      <span className="asb-service-status-incident-meta">
        <ServiceStatusLabel tone={state?.[0] ?? "neutral"} label={state ? t(state[1]) : incident.status} />
        <Time iso={incident.updatedAt} />
      </span>
    }>
      {incident.updates.length ? <ol className="asb-service-status-list">
        {incident.updates.map((update) => <li key={update.id} className="asb-service-status-update">
          <Time iso={update.createdAt} />
          <p>{update.body}</p>
        </li>)}
      </ol> : <p className="asb-usage-stat-detail">{t("usage.serviceStatus.noUpdates")}</p>}
    </CollapsibleSection>
  </li>;
}

function incidentOrder(incident: OpenAIIncident) {
  return incident.status === "resolved" || incident.status === "postmortem" ? 1 : 0;
}

function OfficialStatusLink({ history = false }: { history?: boolean }) {
  const { t } = useI18n();
  const [linkError, setLinkError] = useMessageState();
  const openOfficial = () => {
    setLinkError(null);
    const url = history ? OFFICIAL_HISTORY_URL : OFFICIAL_STATUS_URL;
    if (isBrowserDevelopment) window.open(url, "_blank", "noopener,noreferrer");
    else void openUrl(url).catch(setLinkError);
  };
  return <div className="asb-service-status-source">
    <Button size="compact" variant="secondary" onClick={openOfficial}>
      {t(history ? "usage.serviceStatus.openHistory" : "usage.serviceStatus.openOfficial")}
    </Button>
    {linkError && <p className="asb-warn-text asb-service-status-error" role="alert">{linkError}</p>}
  </div>;
}

function ServiceOverview({ summary }: { summary: ServiceStatus["summary"] }) {
  const { t } = useI18n();
  const heading = useId();
  const overview = summary.snapshot?.data;
  const condition = overview ? overallCondition(overview.items) : "unknown";
  const incidentCount = overview?.activeIncidents ?? 0;
  const incidentOnly = condition === "operational" && incidentCount > 0;
  const { tone, label } = serviceConditions[condition];
  const notice = incidentCount === 1 ? t("usage.serviceStatus.activeIncident")
    : incidentCount > 1 ? t("usage.serviceStatus.activeIncidents", { count: incidentCount }) : null;
  const overviewTone = incidentOnly ? "warning" : tone;

  return <section className="asb-usage-surface asb-service-status-overview" data-tone={overviewTone} aria-labelledby={heading}>
    <OpenAIServiceStatusArt tone={overviewTone} />
    <ModuleHeader id={heading} title={t("usage.serviceStatus.overview")} />
    <div className="asb-service-status-overview-line">
      {(overview || summary.error) && <strong className="asb-service-status-overall">
        <ServiceStatusLabel tone={overviewTone} label={incidentOnly && notice ? notice : t(label)} />
      </strong>}
      <OfficialStatusLink />
    </div>
    {notice && !incidentOnly && <p className="asb-usage-stat-detail">{notice}</p>}
    <ReadFeedback checkedAt={summary.snapshot?.checkedAt} error={summary.error} loading={summary.loading} />
  </section>;
}

function ServiceHistoryRange({ status }: { status: ServiceStatus }) {
  const { t, language } = useI18n();
  const earlier = t("usage.serviceStatus.earlierPeriod");
  const later = t("usage.serviceStatus.laterPeriod");
  const format = new Intl.DateTimeFormat(language, { year: "numeric", month: "short", day: "numeric" });
  return <nav className="asb-service-status-period" aria-label={t("usage.serviceStatus.historyPeriod")}>
    <Tooltip label={earlier}><Button variant="icon" size="compact" disabled={!status.canGoEarlier}
      aria-label={earlier} onClick={status.onEarlier}><ChevronLeftIcon /></Button></Tooltip>
    <span className="asb-service-status-period-label" role="status">{format.formatRange(status.period.start, status.period.end)}</span>
    <Tooltip label={later}><Button variant="icon" size="compact" disabled={!status.canGoLater}
      aria-label={later} onClick={status.onLater}><ChevronRightIcon /></Button></Tooltip>
  </nav>;
}

function ServiceIncidentHistory({ incidents }: { incidents: ServiceStatus["incidents"] }) {
  const { t } = useI18n();
  const heading = useId();
  const orderedIncidents = incidents.snapshot?.data.slice().sort((left, right) =>
    incidentOrder(left) - incidentOrder(right) || Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
  return <section className="asb-usage-surface" aria-labelledby={heading}>
    <ModuleHeader id={heading} title={t("usage.serviceStatus.incidents")} primaryActions={<OfficialStatusLink history />} />
    <ReadFeedback checkedAt={incidents.snapshot?.checkedAt} error={incidents.error} loading={incidents.loading} />
    {orderedIncidents && (orderedIncidents.length ? <ul className="asb-service-status-list">
      {orderedIncidents.map((incident) => <Incident key={incident.id} incident={incident} />)}
    </ul> : <p className="asb-usage-stat-detail">{t("usage.serviceStatus.noIncidents")}</p>)}
  </section>;
}

export function OpenAIServiceStatusPage({ status }: { status: ServiceStatus }) {
  const { t } = useI18n();
  const systemHeading = useId();
  const incidentBody = useId();
  const [historyOpen, setHistoryOpen] = useState(false);
  const { summary, history, incidents, period } = status;
  const overview = summary.snapshot?.data;
  return <div className="asb-usage-stack">
    <ServiceOverview summary={summary} />
    <section className="asb-usage-surface" aria-labelledby={systemHeading}>
      <ModuleHeader id={systemHeading} title={t("usage.serviceStatus.system")} primary={<ServiceHistoryRange status={status} />} />
      <ReadFeedback checkedAt={history.snapshot?.checkedAt} error={history.error} loading={history.loading} />
      {overview && <OpenAIServiceGroups items={overview.items} period={period} history={history.snapshot?.data ?? null} />}
    </section>
    <div className="asb-service-status-history-action">
      <Button variant="secondary" aria-expanded={historyOpen} aria-controls={historyOpen ? incidentBody : undefined}
        onClick={() => setHistoryOpen(!historyOpen)}>
        {t("usage.serviceStatus.viewHistory")}<CollapsibleChevron open={historyOpen} />
      </Button>
    </div>
    <Collapsible id={incidentBody} open={historyOpen}>
      <ServiceIncidentHistory incidents={incidents} />
    </Collapsible>
  </div>;
}
