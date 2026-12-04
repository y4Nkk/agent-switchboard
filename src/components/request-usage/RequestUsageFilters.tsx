import type { RequestUsageQuery, RequestUsageRange } from "../../api/client";
import { useI18n } from "../../i18n";
import { ClientFilter } from "../ClientFilter";
import { SearchInput } from "../SearchInput";
import { Select } from "../Select";

const RANGES: RequestUsageRange[] = ["last15Minutes", "lastHour", "last24Hours", "last7Days", "last30Days", "all"];
export function RequestUsageFilters({ query, model, onModelChange, onChange }: {
  query: RequestUsageQuery;
  model: string;
  onModelChange: (value: string) => void;
  onChange: (patch: Partial<Pick<RequestUsageQuery, "range" | "app">>) => void;
}) {
  const { t } = useI18n();
  return <div className="asb-request-usage-controls">
    <Select value={query.range} ariaLabel={t("usagePerformance.range")}
      options={RANGES.map((range) => ({ value: range, label: t(`usagePerformance.range.${range}`) }))}
      onChange={(range) => onChange({ range: range as RequestUsageRange })} />
    <ClientFilter value={query.app ?? "all"} label={t("usagePerformance.client")}
      allLabel={t("usagePerformance.allClients")} onChange={(app) => onChange({ app: app === "all" ? null : app })} />
    <SearchInput value={model} maxLength={512} placeholder={t("usagePerformance.modelFilter")}
      ariaLabel={t("usagePerformance.modelFilter")} onChange={onModelChange} />
  </div>;
}
