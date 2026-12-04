import { useId, useState } from "react";
import type { AppKind, ProviderDraft, ProviderProfile, ProviderConversion, LocalizedMessage } from "../api/client";
import { useI18n } from "../i18n";
import { localizedMessageText } from "../i18n/errors";
import { ClientLabel } from "./ClientLogo";
import { OfficialLoginPanel } from "./OfficialLoginPanel";
import { SettingsGroup } from "./SettingsLayout";
import { ProviderDiagnosticsEntry } from "./provider-diagnostics/ProviderDiagnosticsEntry";
import { ClaudeModelCatalog } from "./provider-editor/ClaudeModelCatalog";
import { applyProviderPreset } from "./provider-editor/draft";
import { ProviderPresetField } from "./provider-editor/ProviderPresetField";
import { ProviderConnectionFields } from "./provider-editor/ProviderConnectionFields";
import { ProviderConnectionTest } from "./provider-editor/ProviderConnectionTest";
import { ProviderEditorFrame } from "./provider-editor/ProviderEditorFrame";
import { ProviderAccessMode, ProviderIdentityFields } from "./provider-editor/ProviderIdentityFields";
import { ParametersLoadStatus, ProviderParametersPage } from "./provider-editor/ProviderParametersPage";
import { parameterChanges, type SaveProviderDraft } from "./provider-editor/parameter-changes";
import { ProviderConversionSummary } from "./provider-editor/ProviderConversionSummary";
import { useProviderEditor, type ProviderEditorState } from "./provider-editor/useProviderEditor";
import { ProviderEditorStale } from "./provider-editor/ProviderEditorStale";
import { ProviderEditorTabs } from "./provider-editor/ProviderEditorTabs";
import { ProviderRoutingPanel } from "./provider-editor/ProviderRoutingPanel";
import { validateEditorForm, useProviderEditorSections, type ProviderEditorNavigation } from "./provider-editor/useProviderEditorSections";
import { routeIssueRole, type RouteDocument } from "./model-routing/model";
import "../styles/base/provider-editor.css";

interface Props extends ProviderEditorNavigation {
  active: boolean;
  conversion?: ProviderConversion;
  sessionId?: string;
  profile: ProviderProfile | null;
  initialApp: AppKind;
  busy: boolean;
  officialTakenApps: AppKind[];
  onOpenOfficial: (app: AppKind) => void;
  userConfigModel: string | null;
  userConfigWarnings: LocalizedMessage[];
  onSave: SaveProviderDraft<ProviderDraft>;
  onCancel: () => void;
}

type Editor = ProviderEditorState;

function ConnectionSection({ editor, leaving, ...props }: Props & { editor: Editor; leaving: boolean }) {
  const { t } = useI18n();
  const { draft, setDraft } = editor;
  const official = draft.routeMode === "official";
  const creating = !props.profile && !props.conversion;
  return <>
    {props.conversion && <ProviderConversionSummary conversion={props.conversion} busy={props.busy}
      usageQuery={draft.usageQuery ?? null} onUsageChange={(usageQuery) => setDraft((current) => ({ ...current, usageQuery }))} />}
    <ProviderIdentityFields editor={editor} busy={props.busy}
      accessAction={creating && <ProviderAccessMode editor={editor} busy={props.busy}
        officialTakenApps={props.officialTakenApps} onOpenOfficial={props.onOpenOfficial} />}
      preset={creating && !official && <ProviderPresetField app={draft.app} disabled={props.busy || !props.active}
        onSelect={(preset) => setDraft((current) => applyProviderPreset(current, preset))} />} />
    {official ? <SettingsGroup title={t("providers.label.officialLogin")}>
      <OfficialLoginPanel app={draft.app} onFinished={editor.setLoginDone} />
    </SettingsGroup> : <>
      <ProviderConnectionFields editor={editor} busy={props.busy} autoFill={creating} />
      <ProviderConnectionTest app={draft.app} active={props.active} leaving={leaving}
        baseUrl={draft.baseUrl} apiKey={draft.apiKey} upstreamProtocol={draft.upstreamProtocol}
        connection={draft.connection} authentication={draft.authentication}
        responsesOptions={draft.responsesOptions} defaultModel={draft.model} />
    </>}
  </>;
}

function ParametersSection({ editor, busy, changeCount }: { editor: Editor; busy: boolean; changeCount: number }) {
  return <ProviderParametersPage value={editor.draft.parameters} parameters={editor.parameters}
    onChange={(parameters) => editor.setDraft((current) => ({ ...current, parameters }))} busy={busy}
    claudeFragment={editor.draft.claudeFragment}
    onFragmentChange={(claudeFragment) => editor.setDraft((current) => ({ ...current, claudeFragment }))}
    baseline={editor.parameterBaseline} changeCount={changeCount} />;
}

function ProviderEditorSession(props: Props) {
  const { t } = useI18n();
  const editor = useProviderEditor(props.profile, props.initialApp, props.busy,
    props.conversion?.seed?.app === "claude" ? props.conversion.seed.draft : undefined);
  const official = editor.draft.routeMode === "official";
  const navigation = useProviderEditorSections({ ...props, app: editor.draft.app, official,
    dirty: editor.dirty, viewportRef: editor.viewportRef });
  const { section, selectSection, role, setRole, leave, transition } = navigation;
  const connectionLeaving = transition.isLeaving("connection");
  const changes = parameterChanges(editor.parameters.catalog, editor.parameterBaseline, editor.draft, t);
  const [invalid, setInvalid] = useState(false);
  const formId = useId();
  const route: RouteDocument = { kind: "profile", profileId: props.profileId, draft: editor.draft };
  const changeRoute = (next: RouteDocument) => {
    if (next.kind === "profile") editor.setDraft((current) => ({ ...current, model: next.draft.model, modelOptions: next.draft.modelOptions }));
  };
  const submit = (form: HTMLFormElement) => {
    if (navigation.stale) return;
    if (!validateEditorForm(form, selectSection)) return;
    const issueRole = official ? null : routeIssueRole(route, props.inventory);
    if (issueRole) { selectSection("models"); setRole(issueRole); navigation.focusRole(issueRole); setInvalid(true); return; }
    setInvalid(false);
    editor.save((draft) => props.onSave(draft, changes));
  };
  const close = () => leave.request(props.onCancel);
  return <ProviderEditorFrame title={props.profile ? t("providers.editor.title.edit") : t("providers.editor.title.new")}
    titleRef={editor.headingRef} viewportRef={editor.viewportRef} backLabel={t("providers.editor.backToProviders")}
    busy={props.busy} onBack={close} onCancel={close}
    formId={formId} canSave={editor.canSave && !navigation.stale} parameterChangeCount={changes.length}
    primary={<ProviderEditorTabs section={section} onChange={selectSection} scope={formId} busy={props.busy} official={official} />}
    saveLabel={props.conversion ? <ClientLabel app="claude" label={t("providers.conversion.save", { target: "Claude" })} /> : undefined}>
    <ProviderEditorStale stale={navigation.stale} busy={props.busy} onReload={() => props.onReload(section, role)} />
    <form id={formId} noValidate className="asb-slide-stage asb-provider-form" ref={transition.stageRef}
      onSubmit={(event) => { event.preventDefault(); submit(event.currentTarget); }}>
      <div className="asb-provider-form asb-provider-editor-section" id={`${formId}-connection-panel`} role="tabpanel"
        aria-labelledby={`${formId}-connection-tab`} data-editor-section="connection" {...transition.panelProps("connection")}>
        <ConnectionSection {...props} editor={editor} active={props.active && section === "connection"} leaving={connectionLeaving}
          onOpenOfficial={props.onOpenOfficial} />
        {props.profile && (section === "connection" || connectionLeaving) && <ProviderDiagnosticsEntry
          profileId={props.profileId} name={props.profile.name} active={props.active && section === "connection"} disabled={props.busy} />}
      </div>
      {!official && <div className="asb-provider-form asb-provider-editor-section" id={`${formId}-models-panel`} role="tabpanel"
        aria-labelledby={`${formId}-models-tab`} data-editor-section="models" {...transition.panelProps("models")}>
        <ClaudeModelCatalog editor={editor} busy={props.busy} active={props.active && section === "models"} />
        <ProviderRoutingPanel document={route} inventory={props.inventory} onChange={changeRoute}
          active={props.active && section === "models"} busy={props.busy} />
        {props.userConfigModel && <p className="asb-scope-note">{t("providers.editor.userConfigModel", { model: props.userConfigModel })}</p>}
        {props.userConfigWarnings.map((warning) => <p key={warning.key} className="asb-scope-note asb-warn-text">{localizedMessageText(warning, t)}</p>)}
      </div>}
      <div className="asb-provider-editor-section" id={`${formId}-parameters-panel`} role="tabpanel"
        aria-labelledby={`${formId}-parameters-tab`} data-editor-section="parameters" {...transition.panelProps("parameters")}>
        <ParametersSection editor={editor} busy={props.busy} changeCount={changes.length} />
      </div>
      {section !== "parameters" && <ParametersLoadStatus busy={props.busy}
        ready={editor.parameters.ready} error={editor.parameters.error} retry={editor.parameters.retry} />}
      {invalid && <p className="asb-warn-text" role="alert">{t("providerEditor.invalidDraft")}</p>}
    </form>
    {props.active && leave.confirmation}
  </ProviderEditorFrame>;
}

export function ProviderEditor(props: Props) {
  return <ProviderEditorSession key={props.sessionId ?? props.profileId} {...props} />;
}
