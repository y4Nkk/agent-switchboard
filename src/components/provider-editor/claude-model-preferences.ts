export type Fragment = Record<string, unknown>;
export type ModelPreference = "effortLevel" | "maxEffortLevel" | "autoCompactWindow";
export const modeledPreferences: ModelPreference[] = ["effortLevel", "maxEffortLevel", "autoCompactWindow"];
export type ModelPreferenceValue = string | number | undefined;

export function object(value: unknown): Fragment {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Fragment : {};
}

/** Update one modeled leaf without replacing a model's other native preferences. */
export function withModelPreference(fragment: Fragment, model: string, key: ModelPreference, value: string | number | undefined): Fragment {
  let models = { ...object(fragment.modelSettings) };
  const preferences = { ...object(models[model]) };
  if (value === undefined) delete preferences[key];
  else preferences[key] = value;
  if (Object.keys(preferences).length) models = { ...models, [model]: preferences };
  else delete models[model];
  const next = { ...fragment };
  if (Object.keys(models).length) next.modelSettings = models;
  else delete next.modelSettings;
  return next;
}

export function modelPreferenceValue(preferences: Fragment, key: ModelPreference): ModelPreferenceValue {
  const value = preferences[key];
  return typeof value === "string" || typeof value === "number" ? value : undefined;
}

export function preferenceModelNames(fragment: Fragment, baseline: Fragment): string[] {
  const entries = [...Object.entries(object(fragment.modelSettings)), ...Object.entries(object(baseline.modelSettings))];
  return [...new Set(entries.filter(([, value]) => modeledPreferences.some((key) => key in object(value)))
    .map(([name]) => name))];
}

export function changedModelPreferences(fragment: Fragment, baseline: Fragment) {
  const models = object(fragment.modelSettings);
  const saved = object(baseline.modelSettings);
  return preferenceModelNames(fragment, baseline).flatMap((model) => modeledPreferences.flatMap((key) => {
    const before = modelPreferenceValue(object(saved[model]), key);
    const after = modelPreferenceValue(object(models[model]), key);
    return before === after ? [] : [{ model, key, before, after }];
  }));
}

export function restoreModelPreferences(fragment: Fragment, baseline: Fragment): Fragment {
  return changedModelPreferences(fragment, baseline).reduce(
    (next, { model, key, before }) => withModelPreference(next, model, key, before), fragment,
  );
}
