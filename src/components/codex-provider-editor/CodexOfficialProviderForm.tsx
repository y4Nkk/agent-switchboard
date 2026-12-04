import type { ReactNode } from "react";
import { Input } from "../Input";
import { SettingsGroup } from "../SettingsLayout";
import { OfficialLoginPanel } from "../OfficialLoginPanel";
import { useI18n } from "../../i18n";
import { ProviderNotesField } from "../provider-editor/ProviderIdentityFields";
import { ParametersLoadStatus, ProviderParametersPage } from "../provider-editor/ProviderParametersPage";
import { Button } from "../Button";
import type { useProviderEditorSections } from "../provider-editor/useProviderEditorSections";
import type { useCodexOfficialEditor } from "./useCodexOfficialEditor";

interface Props {
  formId: string;
  parameterChangeCount: number;
  busy: boolean;
  editing: boolean;
  navigation: Pick<ReturnType<typeof useProviderEditorSections>, "section" | "transition">;
  diagnostics: ReactNode;
  editor: ReturnType<typeof useCodexOfficialEditor>;
  onSubmit: (form: HTMLFormElement) => void;
  onSwitchAccessMode: () => void;
}

function BasicDetails({ busy, editing, editor, onSwitchAccessMode }: Pick<Props, "busy" | "editing" | "editor" | "onSwitchAccessMode">) {
  const { t } = useI18n();
  const { draft, setDraft } = editor;
  return <SettingsGroup title={t("codex.identity.title")}
    actions={!editing && <Button variant="secondary" disabled={busy} onClick={onSwitchAccessMode}>
      {t("providerSetup.thirdParty")}
    </Button>}>
    <div className="asb-editor-section-fields">
      <div className="asb-provider-field-grid">
        <div className="asb-field"><span>{t("codex.identity.accessMode")}</span>
          <p className="asb-provider-identity-value">{t("codex.identity.official")}</p>
        </div>
        <label className="asb-field"><span>{t("codex.identity.name")}</span>
          <Input value={draft.name} required disabled={busy} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} />
        </label>
      </div>
      <label className="asb-field"><span>{t("codex.identity.website")}</span>
        <Input type="url" value={draft.websiteUrl ?? ""} disabled={busy} placeholder={t("codex.optional")}
          onChange={(event) => setDraft((current) => ({ ...current, websiteUrl: event.target.value }))} />
      </label>
      <ProviderNotesField busy={busy} value={draft.notes ?? null}
        onChange={(notes) => setDraft((current) => ({ ...current, notes }))} />
    </div>
  </SettingsGroup>;
}

export function CodexOfficialProviderForm(props: Props) {
  const { t } = useI18n();
  const { formId, busy, editor, navigation: { section, transition } } = props;
  const { draft, setDraft, parameters } = editor;
  return <form id={formId} noValidate className="asb-slide-stage asb-provider-form" ref={transition.stageRef}
    onSubmit={(event) => { event.preventDefault(); props.onSubmit(event.currentTarget); }}>
    <div className="asb-provider-form asb-provider-editor-section" role="tabpanel" id={`${formId}-connection-panel`}
      aria-labelledby={`${formId}-connection-tab`} data-editor-section="connection" {...transition.panelProps("connection")}>
      <BasicDetails {...props} />
      <SettingsGroup title={t("codex.official.title")}>
        <OfficialLoginPanel app="codex" />
      </SettingsGroup>
      {props.diagnostics}
    </div>
    <div className="asb-provider-editor-section" role="tabpanel" id={`${formId}-parameters-panel`}
      aria-labelledby={`${formId}-parameters-tab`} data-editor-section="parameters" {...transition.panelProps("parameters")}>
      <ProviderParametersPage value={draft.parameters} parameters={parameters} busy={busy}
        baseline={editor.parameterBaseline} changeCount={props.parameterChangeCount}
        onChange={(value) => setDraft((current) => ({ ...current, parameters: value }))} />
    </div>
    {section !== "parameters" && <ParametersLoadStatus busy={busy}
      ready={parameters.ready} error={parameters.error} retry={parameters.retry} />}
  </form>;
}
