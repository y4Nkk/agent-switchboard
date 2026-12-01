import { useId } from "react";
import { useI18n } from "../i18n";
import { catalogText } from "../i18n/errors";
import { Button } from "./Button";
import { Input } from "./Input";
import { RadioOption } from "./RadioOption";
import type { SettingEditorRowProps } from "./SettingInput";
import { SettingsRow } from "./SettingsLayout";

export function SettingListRow({ spec, value, busy, onChange, label, description, details, children }: SettingEditorRowProps) {
  const { t } = useI18n();
  const name = useId();
  const settingName = catalogText(spec.label, t);
  const items = value.mode === "explicit" && Array.isArray(value.value)
    && value.value.every((item) => typeof item === "string") ? value.value as string[] : null;
  const update = (next: string[]) => onChange({ mode: "explicit", value: next });
  const list = items !== null && <div className="asb-setting-editor-content">
    {items.map((item, index) => <div className="asb-setting-input-row" key={index}>
      <Input code value={item} disabled={busy}
        aria-label={t("clientConfig.settings.listItem", { label: settingName, index: index + 1 })}
        aria-invalid={!item.trim()} onChange={(event) => update(items.map((old, i) => i === index ? event.target.value : old))} />
      <Button variant="secondary" disabled={busy} aria-label={t("clientConfig.settings.removeItem", { index: index + 1 })}
        onClick={() => update(items.filter((_, i) => i !== index))}>{t("clientConfig.settings.remove")}</Button>
    </div>)}
    {items.length === 0 && <span className="asb-field-help">{t("clientConfig.settings.emptyList")}</span>}
  </div>;
  return <SettingsRow label={label} description={description} details={list ? <>{list}{details}</> : details}>
    <div className="asb-segments" role="radiogroup" aria-label={settingName}>
      <RadioOption name={name} checked={value.mode === "automatic"} disabled={busy}
        label={t("clientConfig.settings.automatic")} onChange={() => onChange({ mode: "automatic" })} />
      {spec.control === "notifications" && [true, false].map((enabled) => <RadioOption key={String(enabled)}
        name={name} checked={value.mode === "explicit" && value.value === enabled} disabled={busy}
        label={t(enabled ? "clientConfig.settings.on" : "clientConfig.settings.off")}
        onChange={() => onChange({ mode: "explicit", value: enabled })} />)}
      <RadioOption name={name} checked={items !== null} disabled={busy}
        label={t("clientConfig.settings.customValue")} onChange={() => update([])} />
    </div>
    {items !== null && <Button variant="secondary" disabled={busy} onClick={() => update([...items, ""])}>
      {t("clientConfig.settings.addItem")}
    </Button>}
    {children}
  </SettingsRow>;
}
