import { useMessageState } from "../i18n/use-message-state";
import { useEffect, useRef, useState } from "react";

import {
  commitClientConfigurationRepair,
  commitManualClientConfiguration,
  openConfigFileLocation,
  previewClientConfigurationRepair,
  previewManualClientConfiguration,
  type AppKind,
  type ClientConfigurationApplyPreview,
  type ClientConfigurationRepairPreview,
  type CurrentClientConfiguration,
} from "../api/client";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { CodePreview } from "./CodePreview";
import { EditableCodePreview } from "./EditableCodePreview";
import { SettingsGroup } from "./SettingsLayout";
import { EditIcon } from "./icons";

export interface ConfigurationEditState { dirty: boolean; working: boolean }

interface Props {
  app: AppKind;
  busy: boolean;
  source: CurrentClientConfiguration;
  onApplied: () => void;
  /** Reports whether an unapplied edit would be lost or a write is running,
   * so the owning dialog can guard its close and lock while writing. */
  onEditStateChange: (state: ConfigurationEditState) => void;
}

function CurrentConfigurationRepair({ app, busy, source, onApplied, onEditStateChange }: Pick<Props,
  "app" | "busy" | "source" | "onApplied" | "onEditStateChange">) {
  const { t } = useI18n();
  const [preview, setPreview] = useState<ClientConfigurationRepairPreview | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useMessageState();
  useEffect(() => { setPreview(null); setError(null); }, [source.contentHash]);
  useEffect(() => { onEditStateChange({ dirty: false, working }); }, [working, onEditStateChange]);
  const prepare = () => {
    if (busy || working) return;
    setWorking(true); setError(null); setPreview(null);
    void previewClientConfigurationRepair(app, source.contentHash).then(setPreview)
      .catch((caught: { message?: string }) => setError(caught))
      .finally(() => setWorking(false));
  };
  const commit = () => {
    if (!preview || busy || working) return;
    setWorking(true); setError(null);
    void commitClientConfigurationRepair(app, source.contentHash, preview.file.renderedHash, preview.targetExisted)
      .then(() => { setPreview(null); onApplied(); })
      .catch((caught: { message?: string }) => setError(caught))
      .finally(() => setWorking(false));
  };
  return <SettingsGroup title={t("clientConfig.repair.sectionAria")} description={t("clientConfig.repair.help")} busy={working} actions={
    !preview ? (
      <Button variant="secondary" disabled={busy || working} onClick={prepare}>
        {working ? t("clientConfig.repair.generating") : t("clientConfig.repair.button")}
      </Button>
    ) : <>
      <Button variant="secondary" disabled={busy || working} onClick={() => setPreview(null)}>{t("clientConfig.common.back")}</Button>
      <Button variant="primary" disabled={busy || working} onClick={commit}>{working ? t("clientConfig.repair.fixing") : t("clientConfig.repair.confirm")}</Button>
    </>
  }>
    <p className="asb-field-error" role="alert">{t("clientConfig.repair.invalidSyntax", { reason: source.syntaxError ?? t("clientConfig.repair.unparseable") })}</p>
    {preview && <CodePreview target={t("clientConfig.repair.candidateTarget", { target: preview.file.preview.target })} content={preview.file.content} />}
    {error && <p className="asb-field-error" role="alert">{error}</p>}
  </SettingsGroup>;
}

function useCurrentConfigurationEdit({ app, busy, source, onApplied }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(source.content);
  const baseline = useRef(source);
  const [preview, setPreview] = useState<ClientConfigurationApplyPreview | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useMessageState();
  const stale = editing && (baseline.current.contentHash !== source.contentHash || baseline.current.exists !== source.exists);
  const canWrite = !stale;
  useEffect(() => {
    setPreview(null);
    if (editing) return;
    baseline.current = source;
    setDraft(source.content); setError(null);
  }, [source.content, source.contentHash, editing]);
  const startEditing = () => { baseline.current = source; setEditing(true); };
  const changeDraft = (content: string) => { setDraft(content); setPreview(null); setError(null); };
  const prepare = () => {
    if (!canWrite || busy || working) return;
    setWorking(true); setError(null); setPreview(null);
    void previewManualClientConfiguration(app, source.contentHash, draft).then(setPreview)
      .catch((caught: { message?: string }) => setError(caught))
      .finally(() => setWorking(false));
  };
  const commit = () => {
    if (!canWrite || !preview || busy || working) return;
    setWorking(true); setError(null);
    void commitManualClientConfiguration(app, source.contentHash, preview.file.renderedHash, preview.settingsHash,
      preview.targetExisted, draft).then(() => { setEditing(false); setPreview(null); onApplied(); })
      .catch((caught: { message?: string }) => setError(caught))
      .finally(() => setWorking(false));
  };
  return { canWrite, changeDraft, commit, draft, editing, error, prepare, preview, startEditing, stale, setEditing, setPreview, setDraft, setError, working };
}

/** The common-configuration-file dialog's file module: one surface reviews
 * the redacted real client configuration and turns editable in place through
 * the edit icon in its heading, instead of a read-only preview above a
 * separate manual editor below. */
export function CurrentConfigurationEditor(props: Props) {
  const { app, busy, source, onEditStateChange } = props;
  const { t } = useI18n();
  const edit = useCurrentConfigurationEdit(props);
  const file = { value: source.target, open: () => openConfigFileLocation(app) };
  const repairing = !source.syntaxOk && !edit.editing;
  const dirty = edit.editing && edit.draft !== source.content;
  useEffect(() => {
    if (!repairing) onEditStateChange({ dirty, working: edit.working });
  }, [dirty, edit.working, onEditStateChange, repairing]);
  if (repairing) return <CurrentConfigurationRepair {...props} />;
  const actions = edit.preview ? <>
    <Button variant="secondary" disabled={busy || edit.working} onClick={() => edit.setPreview(null)}>{t("clientConfig.editor.backToEdit")}</Button>
    <Button variant="primary" disabled={!edit.canWrite || busy || edit.working} onClick={edit.commit}>
      {edit.working ? t("clientConfig.editor.applying") : t("clientConfig.editor.confirmManual")}
    </Button>
  </> : edit.editing ? <>
    <Button variant="secondary" disabled={busy || edit.working} onClick={() => {
      edit.setDraft(source.content); edit.setEditing(false); edit.setError(null);
    }}>{t("clientConfig.editor.discard")}</Button>
    <Button variant="primary" disabled={!edit.canWrite || !dirty || busy || edit.working} onClick={edit.prepare}>
      {edit.working ? t("clientConfig.editor.generatingPreview") : t("clientConfig.editor.previewManual")}
    </Button>
  </> : <Button variant="icon" aria-label={t("clientConfig.editor.editAria")} disabled={busy} onClick={edit.startEditing}>
    <EditIcon />
  </Button>;
  return <SettingsGroup title={t("clientConfig.editor.title")} busy={edit.working} actions={actions}
      description={t(edit.editing || edit.preview ? "clientConfig.editor.editHelp" : "clientConfig.editor.reviewHelp")}>
      {edit.stale && <p className="asb-field-error" role="alert">{t("clientConfig.editor.sourceChanged")}</p>}
      {edit.preview ? (
        <CodePreview target={t("clientConfig.editor.manualCandidateTarget", { target: edit.preview.file.preview.target })} content={edit.preview.file.content} />
      ) : edit.editing ? (
        <EditableCodePreview target={t("clientConfig.editor.title")} path={file} content={edit.draft}
          disabled={busy || edit.working} onChange={edit.changeDraft} />
      ) : source.exists ? (
        <CodePreview target={t("clientConfig.editor.title")} path={file} content={source.content} />
      ) : (
        <p className="asb-empty">{t("clientConfig.editor.missingFile", { target: source.target })}</p>
      )}
      {edit.error && <p className="asb-field-error" role="alert">{edit.error}</p>}
  </SettingsGroup>;
}
