import { useId, useState } from "react";
import { useI18n } from "../i18n";
import { catalogText } from "../i18n/errors";
import { Input } from "./Input";
import { RadioOption } from "./RadioOption";
import type { SettingEditorRowProps } from "./SettingInput";
import { SettingsRow } from "./SettingsLayout";
import { Textarea } from "./Textarea";

export function SettingTextRow({ spec, value, busy, onChange, label, description, details, children }: SettingEditorRowProps) {
  const { t } = useI18n();
  const name = useId();
  const [custom, setCustom] = useState(false);
  const settingName = catalogText(spec.label, t);
  const raw = value.mode === "automatic" ? "" : String(value.value);
  const hasPresets = spec.control === "editableChoice";
  const isPreset = hasPresets && spec.options.some((option) => option.value === raw);
  const editing = value.mode === "explicit" && (custom || !isPreset);
  const update = (text: string) => onChange({ mode: "explicit", value: text });
  const editor = editing && <div className="asb-setting-editor-content">
    {hasPresets
      ? <Input value={raw} disabled={busy} aria-label={settingName}
          aria-invalid={!raw.trim()} onChange={(event) => update(event.target.value)} />
      : <Textarea value={raw} disabled={busy} aria-label={settingName}
          onChange={(event) => update(event.target.value)} />}
  </div>;
  return <SettingsRow label={label} description={description} details={editor ? <>{editor}{details}</> : details}>
    <div className="asb-segments" role="radiogroup" aria-label={settingName}>
      <RadioOption name={name} checked={value.mode === "automatic"} disabled={busy}
        label={t("clientConfig.settings.automatic")} onChange={() => { setCustom(false); onChange({ mode: "automatic" }); }} />
      {hasPresets && spec.options.map((option) => <RadioOption key={option.value} name={name}
        checked={value.mode === "explicit" && !editing && option.value === raw} disabled={busy}
        label={catalogText(option.label, t)} onChange={() => { setCustom(false); update(option.value); }} />)}
      <RadioOption name={name} checked={editing} disabled={busy}
        label={t("clientConfig.settings.customValue")} onChange={() => { setCustom(true); update(""); }} />
    </div>
    {children}
  </SettingsRow>;
}
