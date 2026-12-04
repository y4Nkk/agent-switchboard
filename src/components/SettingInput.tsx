import { useId, type ComponentProps } from "react";
import type { IntegerBounds, SettingSpec, SettingValue } from "../api/client";
import { useI18n, type I18n } from "../i18n";
import { catalogText } from "../i18n/errors";
import { integerSettingIssue, settingInputValue, type IntegerSettingIssue } from "../lib/setting-values";
import { Input } from "./Input";
import { settingValueLabel } from "./setting-detail";
import type { SettingsRow } from "./SettingsLayout";

export interface SettingInputProps {
  spec: SettingSpec;
  value: SettingValue;
  busy: boolean;
  descriptionId?: string;
  onChange: (value: SettingValue) => void;
}

export type SettingEditorRowProps = SettingInputProps & Pick<ComponentProps<typeof SettingsRow>, "label" | "description" | "details" | "children">;

function integerFeedback(bounds: IntegerBounds, issue: IntegerSettingIssue | null, { language, t }: I18n) {
  if (issue === "tooLarge") return t("clientConfig.settings.integerTooLarge");
  if (bounds.max.kind === "technical") {
    return issue ? t("clientConfig.settings.integerMinimum", { min: bounds.min }) : undefined;
  }
  const params = { min: bounds.min.toLocaleString(language), max: bounds.max.value.toLocaleString(language) };
  const range = bounds.max.kind === "tokens" ? t("clientConfig.settings.tokenRange", params)
    : t("clientConfig.settings.percentageRange", params);
  return issue ? t("clientConfig.settings.integerOutOfRange", { range }) : range;
}

export function SettingInput({ spec, value, busy, descriptionId, onChange }: SettingInputProps) {
  const i18n = useI18n();
  const { t } = i18n;
  const feedbackId = useId();
  const bounds = "bounds" in spec ? spec.bounds : undefined;
  if (spec.control !== "text" && !bounds) return null;
  const issue = integerSettingIssue(spec, value);
  const feedback = bounds && integerFeedback(bounds, issue, i18n);
  const raw = value.mode === "automatic" ? "" : String(value.value);
  return <div className="asb-setting-input">
    <Input code={!!bounds} aria-label={catalogText(spec.label, t)} disabled={busy} value={raw}
      type="text" inputMode={bounds ? "numeric" : undefined} aria-invalid={issue ? true : undefined}
      aria-describedby={[descriptionId, feedback && feedbackId].filter(Boolean).join(" ") || undefined}
      ref={bounds ? (input) => { input?.setCustomValidity(issue ? feedback ?? "" : ""); } : undefined}
      placeholder={settingValueLabel(spec, { mode: "automatic" }, t)}
      onChange={(event) => onChange(settingInputValue(spec, event.target.value))} />
    {feedback && <span id={feedbackId} className={issue ? "asb-field-error" : "asb-field-help"}
      role={issue ? "alert" : undefined}>{feedback}</span>}
  </div>;
}
