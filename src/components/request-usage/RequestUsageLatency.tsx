import type { RequestUsageScopeTotals } from "../../api/client";
import { useI18n } from "../../i18n";
import { LatencyHistogram } from "../charts/LatencyHistogram";

type Distribution = "durationDistribution" | "firstTokenDistribution";

export function RequestUsageLatency({ scopes }: { scopes: RequestUsageScopeTotals[] }) {
  const { t } = useI18n();
  const series = (field: Distribution) => scopes.map((source) => ({
    id: source.scope,
    label: t(`usagePerformance.scope.${source.scope}`),
    color: source.scope === "generation" ? "var(--asb-action)" : "var(--asb-claude)",
    bins: source[field],
  }));
  const empty = t("usagePerformance.noSamples");
  return <div className="asb-request-visual-grid">
    <LatencyHistogram title={t("usagePerformance.durationDistribution")} series={series("durationDistribution")} empty={empty} />
    <LatencyHistogram title={t("usagePerformance.firstTokenDistribution")} series={series("firstTokenDistribution")} empty={empty} />
  </div>;
}
