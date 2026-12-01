import type { ResponsesOptions } from "../../api/client";
import { useI18n } from "../../i18n";
import { Select } from "../Select";
import { SettingsGroup, SettingsRow } from "../SettingsLayout";

interface Props {
  options: ResponsesOptions | null;
  busy: boolean;
  onChange: (next: ResponsesOptions) => void;
}

export function ResponsesOptionsFields({ options, busy, onChange }: Props) {
  const { t } = useI18n();
  const minimal = options?.requestMode === "minimal";
  return (
    <SettingsGroup title={t("providers.editor.responses.title")} description={options ? t("providers.editor.responses.transportNote")
      : <span role="alert" className="asb-warn-text">{t("providers.editor.responses.missingNote")}</span>}>
      {options && <SettingsRow label={t("providers.editor.responses.requestMode")}
        description={t(minimal ? "providers.editor.responses.minimalNote" : "providers.editor.responses.standardNote")}>
            <Select ariaLabel={t("providers.editor.responses.requestMode")} value={options.requestMode} disabled={busy}
              options={[{ value: "standard", label: t("providers.editor.responses.standard") }, { value: "minimal", label: t("providers.editor.responses.minimal") }]}
              onChange={(value) => {
                const requestMode = value as ResponsesOptions["requestMode"];
                onChange({ requestMode });
              }} />
      </SettingsRow>}
    </SettingsGroup>
  );
}
