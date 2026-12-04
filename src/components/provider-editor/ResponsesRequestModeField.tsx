import { useId } from "react";
import type { ResponsesOptions } from "../../api/client";
import { useI18n } from "../../i18n";
import { Select } from "../Select";
import { SettingsRow } from "../SettingsLayout";

type RequestMode = ResponsesOptions["requestMode"];

export function ResponsesRequestModeField({ value, busy, onChange }: {
  value: RequestMode | null;
  busy: boolean;
  onChange: (value: RequestMode) => void;
}) {
  const { t } = useI18n();
  const descriptionId = useId();
  const label = t("providers.editor.responses.requestMode");
  const description = value === null
    ? <span role="alert" className="asb-warn-text">{t("providers.editor.responses.missingNote")}</span>
    : t(value === "minimal" ? "providers.editor.responses.minimalNote" : "providers.editor.responses.standardNote");
  return <SettingsRow label={label} description={description} descriptionId={descriptionId}>
    {value !== null && <Select ariaLabel={label} ariaDescribedBy={descriptionId} value={value} disabled={busy}
      options={[
        { value: "standard", label: t("providers.editor.responses.standard") },
        { value: "minimal", label: t("providers.editor.responses.minimal") },
      ]}
      onChange={(next) => onChange(next as RequestMode)} />}
  </SettingsRow>;
}
