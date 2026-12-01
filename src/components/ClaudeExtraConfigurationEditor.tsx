import { uiMessage } from "../i18n/errors";
import { useMessageState } from "../i18n/use-message-state";
import { useEffect, useRef, useState } from "react";

import { parseClaudeExtraConfiguration } from "../api/client";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { EditableCodePreview } from "./EditableCodePreview";
import { SettingsGroup } from "./SettingsLayout";
import type { ConfigurationEditState } from "./CurrentConfigurationEditor";

interface Props {
  extra: Record<string, unknown> | undefined;
  busy: boolean;
  onChange: (extra: Record<string, unknown>) => void;
  onEditStateChange: (state: ConfigurationEditState) => void;
}

function serialized(extra: Record<string, unknown> | undefined): string {
  return JSON.stringify(extra ?? {}, null, 2);
}

export function ClaudeExtraConfigurationEditor({ extra, busy, onChange, onEditStateChange }: Props) {
  const { t } = useI18n();
  const source = serialized(extra);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(source);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useMessageState();
  const [notice, setNotice] = useMessageState();
  const revision = useRef(0);
  const dirty = editing && draft !== source;

  useEffect(() => {
    if (!editing) setDraft(source);
  }, [editing, source]);
  useEffect(() => { onEditStateChange({ dirty, working: parsing }); }, [dirty, onEditStateChange, parsing]);

  const begin = () => {
    setDraft(source); setError(null); setNotice(null); setEditing(true);
  };
  const discard = () => {
    revision.current += 1;
    setDraft(source); setError(null); setEditing(false);
  };
  const save = () => {
    if (busy || parsing || draft === source) return;
    const currentRevision = revision.current + 1;
    revision.current = currentRevision;
    setParsing(true); setError(null);
    void parseClaudeExtraConfiguration(draft).then((next) => {
      if (revision.current !== currentRevision) return;
      onChange(next);
      setEditing(false);
      setNotice(uiMessage("clientConfig.extra.savedNotice"));
    }).catch((caught: { message?: string }) => {
      if (revision.current === currentRevision) {
        setError(caught);
      }
    }).finally(() => {
      if (revision.current === currentRevision) setParsing(false);
    });
  };

  return <SettingsGroup title={t("clientConfig.extra.editorTitle")} description={t("clientConfig.extra.editorHelp")}
    busy={parsing} actions={editing ? <>
      <Button variant="secondary" disabled={busy || parsing} onClick={discard}>{t("clientConfig.editor.discard")}</Button>
      <Button variant="primary" disabled={busy || parsing || !dirty} onClick={save}>
        {parsing ? t("clientConfig.extra.validating") : t("clientConfig.extra.saveDraft")}
      </Button>
    </> : <Button variant="secondary" disabled={busy} onClick={begin}>{t("clientConfig.extra.editButton")}</Button>}>
      {editing && <EditableCodePreview target={t("clientConfig.extra.draftTarget")} content={draft}
        disabled={busy || parsing} onChange={(content) => { setDraft(content); setError(null); setNotice(null); }} />}
      {notice && <p className="asb-field-help" role="status">{notice}</p>}
      {error && <p className="asb-field-error" role="alert">{error}</p>}
  </SettingsGroup>;
}
