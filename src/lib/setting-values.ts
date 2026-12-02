import type { SettingValue } from "../api/settings";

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
