import assert from "node:assert/strict";
import type { SettingSpec } from "../src/api/settings.ts";
import { messages } from "../src/i18n/messages.ts";
import { LEVEL_FILTERS, LOG_LEVEL_OPTIONS, RUNTIME_LOG_ACTION_LABELS,
  RUNTIME_LOG_LEVEL_LABELS } from "../src/lib/runtime-log-labels.ts";
import { integerSettingIssue, settingInputValue } from "../src/lib/setting-values.ts";
import { providerDiagnostic } from "./fixtures/provider-diagnostic.ts";

interface NativeContract {
  runtimeActions: string[];
  runtimeLevels: string[];
  runtimeSeverities: string[];
  settings: { client: { specs: SettingSpec[] }; provider: { specs: SettingSpec[] } }[];
  diagnostic: unknown;
}

function exactValues(actual: string[], expected: string[], context: string) {
  assert.equal(new Set(actual).size, actual.length, `${context}: duplicate frontend value`);
  assert.deepEqual([...actual].sort(), [...expected].sort(), context);
}

let checkedLabels = 0;
function label(key: string) {
  assert.ok(Object.hasOwn(messages, key), `Missing frontend message: ${key}`);
  const entry = messages[key as keyof typeof messages];
  assert.equal(entry.length, 2, key);
  for (const text of entry) {
    assert.ok(text.trim(), `Empty frontend message: ${key}`);
    assert.doesNotMatch(text, /\{\w+\}/, `Catalog labels cannot require interpolation: ${key}`);
  }
  checkedLabels++;
}

function catalog(value: unknown): void {
  if (typeof value === "string" && value.startsWith("ownership.")) label(value);
  else if (Array.isArray(value)) value.forEach(catalog);
  else if (value !== null && typeof value === "object") Object.values(value).forEach(catalog);
}

function checkIntegerCatalog(specs: SettingSpec[]) {
  for (const spec of specs) {
    if (spec.control !== "integer" && spec.control !== "stringInteger") continue;
    const { min, max } = spec.bounds;
    assert.ok(Number.isSafeInteger(min) && Number.isSafeInteger(max.value) && min <= max.value, spec.key);
    assert.ok(["technical", "percentage", "tokens"].includes(max.kind), spec.key);
    assert.deepEqual(settingInputValue(spec, ""), { mode: "automatic" }, spec.key);
    for (const text of [String(min), String(max.value)]) {
      const value = settingInputValue(spec, text);
      assert.deepEqual(value, { mode: "explicit", value: spec.control === "integer" ? Number(text) : text }, spec.key);
      assert.equal(integerSettingIssue(spec, value), null, spec.key);
    }
    const decimal = `${max.value}.5`;
    const invalid = settingInputValue(spec, decimal);
    assert.deepEqual(invalid, { mode: "explicit", value: decimal }, spec.key);
    assert.equal(integerSettingIssue(spec, invalid), max.kind === "technical" ? "minimum" : "range", spec.key);
    const overflow = settingInputValue(spec, String(max.value + 1));
    assert.equal(integerSettingIssue(spec, overflow), max.kind === "technical" ? "tooLarge" : "range", spec.key);
  }
}

process.stdin.setEncoding("utf8");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const native: NativeContract = JSON.parse(input);
exactValues(Object.keys(RUNTIME_LOG_ACTION_LABELS), native.runtimeActions, "runtime log actions");
exactValues(Object.keys(RUNTIME_LOG_LEVEL_LABELS), native.runtimeLevels, "runtime log levels");
exactValues(LOG_LEVEL_OPTIONS.map((option) => option.value), native.runtimeLevels, "recording levels");
exactValues(LEVEL_FILTERS.map((option) => option.value), ["all", ...native.runtimeSeverities], "severity filters");
Object.values(RUNTIME_LOG_ACTION_LABELS).forEach(label);
Object.values(RUNTIME_LOG_LEVEL_LABELS).forEach(label);
LEVEL_FILTERS.forEach((option) => label(option.labelKey));
const logLabels = checkedLabels;
catalog(native.settings);
for (const { client, provider } of native.settings) {
  checkIntegerCatalog(client.specs);
  checkIntegerCatalog(provider.specs);
}
assert.deepEqual(native.diagnostic, providerDiagnostic, "request diagnostic wire fields and fixture must match");
assert.ok(checkedLabels > logLabels, "settings labels must be checked");
console.log(`ok: native log values, diagnostic fields and ${checkedLabels} renderer labels match`);
