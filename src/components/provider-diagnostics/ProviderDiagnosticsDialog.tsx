import { useId, useMemo, useRef, useState } from "react";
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

const DIAGNOSIS_VIEWS = ["local", "network", "repair"] as const;
type DiagnosisView = typeof DIAGNOSIS_VIEWS[number];
const VIEW_LABELS = { local: "doctor.local", network: "doctor.network", repair: "doctor.repairTab" } as const;

function NetworkChecks({ report, active }: { report: ProviderDiagnosticsReport; active: boolean }) {
  const { t } = useI18n();
  const probe = useEndpointProbe(report.endpoint, active);
  const target = useMemo<ProviderRequestTarget>(() => ({ kind: "saved", profileId: report.profileId }), [report.profileId]);
  return <div className="asb-doctor-network">
    <SettingsGroup title={t("doctor.endpoint")} description={report.official ? t("doctor.officialTest") : <>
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
  const scope = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<DiagnosisView>("local");
  const transition = usePanelSlideTransition({ value: view, order: DIAGNOSIS_VIEWS, active: true, onChange: (next) => {
    setView(next);
    if (viewport.current) viewport.current.scrollTop = 0;
  } });
  const diagnosis = useProviderDiagnosis(profileId);
  const repair = useProviderRepair(profileId, diagnosis.refresh);
  const busy = diagnosis.busy || repair.busy;
  const switchBlocked = repair.busy || repair.pending !== null;
  const refresh = <Button variant="secondary" disabled={busy || switchBlocked}
    onClick={() => void diagnosis.refresh()}>{t("doctor.refresh")}</Button>;
  return <AppDialog title={`${name} · ${t("doctor.title")}`} busy={repair.busy} onClose={onClose} wide bodyViewportRef={viewport}
    navigation={<Tabs value={view} onChange={transition.select} scope={scope} label={t("doctor.tabs")}
      tabs={DIAGNOSIS_VIEWS.map((value) => ({
        value,
        label: t(VIEW_LABELS[value]),
        controls: `${scope}-${value}`,
        disabled: value !== view && (switchBlocked || (value !== "local" && !diagnosis.report)),
      }))} />}
    footer={view === "repair" && !!repair.pending && <ProviderRepairConfirmation repair={repair} disabled={busy} />}>
    {diagnosis.busy && <p role="status">{t("doctor.loading")}</p>}
    {diagnosis.error && <p className="asb-warn-text" role="alert">{diagnosis.error}</p>}
    <div className="asb-provider-test-stage" ref={transition.stageRef}>
      {DIAGNOSIS_VIEWS.map((panel) => {
        const selected = view === panel;
        const leaving = transition.leaving === panel;
        const visible = selected || leaving;
        return <div key={panel} id={`${scope}-${panel}`} role="tabpanel" aria-labelledby={`${scope}-${panel}-tab`}
          ref={transition.panelRefs[panel]} hidden={!visible} inert={!selected} aria-hidden={!selected || undefined}
          tabIndex={selected ? 0 : undefined}
          data-provider-test-leaving={leaving || undefined}>
          {panel === "local" && (diagnosis.report
            ? <ProviderDiagnosticReport report={diagnosis.report} actions={refresh} />
            : <SettingsGroup title={t("doctor.local")} actions={refresh} busy={diagnosis.busy} />)}
          {panel === "network" && visible && diagnosis.report && <NetworkChecks report={diagnosis.report} active={selected} />}
          {panel === "repair" && <ProviderRepairPane repair={repair} canRepair={diagnosis.report?.canRepair ?? false} disabled={busy} />}
        </div>;
      })}
    </div>
  </AppDialog>;
}
