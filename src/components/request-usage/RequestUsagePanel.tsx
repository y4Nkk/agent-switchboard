import { useId } from "react";
import type { RequestUsageReport } from "../../api/client";
import { useI18n } from "../../i18n";
import type { useRequestUsage } from "../../pages/use-request-usage";
import { Button } from "../Button";
import { Pagination } from "../Pagination";
import { Time } from "../Time";
import { ModuleHeader } from "../WorkspaceHeader";
import { NativeTelemetrySetup } from "./NativeTelemetrySetup";
import { RequestUsageBreakdown } from "./RequestUsageBreakdown";
import { RequestUsageEmpty } from "./RequestUsageEmpty";
import { RequestUsageFilters } from "./RequestUsageFilters";
import { RequestUsageLatency } from "./RequestUsageLatency";
import { RequestUsageReadouts } from "./RequestUsageReadouts";
import { RequestUsageRows } from "./RequestUsageRows";

export function RequestUsagePanel({ performance }: { performance: ReturnType<typeof useRequestUsage> }) {
  const { t } = useI18n();
  const { active, report, error, loading, refresh, setGroupPage, setPage, showAll,
    query, model, setModel, updateFilters } = performance;
  return <div className="asb-request-usage asb-usage-stack">
    <div className="asb-request-usage-query">
      <NativeTelemetrySetup active={active} onApplied={refresh}>
        <Button size="compact" variant="secondary" aria-busy={loading} disabled={loading || !active} onClick={refresh}>
          {t(loading ? "usage.action.refreshing" : "usage.action.refresh")}
        </Button>
      </NativeTelemetrySetup>
      <div className="asb-request-usage-toolbar">
        <RequestUsageFilters query={query} model={model} onModelChange={setModel} onChange={updateFilters} />
        {report && <p className="asb-request-usage-status" role="status">
          <span>{t(error || loading ? "usagePerformance.previous" : "usagePerformance.updated")}
            <Time iso={new Date(report.generatedAtMs).toISOString()} mode="relative" /></span>
        </p>}
      </div>
      {error && <p className="asb-field-error" role="alert">{t("usagePerformance.readFailed")} {error}</p>}
    </div>
    {report && report.totalRecords > 0
      ? <RequestUsageContent report={report} onGroupPage={setGroupPage} onPage={setPage} />
      : (report || !error) && <div className="asb-usage-surface">
        <RequestUsageEmpty state={report ? "empty" : "loading"} onShowAll={showAll} />
        {report && <RequestUsageBreakdown report={report} />}
      </div>}
  </div>;
}

function RequestUsageContent({ report, onGroupPage, onPage }: {
  report: RequestUsageReport; onGroupPage: (page: number) => void; onPage: (page: number) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  return <div className="asb-request-usage-report asb-usage-surface">
    <section className="asb-request-usage-section" aria-labelledby={`${id}-overview`}>
      <ModuleHeader id={`${id}-overview`} title={t("usagePerformance.overview")} />
      <RequestUsageReadouts rows={report.operations} byScope />
      <RequestUsageLatency scopes={report.scopes} />
      <RequestUsageBreakdown report={report} />
    </section>
    <section className="asb-request-usage-section" aria-labelledby={`${id}-models`}>
      <ModuleHeader id={`${id}-models`} title={t("usagePerformance.view.models")} />
      <RequestUsageReadouts rows={report.groups} />
      <Pagination total={report.totalGroups} page={report.groupPage} pageSize={report.groupPageSize}
        onPageChange={onGroupPage} label={t("usagePerformance.groupPages")} />
    </section>
    <section className="asb-request-usage-section" aria-labelledby={`${id}-records`}>
      <ModuleHeader id={`${id}-records`} title={t("usagePerformance.view.requests")} />
      <RequestUsageRows report={report} onPage={onPage} />
    </section>
  </div>;
}
