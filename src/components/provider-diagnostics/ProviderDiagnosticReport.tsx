import { useState, type ReactNode } from "react";
import type { ProviderDiagnosticCheck, ProviderDiagnosticsReport } from "../../api/provider-diagnostics";
import { useI18n } from "../../i18n";
import { localizedMessageText } from "../../i18n/errors";
import { CollapsibleSection } from "../Collapsible";
import { Table, type TableColumn } from "../Table";
import { SettingsGroup } from "../SettingsLayout";

const CHECK_ORDER: Record<ProviderDiagnosticCheck["status"], number> = { error: 0, warning: 1, unknown: 2, pass: 3 };

function CheckTable({ rows, label }: { rows: ProviderDiagnosticCheck[]; label: string }) {
  const { t } = useI18n();
  const columns: Array<TableColumn<ProviderDiagnosticCheck>> = [
    { key: "category", header: t("doctor.column.check"), render: (check) => t(`doctor.${check.category}`) },
    {
      key: "status", header: t("doctor.column.status"),
      render: (check) => <span className="asb-doctor-status" data-status={check.status}>{t(`doctor.${check.status}`)}</span>,
    },
    {
      key: "message", header: t("doctor.column.conclusion"),
      render: (check) => <div className="asb-doctor-check-result">
        <span>{localizedMessageText(check.message, t)}</span>
        {check.suggestion && <span className="asb-scope-note">{localizedMessageText(check.suggestion, t)}</span>}
      </div>,
    },
  ];
  return <Table columns={columns} rows={rows} rowKey={(check, index) => `${check.category}-${index}`}
    ariaLabel={label} className="asb-doctor-checks-table" />;
}

export function ProviderDiagnosticReport({ report, actions }: { report: ProviderDiagnosticsReport; actions: ReactNode }) {
  const { t } = useI18n();
  const [passedOpen, setPassedOpen] = useState(false);
  const attention = report.checks.filter((check) => check.status !== "pass")
    .sort((a, b) => CHECK_ORDER[a.status] - CHECK_ORDER[b.status]);
  const passed = report.checks.filter((check) => check.status === "pass");
  return <SettingsGroup title={t("doctor.local")} description={t("doctor.localNote")} actions={actions}>
    {attention.length > 0 ? <CheckTable rows={attention} label={t("doctor.local")} />
      : <p className="asb-empty">{t(passed.length > 0 ? "doctor.localPassed" : "doctor.localEmpty")}</p>}
    {passed.length > 0 && <CollapsibleSection label={t("doctor.passedChecks")} value={passed.length}
      open={passedOpen} onOpenChange={setPassedOpen} quiet>
      <CheckTable rows={passed} label={t("doctor.passedChecks")} />
    </CollapsibleSection>}
  </SettingsGroup>;
}
