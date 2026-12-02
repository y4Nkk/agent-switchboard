import type { ClaudeModelPreferencesCatalog, ProviderParametersCatalog, SettingsValues, SettingValue } from "../../api/client";
import type { TFunction } from "../../i18n";
import { catalogText } from "../../i18n/errors";
import { sameSettingValue } from "../../lib/setting-values";
import { settingValueLabel } from "../setting-detail";
import { changedModelPreferences, type Fragment, type ModelPreference, type ModelPreferenceValue } from "./claude-model-preferences";

export interface ParameterDraft {
  parameters: SettingsValues | null;
  claudeFragment?: Fragment;
}

export interface ParameterChange {
  key: string;
  label: string;
  before: string;
  after: string;
}

export type SaveProviderDraft<Draft> = (draft: Draft, changes: ParameterChange[]) => void;

const automatic: SettingValue = { mode: "automatic" };

function modelValueLabel(catalog: ClaudeModelPreferencesCatalog, key: ModelPreference, value: ModelPreferenceValue, t: TFunction) {
  if (value === undefined) return t("clientConfig.models.inherit");
  if (key === "autoCompactWindow") return value === "auto" ? t("clientConfig.models.nativeAuto") : String(value);
  const options = key === "effortLevel" ? catalog.effortOptions : catalog.capOptions;
  const option = options.find((item) => item.value === value);
  return option ? catalogText(option.label, t) : String(value);
}

const modelLabels = {
  effortLevel: "clientConfig.models.effort",
  maxEffortLevel: "clientConfig.models.cap",
  autoCompactWindow: "clientConfig.models.window",
} as const;

export function parameterChanges(catalog: ProviderParametersCatalog | null, baseline: ParameterDraft, draft: ParameterDraft, t: TFunction): ParameterChange[] {
  if (!catalog || !draft.parameters) return [];
  const previous = baseline.parameters?.settings ?? catalog.defaults.settings;
  const current = draft.parameters.settings;
  const settings = catalog.specs.flatMap((spec) => {
    const before = previous[spec.key] ?? automatic;
    const after = current[spec.key] ?? automatic;
    return sameSettingValue(before, after) ? [] : [{
      key: spec.key,
      label: catalogText(spec.label, t),
      before: settingValueLabel(spec, before, t),
      after: settingValueLabel(spec, after, t),
    }];
  });
  const models = catalog.claudeModelPreferences;
  if (!models) return settings;
  return [...settings, ...changedModelPreferences(draft.claudeFragment ?? {}, baseline.claudeFragment ?? {}).map(({ model, key, before, after }) => ({
    key: JSON.stringify([model, key]),
    label: t("clientConfig.models.field", { model, field: t(modelLabels[key]) }),
    before: modelValueLabel(models, key, before, t),
    after: modelValueLabel(models, key, after, t),
  }))];
}
