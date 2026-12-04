import { useId, useRef, useState } from "react";
import { inspectClientConfigurationSources, pickDirectory, type AppKind, type CommandError,
  type ConfigurationObservation, type ConfigurationSources } from "../api/client";
import { useI18n, type TFunction } from "../i18n";
import { catalogText, commandErrorText } from "../i18n/errors";
import { ActionMenu } from "./ActionMenu";
import { AppDialog } from "./AppDialog";
import { Button } from "./Button";
import { ClientLabel } from "./ClientLogo";
import { CollapsibleSection } from "./Collapsible";
import { FactList } from "./FactList";
import { SettingsGroup } from "./SettingsLayout";
import { Tabs } from "./Tabs";
import { usePanelSlideTransition } from "../app/usePanelSlideTransition";

export function useClientConfigurationSources(app: AppKind) {
  const [report, setReport] = useState<ConfigurationSources | null>(null);
  const [directory, setDirectory] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CommandError | null>(null);
  const request = useRef(false);
  const run = async (chooseDirectory: boolean, userScope: boolean) => {
    if (request.current) return;
    request.current = true;
    setBusy(true);
    setError(null);
    try {
      const next = chooseDirectory ? await pickDirectory() : userScope ? null : directory;
      if (chooseDirectory && next === null) return;
      setDirectory(next);
      setReport(null);
      const inspected = await inspectClientConfigurationSources(app, next);
      setDirectory(inspected.directory);
      setReport(inspected);
    } catch (caught) {
      setError(caught as CommandError);
    } finally {
      request.current = false;
      setBusy(false);
    }
  };
  return { directory, report, busy, error, check: () => void run(false, false),
    choose: () => void run(true, false), showUser: () => void run(false, true) };
}

type SourceState = ReturnType<typeof useClientConfigurationSources>;

function sourceLabel(category: "layer" | "state", value: string, t: TFunction): string {
  const key = `clientConfig.sources.${category}.${value}`;
  const translated = catalogText(key, t);
  return translated === key ? value : translated;
}

function Observations({ rows }: { rows: ConfigurationObservation[] }) {
  return <FactList rows={rows.map(({ key, value, source }) => ({
    label: <code>{key}</code>,
    value: <><code className="asb-fact-code">{value}</code>{source && <small>{source}</small>}</>,
  }))} />;
}

function SourceLayers({ app, report }: { app: AppKind; report: ConfigurationSources }) {
  const { t } = useI18n();
  return <SettingsGroup title={t("clientConfig.sources.layers")}
    description={t(app === "codex" ? "clientConfig.sources.codexHelp" : "clientConfig.sources.claudeHelp")}>
    {report.installation && <p className="asb-field-help">
      <code>{report.installation}</code>{report.version && <> · {report.version}</>}
    </p>}
    {report.sources.length > 0 ? <ul className="asb-client-source-list" role="list">
      {report.sources.map(({ label, path, state }, index) => <li key={JSON.stringify([label, path, index])}>
        <span>{sourceLabel("layer", label, t)}</span>
        <span className="asb-client-source-state" data-state={state}>{sourceLabel("state", state, t)}</span>
        {path && <code>{path}</code>}
      </li>)}
    </ul> : <p className="asb-empty">{t("clientConfig.sources.emptyLayers")}</p>}
    {report.windowsSandbox && <p className="asb-field-help">{t("clientConfig.sources.windowsSandbox", {
      state: catalogText(`clientConfig.sources.sandbox.${report.windowsSandbox}`, t),
    })}</p>}
  </SettingsGroup>;
}

function SourceValues({ app, report }: { app: AppKind; report: ConfigurationSources }) {
  const { t } = useI18n();
  const [requirementsOpen, setRequirementsOpen] = useState(false);
  return <SettingsGroup className="asb-client-source-values"
    title={t(app === "codex" ? "clientConfig.sources.merged" : "clientConfig.sources.valuesOnDisk")}>
    {report.values.length > 0 ? <Observations rows={report.values} />
      : <p className="asb-empty">{t("clientConfig.sources.emptyValues")}</p>}
    {report.requirements.length > 0 && <CollapsibleSection label={t("clientConfig.sources.requirements")}
      open={requirementsOpen} onOpenChange={setRequirementsOpen}>
      <Observations rows={report.requirements} />
    </CollapsibleSection>}
  </SettingsGroup>;
}

const SOURCE_VIEWS = ["sources", "values"] as const;

export function ClientConfigurationSourcesDialog({ app, sources, onClose }: {
  app: AppKind; sources: SourceState; onClose: () => void;
}) {
  const { t } = useI18n();
  const scope = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<typeof SOURCE_VIEWS[number]>("sources");
  const transition = usePanelSlideTransition({ value: view, order: SOURCE_VIEWS, active: true, onChange: (next) => {
    setView(next);
    viewport.current?.scrollTo({ top: 0, behavior: "instant" });
  } });
  const { report, busy, directory, error } = sources;
  const title = t("clientConfig.sources.title");
  return <AppDialog title={title} busy={false} wide tall onClose={onClose} bodyViewportRef={viewport}
    navigation={<div className="asb-client-source-toolbar">
      <Tabs value={view} scope={scope} label={title} tabs={[
        { value: "sources", label: t("clientConfig.sources.layers"), controls: `${scope}-sources` },
        { value: "values", label: t("clientConfig.sources.valuesTab"), controls: `${scope}-values` },
      ]} onChange={transition.select} />
      <div className="asb-client-source-actions">
        <ActionMenu label={t("clientConfig.sources.scopeActions")} ariaLabel={t("clientConfig.sources.scopeActions")}
          disabled={busy} items={[
            { id: "directory", label: t("clientConfig.sources.choose"), onAction: sources.choose },
            ...(directory ? [{ id: "user", label: t("clientConfig.sources.userScope"), onAction: sources.showUser }] : []),
          ]} />
        <Button variant="primary" onClick={sources.check} disabled={busy}>{t("clientConfig.sources.refresh")}</Button>
      </div>
    </div>}>
    <div className="asb-client-configuration-sources" aria-busy={busy || undefined}>
      <p className="asb-client-source-context">
        <strong><ClientLabel app={app} /></strong>
        {directory ? <code>{directory}</code> : <span>{t("clientConfig.sources.userScope")}</span>}
      </p>
      {busy && <p role="status">{t("clientConfig.sources.checking")}</p>}
      {error && <p role="alert" className="asb-field-error">{commandErrorText(error, t)}</p>}
      {report?.issue && <p role="status" className="asb-field-error">{report.issue}</p>}
      <div className="asb-slide-stage" ref={transition.stageRef}>
        <div id={`${scope}-sources`} role="tabpanel" aria-labelledby={`${scope}-sources-tab`}
          {...transition.panelProps("sources")} tabIndex={view === "sources" ? 0 : undefined}>
          {report && <SourceLayers app={app} report={report} />}
        </div>
        <div id={`${scope}-values`} role="tabpanel" aria-labelledby={`${scope}-values-tab`}
          {...transition.panelProps("values")} tabIndex={view === "values" ? 0 : undefined}>
          {report && <SourceValues app={app} report={report} />}
        </div>
      </div>
    </div>
  </AppDialog>;
}
