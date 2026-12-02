import { useState } from "react";
import type { SettingsValues, SettingValue } from "../../api/client";
import { useI18n } from "../../i18n";
import { Button } from "../Button";
import { SettingsFields } from "../SettingsFields";
import { SettingsGroup } from "../SettingsLayout";
import type { useProviderParameters } from "./useProviderParameters";
import { ClaudeModelPreferencesEditor } from "./ClaudeModelPreferencesEditor";
import { restoreModelPreferences } from "./claude-model-preferences";
import type { ParameterDraft } from "./parameter-changes";

interface Props {
  value: SettingsValues | null;
  onChange: (value: SettingsValues) => void;
  parameters: ReturnType<typeof useProviderParameters>;
  busy: boolean;
  baseline: ParameterDraft;
  changeCount: number;
  codexRouting?: boolean;
  claudeFragment?: Record<string, unknown>;
  onFragmentChange?: (fragment: Record<string, unknown>) => void;
}

export function ParametersLoadStatus({ ready, error, retry, busy }: {
  ready: boolean;
  error: string | null;
  retry: () => void;
  busy: boolean;
}) {
  const { t } = useI18n();
  if (ready) return null;
  return error ? (
    <SettingsGroup title={t("providers.parameters.aria")}
      description={<span className="asb-field-error" role="alert">{t("providers.parameters.loadFailed", { detail: error })}</span>}
      actions={<Button variant="secondary" disabled={busy} onClick={retry}>{t("providers.parameters.retry")}</Button>} />
  ) : <p className="asb-field-help" role="status">{t("providers.parameters.loading")}</p>;
}

export function ProviderParametersPage({ value, onChange, parameters, busy, baseline, changeCount, codexRouting,
  claudeFragment, onFragmentChange }: Props) {
  const { t } = useI18n();
  const [modelEditorRevision, setModelEditorRevision] = useState(0);
  const catalog = parameters.catalog;
  if (!catalog || !value) return <ParametersLoadStatus busy={busy}
    ready={parameters.ready} error={parameters.error} retry={parameters.retry} />;
  const baselineSettings = baseline.parameters ?? catalog.defaults;
  const restore = (source: ParameterDraft) => {
    onChange({ settings: { ...(source.parameters ?? catalog.defaults).settings } });
    if (catalog.app === "claude") {
      onFragmentChange?.(restoreModelPreferences(claudeFragment ?? {}, source.claudeFragment ?? {}));
      setModelEditorRevision((revision) => revision + 1);
    }
  };
  const change = (key: string, next: SettingValue) =>
    onChange({ settings: { ...value.settings, [key]: next } });
  return (
    <div className="asb-provider-parameters" aria-label={t("providers.parameters.aria")}>
      <SettingsGroup title={t("providers.parameters.aria")}
        description={codexRouting ? t("codex.params.pageNote") : undefined}
        actions={<>
          {changeCount > 0 && <Button variant="secondary" disabled={busy}
            onClick={() => restore(baseline)}>{t("providers.parameters.discard")}</Button>}
          <Button variant="secondary" disabled={busy}
            onClick={() => restore({ parameters: catalog.defaults })}>{t("providers.parameters.reset")}</Button>
        </>} />
      <SettingsFields specs={catalog.specs} groups={catalog.groups} values={value.settings}
        baselineValues={baselineSettings.settings} busy={busy} onChange={change}
        groupDescriptions={codexRouting ? { "ownership.group.subagent": t("codex.params.subagentNote") } : undefined} />
      {catalog.app === "claude" && catalog.claudeModelPreferences && onFragmentChange && <ClaudeModelPreferencesEditor
        key={modelEditorRevision} fragment={claudeFragment ?? {}} baselineFragment={baseline.claudeFragment ?? {}}
        catalog={catalog.claudeModelPreferences} busy={busy} onChange={onFragmentChange} />}
    </div>
  );
}
