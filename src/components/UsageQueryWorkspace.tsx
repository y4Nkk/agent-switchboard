import { useId } from "react";
import type { ProviderConnectionOptions, UpstreamProtocol, UsageQuery } from "../api/client";
import { usePanelSlideTransition } from "../app/usePanelSlideTransition";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { SettingsGroup } from "./SettingsLayout";
import { WorkspaceSubpage } from "./WorkspaceSubpage";
import { Tabs } from "./Tabs";
import { Time } from "./Time";
import { UsageIcon } from "./icons";
import { useUnsavedChanges } from "./useUnsavedChanges";
import { UsageReadingsTable } from "./UsageReadingsTable";
import { DeclarativeFields, RefreshInterval, ScriptFields } from "./usage-query/UsageQueryFields";
import { canRun, useUsageQueryDraft, useUsageQueryExecution } from "./usage-query/useUsageQueryEditor";

const QUERY_MODES = ["declarative", "script"] as const;

export interface UsageQueryWorkspaceProps {
  active: boolean;
  value: UsageQuery | null;
  apiKey: string;
  authentication?: import("../api/shared").AuthenticationScheme | null;
  connection?: ProviderConnectionOptions | null;
  baseUrl: string | null;
  upstreamProtocol: UpstreamProtocol | null;
  busy: boolean;
  onSave: (next: UsageQuery | null) => Promise<boolean> | boolean;
  onClose: () => void;
}

export function UsageQueryWorkspace(props: UsageQueryWorkspaceProps) {
  const { t } = useI18n();
  const execution = useUsageQueryExecution(props);
  const editor = useUsageQueryDraft(props.value, execution.clearResult);
  const { draft, kind } = editor;
  const transition = usePanelSlideTransition({ value: kind, order: QUERY_MODES, active: props.active,
    onChange: editor.selectKind, capture: () => draft, resize: true });
  const declarative = transition.isLeaving("declarative") ? transition.snapshotFor("declarative") : draft;
  const script = transition.isLeaving("script") ? transition.snapshotFor("script") : draft;
  const disabled = props.busy || execution.querying || execution.saving;
  const leave = useUnsavedChanges(editor.dirty, disabled, { guardPageRoot: props.active });
  const scope = useId();
  return <WorkspaceSubpage layout="fixed-actions" className="asb-usage-editor" title={t("usage.query.title")} backLabel={t("usage.query.back")}
    busy={disabled} onBack={() => leave.request(props.onClose)} primary={
      <Tabs value={kind} onChange={transition.select} scope={scope} label={t("usage.query.modeAria")}
        tabs={[{ value: "declarative", label: t("usage.query.modeDeclarative"), disabled, controls: `${scope}-declarative-panel` },
          { value: "script", label: t("usage.query.modeScript"), disabled, controls: `${scope}-script-panel` }]} />}
    footer={<Button variant="primary" className="asb-editor-submit" disabled={disabled}
      onClick={() => void execution.save(draft)}>{execution.saving ? t("usage.query.saving") : t("usage.query.save")}</Button>}>
    <section className="asb-usage-workspace" aria-label={t("usage.query.title")} onKeyDown={(event) => {
      if (event.key === "Escape" && !event.defaultPrevented) leave.request(props.onClose);
    }}>
      <div className="asb-slide-stage asb-slide-stage-bounded" ref={transition.stageRef}>
        <div role="tabpanel" id={`${scope}-declarative-panel`}
          aria-labelledby={`${scope}-declarative-tab`} {...transition.panelProps("declarative")}>
          <DeclarativeFields value={declarative?.kind === "declarative" ? declarative : editor.declarative}
            disabled={disabled} onChange={editor.patchDeclarative} /></div>
        <div role="tabpanel" id={`${scope}-script-panel`}
          aria-labelledby={`${scope}-script-tab`} {...transition.panelProps("script")}>
          <ScriptFields source={script?.kind === "script" ? script.source : ""} disabled={disabled} onChange={editor.patchScript} /></div>
      </div>
      <RefreshInterval text={editor.intervalText} disabled={disabled} onChange={editor.setIntervalText} onCommit={editor.commitInterval} />
      <SettingsGroup title={t("usage.query.testTitle")}
        description={<span role="status">{execution.querying ? t("usage.query.querying") : canRun(draft) ? t("usage.query.ready") : t("usage.query.needConfig")}</span>}
        actions={<Button variant="secondary" className="asb-usage-run" disabled={disabled || !canRun(draft)}
          onClick={() => void execution.run(draft)}><UsageIcon />{execution.querying ? t("usage.query.running") : t("usage.query.run")}</Button>}>
        {execution.error && <p className="asb-warn-text" role="alert">{execution.error}</p>}
      </SettingsGroup>
      {execution.summary && <SettingsGroup title={t("usage.query.resultTitle")}
        description={<Time iso={execution.summary.at} />}>
        <UsageReadingsTable readings={execution.summary.readings} ariaLabel={t("usage.query.readingsAria")} />
      </SettingsGroup>}
    </section>{leave.confirmation}
  </WorkspaceSubpage>;
}
