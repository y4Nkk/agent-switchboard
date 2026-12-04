import { Button } from "../components/Button";
import { ClientLabel } from "../components/ClientLogo";
import { Tabs } from "../components/Tabs";
import { Time } from "../components/Time";
import { WorkspaceHeader } from "../components/WorkspaceHeader";
import { useI18n } from "../i18n";
import type { useModelUsageReport } from "../pages/use-model-usage-report";
import type { useOpenAIServiceStatus } from "../pages/use-openai-service-status";
import { USAGE_SECTIONS, type UsageSection } from "./navigation";

interface Props {
  id: string;
  section: UsageSection;
  onSectionChange: (section: UsageSection) => void;
  usage: ReturnType<typeof useModelUsageReport>;
  consumptionActive: boolean;
  serviceStatus: Pick<ReturnType<typeof useOpenAIServiceStatus>, "loading" | "refresh">;
  onOpenHistory: () => void;
}

export function UsageWorkspaceHeader({ id, section, onSectionChange, usage, consumptionActive, serviceStatus, onOpenHistory }: Props) {
  const { t } = useI18n();
  const consumption = section === "consumption";
  const current = usage.read?.report;
  const previous = usage.loading || usage.error || usage.read?.freshness === "cached";
  const status = current ? <>{t(previous ? "usage.status.snapshot" : "usage.status.current")}<Time iso={current.generatedAt} /></>
    : !usage.loading ? t("usage.status.noSummary") : null;
  return <WorkspaceHeader title={t("nav.page.usage")} primary={
    <Tabs value={section} onChange={onSectionChange} scope={id} label={t("usage.tabs.aria")}
      tabs={USAGE_SECTIONS.map((tab) => {
        const label = t(tab.labelKey);
        return {
          value: tab.value,
          label: tab.value === "quota" || tab.value === "radar" ? <ClientLabel app="codex" label={label} /> : label,
          controls: `${id}-${tab.value}-panel`,
        };
      })} />
  } primaryActions={consumption ? <Button variant="secondary" aria-busy={usage.loading}
    disabled={usage.loading || !consumptionActive} onClick={usage.refresh}>
    {t(usage.loading ? "usage.action.refreshing" : "usage.action.refresh")}
  </Button> : section === "radar" ? <Button variant="ghost" onClick={onOpenHistory}>
    {t("usage.radar.history")}
  </Button> : section === "serviceStatus" ? <Button variant="secondary" aria-busy={serviceStatus.loading}
    disabled={serviceStatus.loading} onClick={serviceStatus.refresh}>
    {t(serviceStatus.loading ? "usage.action.refreshing" : "usage.action.refresh")}
  </Button> : null} secondary={consumption && status && <p className="asb-header-status" role="status">{status}</p>} />;
}
