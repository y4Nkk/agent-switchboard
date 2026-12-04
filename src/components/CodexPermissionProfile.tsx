import type { CodexPermissionProfileSelection, ConfigFileStatus, ConfigurationSources, SettingValue } from "../api/client";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { ClientSettingsCodeButton, codexPermissionProfileTitle } from "./ClientSettingsCodeDialog";
import { Select } from "./Select";
import { SettingsGroup, SettingsRow } from "./SettingsLayout";

const automatic: SettingValue = { mode: "automatic" };

export function CodexPermissionProfile({ status, report, baseline, draft, busy, inspect, onChange, onViewCode, onRepair }: {
  status?: ConfigFileStatus;
  report: ConfigurationSources | null;
  baseline?: CodexPermissionProfileSelection;
  draft?: SettingValue;
  busy: boolean;
  inspect: () => void;
  onChange: (value?: SettingValue) => void;
  onViewCode: () => void;
  onRepair: () => void;
}) {
  const { t } = useI18n();
  const title = t(codexPermissionProfileTitle);
  const profile = status?.codexPermissionProfile;
  const legacySettings = profile?.legacySettings ?? [];
  const candidate = draft
    ? draft.mode === "explicit" ? String(draft.value) : null
    : baseline?.kind === "selected" ? baseline.name : null;
  const issue = baseline?.kind === "invalid" ? baseline.issue : undefined;
  const placeholder = candidate ?? t(!draft && issue ? "clientConfig.permissions.invalidSelection"
    : !baseline ? "clientConfig.permissions.unavailableSelection" : "clientConfig.settings.notSet");
  const canRemove = candidate !== null || (!draft && issue !== undefined);
  const options = report?.profileOptions.map((name) => ({ value: name, label: name })) ?? [];
  const canChoose = !busy && report?.profilesVerified && !report.profileOwnedByFragment && options.length > 0 && baseline !== undefined;
  return <SettingsGroup title={title} titleAction={<ClientSettingsCodeButton groupTitle={title} onClick={onViewCode} />}>
    <SettingsRow label={t("clientConfig.permissions.defaultProfile")} details={<>
      {issue && <p className="asb-field-error" role="status">{t(`clientConfig.permissions.${issue}`)}</p>}
      {legacySettings.length > 0 && <p className="asb-field-error" role="status">
        {t(profile?.hasProfiles ? "clientConfig.permissions.conflict" : "clientConfig.permissions.legacySet", { keys: legacySettings.join(", ") })}
      </p>}
      {report?.profilesVerified && options.length === 0 && <p className="asb-field-help">{t("clientConfig.permissions.noProfiles")}</p>}
      {report?.profileOwnedByFragment && <p className="asb-field-help">{t("clientConfig.permissions.fragmentOwnsProfile")}</p>}
    </>}>
      <Select value={options.some((option) => option.value === candidate) ? candidate : null} options={options}
        placeholder={placeholder}
        ariaLabel={t("clientConfig.permissions.defaultProfile")} disabled={!canChoose}
        onChange={(name) => onChange({ mode: "explicit", value: name })} />
      {!report?.profilesVerified && <Button variant="secondary" onClick={inspect} disabled={busy}>{t("clientConfig.sources.title")}</Button>}
      {legacySettings.length > 0 && <Button variant="secondary" onClick={onRepair} disabled={busy || baseline === undefined}>
        {t("clientConfig.permissions.migrationTitle")}
      </Button>}
      {canRemove && <Button variant="secondary" onClick={() => onChange(automatic)}
        disabled={busy || baseline === undefined || report?.profileOwnedByFragment === true}>
        {t("clientConfig.settings.removeUserValue")}
      </Button>}
      {draft && <Button variant="secondary" onClick={() => onChange()} disabled={busy}>{t("clientConfig.settings.undoChange")}</Button>}
    </SettingsRow>
  </SettingsGroup>;
}
