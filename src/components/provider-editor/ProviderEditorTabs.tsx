import { useI18n } from "../../i18n";
import { Tabs } from "../Tabs";
import { OFFICIAL_EDITOR_SECTIONS, PROVIDER_EDITOR_SECTIONS, type ProviderEditorSection } from "./useProviderEditorSections";

export function ProviderEditorTabs({ section, onChange, scope, busy, official }: {
  section: ProviderEditorSection; onChange: (section: ProviderEditorSection, source: "tab") => void;
  scope: string; busy: boolean; official: boolean;
}) {
  const { t } = useI18n();
  const sections = official ? OFFICIAL_EDITOR_SECTIONS : PROVIDER_EDITOR_SECTIONS;
  return <Tabs value={section} onChange={(next) => onChange(next, "tab")} scope={scope} label={t("providerEditor.sections")}
    tabs={sections.map((value) => ({ value, label: t(`providerEditor.section.${value}`),
      controls: `${scope}-${value}-panel`, disabled: busy }))} />;
}
