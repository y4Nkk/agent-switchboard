import type { ComponentProps } from "react";
import type { SettingSpec, SettingValue } from "../api/client";
import { useI18n } from "../i18n";
import { catalogText } from "../i18n/errors";
import { Input } from "./Input";
import type { SettingsRow } from "./SettingsLayout";

export interface SettingInputProps {
  spec: SettingSpec;
  value: SettingValue;
  busy: boolean;
  onChange: (value: SettingValue) => void;
}

export type SettingEditorRowProps = SettingInputProps & Pick<ComponentProps<typeof SettingsRow>, "label" | "description" | "details" | "children">;

export function SettingInput({ spec, value, busy, onChange }: SettingInputProps) {
  const { t } = useI18n();
  if (spec.control !== "text" && spec.control !== "integer" && spec.control !== "stringInteger") return null;
  const numeric = spec.control !== "text";
  const bounds = "min" in spec ? spec : undefined;
  const raw = value.mode === "automatic" ? "" : String(value.value);
  return <div className="asb-setting-input">
    <Input code={numeric} aria-label={catalogText(spec.label, t)} disabled={busy} value={raw}
      type={numeric ? "number" : "text"} min={bounds?.min} max={bounds?.max}
      step={numeric ? 1 : undefined} placeholder={t("clientConfig.settings.automatic")}
      onChange={(event) => {
        const text = event.target.value;
        onChange(text === "" ? { mode: "automatic" } : {
          mode: "explicit", value: spec.control === "integer" ? Number(text) : text,
        });
      }} />
    {bounds && <span className="asb-field-help">{t("clientConfig.settings.integerRange", { min: bounds.min, max: bounds.max })}</span>}
  </div>;
}
