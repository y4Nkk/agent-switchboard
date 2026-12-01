import { useMemo, useState } from "react";
import type { ProviderRequestTarget } from "../../api/client";
import type { ProviderDiagnosticsReport } from "../../api/provider-diagnostics";
import { usePanelSlideTransition } from "../../app/usePanelSlideTransition";
import { useI18n } from "../../i18n";
import { AppDialog } from "../AppDialog";
import { Button } from "../Button";
import { ProbeFeedback, useEndpointProbe } from "../EndpointProbe";
import { ProviderRequestPanel } from "../ProviderRequestPanel";
import { SettingsGroup } from "../SettingsLayout";
import { Tabs } from "../Tabs";
import { ProviderDiagnosticReport } from "./ProviderDiagnosticReport";
import { ProviderRepairConfirmation, ProviderRepairPane } from "./ProviderRepairPane";
import { useProviderDiagnosis } from "./use-provider-diagnosis";
import { useProviderRepair } from "./use-provider-repair";
import "../../styles/base/provider-diagnostics.css";

const DIAGNOSIS_VIEWS = ["local", "network"] as const;
type DiagnosisView = typeof DIAGNOSIS_VIEWS[number];
const SCOPE = "provider-doctor";

function NetworkChecks({ report, active }: { report: ProviderDiagnosticsReport; active: boolean }) {
  const { t } = useI18n();
  const probe = useEndpointProbe(report.endpoint, active);
  const target = useMemo<ProviderRequestTarget>(() => ({ kind: "saved", profileId: report.profileId }), [report.profileId]);
  return <div className="asb-doctor-network">
    <SettingsGroup title={t("doctor.network")} description={report.official ? t("doctor.officialTest") : <>
      <span>{t("doctor.networkNote")}</span>{report.endpoint && <code>{report.endpoint}</code>}
    </>} actions={!report.official && report.endpoint && <Button variant="secondary" disabled={probe.busy}
      onClick={() => void probe.run()}>{t("doctor.connectivity")}</Button>}>
      {!report.official && (probe.result || probe.error) && <ProbeFeedback result={probe.result} error={probe.error} />}
    </SettingsGroup>
    {!report.official && <ProviderRequestPanel target={target} name={report.profileName} active={active} />}
  </div>;
}

export function ProviderDiagnosticsDialog({ profileId, name, onClose }: {
  profileId: string; name: string; onClose: () => void;
}) {
  const { t } = useI18n();
  const [view, setView] = useState<DiagnosisView>("local");
  const transition = usePanelSlideTransition({ value: view, order: DIAGNOSIS_VIEWS, active: true, onChange: setView });
  const diagnosis = useProviderDiagnosis(profileId);
  const repair = useProviderRepair(profileId, diagnosis.refresh);
  const busy = diagnosis.busy || repair.busy;
  const refresh = <Button variant="secondary" disabled={busy || !!repair.pending}
    onClick={() => void diagnosis.refresh()}>{t("doctor.refresh")}</Button>;
  return <AppDialog title={`${name} · ${t("doctor.title")}`} busy={repair.busy} onClose={onClose} wide
    footer={view === "local" && !!repair.pending && <ProviderRepairConfirmation repair={repair} disabled={busy} />}>
    <div className="asb-doctor-toolbar">
      <Tabs value={view} onChange={transition.select} scope={SCOPE} label={t("doctor.tabs")} tabs={[
        { value: "local", label: t("doctor.local"), controls: `${SCOPE}-local`, disabled: repair.busy || !!repair.pending },
        { value: "network", label: t("doctor.network"), controls: `${SCOPE}-network`, disabled: busy || !!repair.pending || !diagnosis.report },
      ]} />
      {view === "local" && !diagnosis.report && refresh}
    </div>
    {diagnosis.busy && <p role="status">{t("doctor.loading")}</p>}
    {diagnosis.error && <p className="asb-warn-text" role="alert">{diagnosis.error}</p>}
    <div className="asb-provider-test-stage" ref={transition.stageRef}>
      {DIAGNOSIS_VIEWS.map((panel) => {
        const selected = view === panel;
        const leaving = transition.leaving === panel;
        const visible = selected || leaving;
        return <div key={panel} id={`${SCOPE}-${panel}`} role="tabpanel" aria-labelledby={`${SCOPE}-${panel}-tab`}
          ref={transition.panelRefs[panel]} hidden={!visible} inert={!selected} aria-hidden={!selected || undefined}
          data-provider-test-leaving={leaving || undefined}>
          {panel === "local" ? <div className="asb-doctor-local">
            {diagnosis.report && <ProviderDiagnosticReport report={diagnosis.report} actions={refresh} />}
            <ProviderRepairPane repair={repair} canRepair={diagnosis.report?.canRepair ?? false} disabled={busy} />
          </div> : visible && diagnosis.report && <NetworkChecks report={diagnosis.report} active={selected} />}
        </div>;
      })}
    </div>
  </AppDialog>;
}
