import { useState } from "react";

import {
  commitClientConfigurationApply, previewClientConfigurationApply,
  type ClientConfigurationChanges, type ClientSettingsEditor,
} from "../api/client";
import { useI18n } from "../i18n";
import { errorText } from "../i18n/errors";
import { Button } from "./Button";
import type { PendingClientConfiguration } from "./ClientConfigurationApply";
import type { useClientConfigurationSources } from "./ClientConfigurationSources";
import { ConfirmSheet } from "./ConfirmSheet";
import { PreviewInspector } from "./PreviewInspector";
import { Select } from "./Select";
import { SettingsLayout, SettingsRow } from "./SettingsLayout";

interface Props {
  editor: ClientSettingsEditor;
  sources: ReturnType<typeof useClientConfigurationSources>;
  busy: boolean;
  onClose: () => void;
  onApplied: () => void;
}

export function CodexPermissionMigrationDialog({ editor, sources, busy, onClose, onApplied }: Props) {
  const { t } = useI18n();
  const [selection, setSelection] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingClientConfiguration | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const { report, directory } = sources;
  const source = editor.source;
  const names = source && report?.profilesVerified && !report.profileOwnedByFragment && !report.issue ? report.profileOptions : [];
  const selected = selection !== null && names.includes(selection) ? selection : null;
  const labels = new Map([
    [":read-only", t("clientConfig.permissions.migrationReadOnly")],
    [":workspace", t("clientConfig.permissions.migrationWorkspace")],
    [":danger-full-access", t("clientConfig.permissions.migrationFullAccess")],
  ]);
  const options = names.map((profile) => {
    const label = labels.get(profile);
    return { value: profile, label: label ? `${profile} · ${label}` : profile };
  });
  const sourceIssue = sources.error ? errorText(sources.error, t)
    : report?.issue ?? t(!source ? "clientConfig.permissions.unavailableSelection"
      : !report?.profilesVerified ? "clientConfig.permissions.migrationUnavailable"
      : report.profileOwnedByFragment ? "clientConfig.permissions.fragmentOwnsProfile" : "clientConfig.permissions.noProfiles");

  const preview = (profile: string) => {
    if (!source || busy || working || sources.busy || !names.includes(profile)) return;
    const changes: ClientConfigurationChanges = { settings: {}, migrateLegacySandboxTo: profile };
    setSelection(profile);
    setPending(null);
    setError(null);
    setWorking(true);
    void previewClientConfigurationApply("codex", source, editor.settingsHash, changes, directory)
      .then((file) => setPending({ preview: file, changes, directory }))
      .catch(setError).finally(() => setWorking(false));
  };
  const canConfirm = pending !== null && error === null && selected === pending.changes.migrateLegacySandboxTo;
  const commit = () => {
    if (!pending || !canConfirm || busy || working) return;
    setWorking(true);
    setError(null);
    void commitClientConfigurationApply("codex", pending.changes, pending.preview, pending.directory).then(() => {
      onClose();
      onApplied();
    }).catch(setError).finally(() => setWorking(false));
  };

  return <ConfirmSheet title={t("clientConfig.permissions.migrationTitle")} wide busy={busy || working}
    confirmLabel={t(canConfirm ? "clientConfig.permissions.migrationConfirm" : "clientConfig.permissions.migrationPreview")}
    confirmDisabled={selected === null || !source || sources.busy}
    onConfirm={canConfirm ? commit : () => { if (selected !== null) preview(selected); }} onCancel={onClose}>
    <SettingsLayout>
      {sources.busy ? <p role="status">{t("clientConfig.sources.checking")}</p> : names.length === 0 ? <>
        <p className="asb-field-error" role="alert">{sourceIssue}</p>
        <Button variant="secondary" onClick={sources.check} disabled={busy || working}>{t("clientConfig.sources.refresh")}</Button>
      </> : <SettingsRow label={t("clientConfig.permissions.defaultProfile")}
        description={t("clientConfig.permissions.migrationHelp")}>
        <Select value={selected} options={options} onChange={preview} disabled={busy || working || !source}
          placeholder={t("clientConfig.permissions.migrationChoose")} ariaLabel={t("clientConfig.permissions.defaultProfile")} />
      </SettingsRow>}
      {error !== null && <p className="asb-field-error" role="alert">{errorText(error, t)}</p>}
      {pending && <PreviewInspector filePreview={pending.preview.file} showUserConfigModel={false}
        userConfigModel={null} userConfigWarnings={[]} />}
    </SettingsLayout>
  </ConfirmSheet>;
}
