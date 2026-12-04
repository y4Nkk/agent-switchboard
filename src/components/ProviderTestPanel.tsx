import { useId, useState } from "react";
import type { ProviderRequestTarget } from "../api/client";
import { usePanelSlideTransition } from "../app/usePanelSlideTransition";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { CloseIcon } from "./icons";
import { ProbeFeedback, useEndpointProbe } from "./EndpointProbe";
import { ProviderRequestPanel } from "./ProviderRequestPanel";
import { Tabs } from "./Tabs";

const TEST_MODES = ["connectivity", "request"] as const;
type TestMode = typeof TEST_MODES[number];

function ConnectivityTest({ url, active }: { url: string | null; active: boolean }) {
  const { t } = useI18n();
  const probe = useEndpointProbe(url, active);
  return <div className="asb-connectivity-test">
    <p className="asb-test-address">{url || t("providers.test.needUrl")}</p>
    <p className="asb-request-note">{t("providers.probe.note")}</p>
    <div><Button variant="secondary" disabled={!url || probe.busy} onClick={() => void probe.run()}>
      {probe.busy ? t("providers.test.probing") : t("providers.test.start")}
    </Button></div>
    <ProbeFeedback result={probe.result} error={probe.error} />
  </div>;
}

interface TestContentProps {
  name: string;
  url: string | null;
  target: ProviderRequestTarget | null;
}

export function ProviderTestPanel({ id, name, url, target, onClose }: TestContentProps & {
  id: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return <section id={id} className="asb-provider-tests" aria-label={t("providers.test.aria", { name })}>
    <header className="asb-provider-tests-heading">
      <h3 className="asb-section-title">{t("providers.test.title")}</h3>
      <Button variant="icon" aria-label={t("providers.test.collapseAria")} onClick={onClose}><CloseIcon /></Button>
    </header>
    <ProviderTestContent name={name} url={url} target={target} />
  </section>;
}

export function ProviderTestContent({ name, url, target, active = true, leaving = false }: TestContentProps & {
  active?: boolean; leaving?: boolean;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<TestMode>("connectivity");
  const transition = usePanelSlideTransition({ value: mode, order: TEST_MODES, active: active || leaving, onChange: setMode, resize: true });
  const scope = useId();
  return <>
    <Tabs value={mode} onChange={transition.select} scope={scope} label={t("providers.test.typeAria")} tabs={[
      { value: "connectivity", label: t("providers.test.connectivity"), controls: `${scope}-connectivity` },
      { value: "request", label: t("providers.test.liveRequest"), controls: `${scope}-request` },
    ]} />
    <div className="asb-slide-stage asb-provider-test-stage" ref={transition.stageRef}>
      {TEST_MODES.map((panel) => {
        const selected = active && mode === panel;
        const pane = transition.panelProps(panel);
        return <div key={panel} id={`${scope}-${panel}`} role="tabpanel" aria-labelledby={`${scope}-${panel}-tab`}
          {...pane}>
          {!pane.hidden && (panel === "connectivity" ? <ConnectivityTest url={url} active={selected} /> : target ?
            <ProviderRequestPanel target={target} name={name} active={selected} /> :
            <p className="asb-request-note">{t("providers.test.needFields")}</p>)}
        </div>;
      })}
    </div>
  </>;
}
