import { useId } from "react";
import type { RequestUsageQuery, RequestUsageRange } from "../../api/client";
import { useI18n } from "../../i18n";
import { clientName } from "../../lib/client-name";
import { RadioOption } from "../RadioOption";
import { SearchInput } from "../SearchInput";
import { Select } from "../Select";

const RANGES: RequestUsageRange[] = ["last15Minutes", "lastHour", "last24Hours", "last7Days", "last30Days", "all"];
const CLIENTS = [null, "codex", "claude"] as const;
export function RequestUsageFilters({ query, model, onModelChange, onChange }: {
  query: RequestUsageQuery;
  model: string;
  onModelChange: (value: string) => void;
  onChange: (patch: Partial<Pick<RequestUsageQuery, "range" | "app">>) => void;
}) {
  const { t } = useI18n();
  const clientFilter = useId();
  return <div className="asb-request-usage-controls">
    <Select value={query.range} ariaLabel={t("usagePerformance.range")}
      options={RANGES.map((range) => ({ value: range, label: t(`usagePerformance.range.${range}`) }))}
      onChange={(range) => onChange({ range: range as RequestUsageRange })} />
    <div className="asb-segments" role="radiogroup" aria-label={t("usagePerformance.client")}>
      {CLIENTS.map((app) => <RadioOption key={app ?? "all"} name={clientFilter}
        checked={query.app === app} disabled={false} label={app ? clientName(app) : t("usagePerformance.allClients")}
        onChange={() => onChange({ app })} />)}
    </div>
    <SearchInput value={model} maxLength={512} placeholder={t("usagePerformance.modelFilter")}
      ariaLabel={t("usagePerformance.modelFilter")} onChange={onModelChange} />
  </div>;
}
