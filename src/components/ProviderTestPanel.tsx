import { useState } from "react";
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

interface Props {
  id: string;
  name: string;
  url: string | null;
  target: ProviderRequestTarget | null;
  onClose: () => void;
}

export function ProviderTestPanel({ id, name, url, target, onClose }: Props) {
  const { t } = useI18n();
  const [mode, setMode] = useState<TestMode>("connectivity");
  const transition = usePanelSlideTransition({ value: mode, order: TEST_MODES, active: true, onChange: setMode });
  const scope = `${id}-mode`;
  return <section id={id} className="asb-provider-tests" aria-label={t("providers.test.aria", { name })}>
    <header className="asb-provider-tests-heading">
      <h3 className="asb-section-title">{t("providers.test.title")}</h3>
      <Button variant="icon" aria-label={t("providers.test.collapseAria")} onClick={onClose}><CloseIcon /></Button>
    </header>
    <Tabs value={mode} onChange={transition.select} scope={scope} label={t("providers.test.typeAria")} tabs={[
      { value: "connectivity", label: t("providers.test.connectivity"), controls: `${scope}-connectivity` },
      { value: "request", label: t("providers.test.liveRequest"), controls: `${scope}-request` },
    ]} />
    <div className="asb-provider-test-stage" ref={transition.stageRef}>
      {TEST_MODES.map((panel) => {
        const selected = mode === panel;
        const leaving = transition.leaving === panel;
        const visible = selected || leaving;
        return <div key={panel} id={`${scope}-${panel}`} role="tabpanel" aria-labelledby={`${scope}-${panel}-tab`}
          ref={transition.panelRefs[panel]} hidden={!visible} inert={!selected} aria-hidden={!selected || undefined}
          data-provider-test-leaving={leaving || undefined}>
          {visible && (panel === "connectivity" ? <ConnectivityTest url={url} active={selected} /> : target ?
            <ProviderRequestPanel target={target} name={name} active={selected} /> :
            <p className="asb-request-note">{t("providers.test.needFields")}</p>)}
        </div>;
      })}
    </div>
  </section>;
}
