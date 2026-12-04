import type { SettingSpec, SettingValue } from "../api/settings";

export function sameConfigValue(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (Array.isArray(left)) return Array.isArray(right) && left.length === right.length
    && left.every((value, index) => sameConfigValue(value, right[index]));
  if (left === null || right === null || typeof left !== "object" || typeof right !== "object" || Array.isArray(right)) return false;
  const entries = Object.entries(left).filter(([, value]) => value !== undefined);
  const fields = right as Record<string, unknown>;
  return entries.length === Object.values(fields).filter((value) => value !== undefined).length
    && entries.every(([key, value]) => Object.hasOwn(fields, key) && sameConfigValue(value, fields[key]));
}

export function sameSettingValue(left: SettingValue, right: SettingValue): boolean {
  return left.mode === right.mode && (left.mode === "automatic"
    || (right.mode === "explicit" && sameConfigValue(left.value, right.value)));
}

function integerFromText(text: string): number {
  return /^[0-9]+$/.test(text) ? Number(text) : NaN;
}

export function settingInputValue(spec: SettingSpec, text: string): SettingValue {
  if (text === "") return { mode: "automatic" };
  const number = spec.control === "integer" ? integerFromText(text) : NaN;
  return { mode: "explicit", value: Number.isSafeInteger(number) ? number : text };
}

export type IntegerSettingIssue = "minimum" | "range" | "tooLarge";

export function integerSettingIssue(spec: SettingSpec, value?: SettingValue): IntegerSettingIssue | null {
  if (!("bounds" in spec) || value?.mode !== "explicit") return null;
  const { min, max } = spec.bounds;
  const typed = typeof value.value === (spec.control === "integer" ? "number" : "string");
  const number = typeof value.value === "number" ? value.value
    : typeof value.value === "string" ? integerFromText(value.value) : NaN;
  if (typed && Number.isInteger(number) && number >= min && number <= max.value) return null;
  if (max.kind !== "technical") return "range";
  return number > max.value ? "tooLarge" : "minimum";
}
