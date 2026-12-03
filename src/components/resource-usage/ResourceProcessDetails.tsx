import type { ResourceDetails } from "../../api/client";
import { useI18n } from "../../i18n";
import { Pagination } from "../Pagination";
import { ResourceMetric } from "./ResourceMetric";

interface Props {
  details: ResourceDetails | null;
  requestedPage: number | null;
  loading: boolean;
  onPageChange: (page: number) => void;
}

export function ResourceProcessDetails({ details, requestedPage, loading, onPageChange }: Props) {
  const { t } = useI18n();
  if (!details) return <p className="asb-field-help" role="status">
    {t(loading ? "resources.details.loading" : "resources.details.unavailable")}
  </p>;
  return <div className="asb-resource-details" data-resource-group={details.group} aria-busy={loading}>
    {details.rows.length ? <ul className="asb-resource-processes" aria-label={t("resources.details.aria")}>
      {details.rows.map((row) => <li key={row.key}>
        <div className="asb-resource-process-name"><strong>{row.name}</strong>
          <span>PID {row.pid} · {t(`resources.role.${row.role}`)} · {t(`resources.evidence.${row.evidence}`)}</span>
        </div>
        <div className="asb-resource-process-measure"><span>CPU</span><ResourceMetric metric={row.cpu} kind="cpu" /></div>
        <div className="asb-resource-process-measure"><span>{t("resources.column.memory")}</span>
          <ResourceMetric metric={row.residentBytes} kind="memory" /></div>
      </li>)}
    </ul>
      : <p className="asb-field-help">{t("resources.details.empty")}</p>}
    <p className="asb-resource-page-status asb-field-help" role="status">
      {requestedPage !== null && requestedPage !== details.page
        ? t(loading ? "resources.details.readingPage" : "resources.details.previousPage", {
          requested: requestedPage, current: details.page,
        }) : null}
    </p>
    <Pagination total={details.total} page={details.page} pageSize={details.pageSize}
      onPageChange={onPageChange} label={t("resources.details.pages")} />
  </div>;
}
