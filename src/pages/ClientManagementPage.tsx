import { useState } from "react";
import type { AppKind } from "../api/client";
import { usePanelSlideTransition } from "../app/usePanelSlideTransition";
import { useWorkspaceVisibility } from "../hooks/use-workspace-visibility";
import { useI18n } from "../i18n";
import { ClientLabel } from "../components/ClientLogo";
import { ModuleHeader } from "../components/WorkspaceHeader";
import { SettingsLayout } from "../components/SettingsLayout";
import { Tabs } from "../components/Tabs";
import { IntegrationPane } from "../components/claude-management/IntegrationPane";
import { useClaudeOperations } from "../components/claude-management/operations";
import { ProjectPlansPane } from "../components/codex-management/ProjectPlansPane";
import { useCodexOperations } from "../components/codex-management/operations";
import { ClientSoftwarePanel } from "../components/client-software/ClientSoftwarePanel";
import { useClientSoftware } from "../components/client-software/useClientSoftware";

const CLIENTS = ["codex", "claude"] as const;

interface ClientManagementPageProps {
  onChanged: () => void;
  active: boolean;
}

/** Only client-specific tools without another workspace owner belong here. */
export function ClientManagementPage({ onChanged, active }: ClientManagementPageProps) {
  const { t } = useI18n();
  const [client, setClient] = useState<AppKind>("codex");
  const codex = useCodexOperations(onChanged);
  const claude = useClaudeOperations(onChanged);
  const { visible } = useWorkspaceVisibility(active);
  const software = useClientSoftware(visible);
  const transition = usePanelSlideTransition({ value: client, order: CLIENTS, active: visible, onChange: setClient });
  const disabled = (client === "codex" ? codex : claude).busy;

  return (
    <section className="asb-panel asb-client-management-page" aria-label={t("clientConfig.tools.title")} data-client={client}>
      <ModuleHeader
        title={t("clientConfig.tools.title")}
        primary={
          <Tabs scope="client-management-client" label={t("clientConfig.tools.clientLabel")} value={client} onChange={transition.select}
            tabs={CLIENTS.map((value) => ({ value, label: <ClientLabel app={value} />,
              controls: `client-management-${value}-panel`, disabled }))} />
        }
      />
      <div className="asb-slide-stage" ref={transition.stageRef}>
        {CLIENTS.map((value) => {
          const selected = active && client === value;
          const operations = value === "codex" ? codex : claude;
          return <SettingsLayout key={value} className="asb-client-management-content" {...transition.panelProps(value)}
            id={`client-management-${value}-panel`} role="tabpanel" aria-labelledby={`client-management-client-${value}-tab`}>
            <ClientSoftwarePanel client={value} active={selected} software={software} />
            {operations.error && <p role="alert" className="asb-field-error">{operations.error}</p>}
            {operations.notice && <p role="status" className="asb-scope-note">{operations.notice}</p>}
            {value === "codex" ? <ProjectPlansPane operations={codex} active={selected} />
              : <IntegrationPane operations={claude} active={selected} />}
          </SettingsLayout>;
        })}
      </div>
    </section>
  );
}
