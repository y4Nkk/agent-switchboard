import type { ConfigValue } from "../api/client";
import { useI18n } from "../i18n";
import { catalogText } from "../i18n/errors";
import { Checkbox } from "./Checkbox";
import { Select } from "./Select";
import type { SettingEditorRowProps } from "./SettingInput";
import { SettingsRow } from "./SettingsLayout";

function object(value: ConfigValue | undefined): Record<string, ConfigValue> | null {
  return value !== undefined && typeof value === "object" && !Array.isArray(value) ? value : null;
}

export function ApprovalPolicyRow({ spec, value, busy, onChange, label, description, details, children }: SettingEditorRowProps) {
  const { t } = useI18n();
  const granular = value.mode === "explicit" ? object(object(value.value)?.granular) : null;
  const mode = value.mode === "automatic" ? "automatic" : granular ? "granular" : String(value.value);
  const update = (fields: Record<string, ConfigValue>) => onChange({ mode: "explicit", value: { granular: fields } });
  const required = spec.options.filter((field) => field.required);
  const optional = spec.options.filter((field) => !field.required);
  const editor = granular && <div className="asb-setting-editor-content">
    <p className="asb-field-help">{t("clientConfig.settings.granularHelp")}</p>
    {required.length > 0 && <div className="asb-approval-required">
      {required.map((field) => <Checkbox key={field.value} label={catalogText(field.label, t)} disabled={busy}
        checked={granular[field.value] === true} onChange={(enabled) => update({ ...granular, [field.value]: enabled })} />)}
    </div>}
    {optional.length > 0 && <div className="asb-approval-optional">
      {optional.map((field) => <div className="asb-setting-input-row" key={field.value}>
        <span>{catalogText(field.label, t)}</span>
        <Select value={field.value in granular ? String(granular[field.value]) : "automatic"} disabled={busy}
          ariaLabel={catalogText(field.label, t)} options={[
            { value: "automatic", label: t("clientConfig.settings.nativeOff") },
            { value: "true", label: t("clientConfig.settings.allowPrompt") },
            { value: "false", label: t("clientConfig.settings.rejectPrompt") },
          ]} onChange={(next) => {
            const fields = { ...granular };
            if (next === "automatic") delete fields[field.value];
            else fields[field.value] = next === "true";
            update(fields);
          }} />
      </div>)}
    </div>}
  </div>;
  return <SettingsRow label={label} description={description} details={editor ? <>{editor}{details}</> : details}>
    <Select value={mode} disabled={busy} ariaLabel={catalogText(spec.label, t)} options={[
      { value: "automatic", label: t("clientConfig.settings.automatic") },
      { value: "on-request", label: t("ownership.option.approval_policy.on-request") },
      { value: "never", label: t("ownership.option.approval_policy.never") },
      { value: "granular", label: t("clientConfig.settings.granularApproval") },
    ]} onChange={(mode) => {
      if (mode === "automatic") onChange({ mode: "automatic" });
      else if (mode === "granular") update(Object.fromEntries(required.map((field) => [field.value, true])));
      else onChange({ mode: "explicit", value: mode });
    }} />
    {children}
  </SettingsRow>;
}
