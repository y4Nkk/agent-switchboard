import type { ReactNode } from "react";
import { commandErrorText } from "../i18n/errors";
import {
  type RuntimeLogEntry,
} from "../api/client";
import { Pagination } from "../components/Pagination";
import { Table, type TableColumn } from "../components/Table";
import { Time } from "../components/Time";
import { SettingsGroup } from "../components/SettingsLayout";
import { ScrollTextIcon } from "../components/icons";
import { Button } from "../components/Button";
import { useI18n, type TFunction } from "../i18n";
import { RUNTIME_LOG_ACTION_LABELS } from "../lib/runtime-log-labels";
import { levelLabel, useRuntimeLogs } from "./use-runtime-logs";

function logColumns(t: TFunction): Array<TableColumn<RuntimeLogEntry>> {
  return [
    {
      key: "at",
      header: t("backup.col.time"),
      cellClassName: "asb-code",
      render: (entry) => <Time iso={entry.at} />,
    },
    {
      key: "level",
      header: t("backup.col.level"),
      render: (entry) => (
        <span className={`asb-runtime-log-level is-${entry.level}`}>{levelLabel(entry.level)}</span>
      ),
    },
    {
      key: "action",
      header: t("backup.col.event"),
      cellClassName: "asb-runtime-log-action",
      render: (entry) => t(RUNTIME_LOG_ACTION_LABELS[entry.action]),
    },
    {
      key: "errorCode",
      header: t("backup.col.errorCode"),
      cellClassName: "asb-code",
      render: (entry) => entry.errorCode ?? "—",
    },
    {
      key: "configurationPath",
      header: t("backup.col.configurationPath"),
      cellClassName: "asb-code",
      render: (entry) => entry.configurationPath ?? "—",
    },
  ];
}

/** Read-only view of the application's own bounded diagnostic event files.
 * The card groups the current entries with their recording and view controls. */
export function LogsPage({ logs, actions }: { logs: ReturnType<typeof useRuntimeLogs>; actions: ReactNode }) {
  const { t } = useI18n();
  const { read, setPage, filter, loading, error, folderError } = logs;

  const columns = logColumns(t);

  return (
    <SettingsGroup title={t("backup.logs.title")} actions={actions} description={read && read.total > read.visible
      ? t("backup.logs.coverage", { shown: read.visible, total: read.total }) : undefined}>
      {read && read.skipped > 0 && <p className="asb-warn-text" role="alert">{t("backup.logs.skipped", { count: read.skipped })}</p>}
      {error && (
        <p className="asb-runtime-log-notice" role="alert">
          {t("backup.logs.readError", { message: commandErrorText(error, t) })}
        </p>
      )}
      {folderError && (
        <p className="asb-runtime-log-notice" role="alert">
          {t("backup.logs.folderError", { message: commandErrorText(folderError, t) })}
        </p>
      )}
      {loading && !read?.entries.length ? (
        <div className="asb-runtime-log-skeleton" role="status" aria-label={t("backup.logs.loadingAria")}>
          {Array.from({ length: 20 }, (_, index) => (
            <span key={index} className="asb-skeleton asb-runtime-log-skeleton-row" />
          ))}
        </div>
      ) : !read?.visible ? (
        <div className="asb-empty-state asb-runtime-log-empty">
          <span className="asb-empty-state-icon" aria-hidden="true">
            <ScrollTextIcon />
          </span>
          <h3 className="asb-section-title">
            {filter === "all" ? t("backup.logs.empty") : t("backup.logs.emptyLevel", { level: levelLabel(filter) })}
          </h3>
          {filter !== "all" && <Button variant="secondary" onClick={() => logs.setFilter("all")}>{t("common.clearFilters")}</Button>}
        </div>
      ) : (
        <>
          <Table
            columns={columns}
            rows={read.entries}
            rowKey={(entry, index) => `${entry.at}-${entry.action}-${entry.errorCode ?? ""}-${index}`}
            ariaLabel={t("backup.logs.tableAria")}
            className="asb-runtime-log-table"
          />
          <Pagination
            total={read.visible}
            page={read.page}
            pageSize={read.pageSize}
            onPageChange={setPage}
            label={t("backup.logs.paginationAria")}
          />
        </>
      )}
    </SettingsGroup>
  );
}
