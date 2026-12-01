import type {
  AppKind, ClientSettingsEditor, CodexPermissionProfileIssue, CodexSubagentSettings, CodexSubagentSettingsSnapshot,
  ConfigFileStatus, ConfigValue, SettingValue,
} from "../api/client";
import { useI18n } from "../i18n";
import { catalogText } from "../i18n/errors";
import { AppDialog } from "./AppDialog";
import { Button } from "./Button";
import { CodePreview } from "./CodePreview";
import { InfoIcon } from "./icons";
import { Tooltip } from "./Tooltip";

type SettingEntry = [key: string, value: ConfigValue];
type GroupCodePreview =
  | { kind: "values"; values: Record<string, SettingValue | undefined> }
  | { kind: "invalidPermissionProfile"; issue: CodexPermissionProfileIssue };

export const codexPermissionProfileTitle = "clientConfig.permissions.title";
export const codexSubagentSettingsTitle = "codex.subagentPanel.title";

export function ClientSettingsCodeButton({ groupTitle, onClick, disabled }: {
  groupTitle: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const label = t("clientConfig.settings.viewGroupCode", { group: groupTitle });
  return <Tooltip label={label} asChild>
    <Button variant="icon" size="compact" aria-label={label} aria-haspopup="dialog" disabled={disabled} onClick={onClick}>
      <InfoIcon />
    </Button>
  </Tooltip>;
}

export function clientSettingsGroupPreview(group: string, { editor, status, actualValues, subagents }: {
  editor?: ClientSettingsEditor;
  status?: ConfigFileStatus;
  actualValues?: Record<string, SettingValue>;
  subagents?: CodexSubagentSettingsSnapshot;
}): GroupCodePreview | undefined {
  if (group === codexPermissionProfileTitle) {
    const selection = status ? status.codexPermissionProfile?.selection : editor?.source?.permissionProfile;
    if (!selection) return undefined;
    if (selection.kind === "invalid") return { kind: "invalidPermissionProfile", issue: selection.issue };
    const entry = editor?.directory.find(({ title }) => title === "ownership.directory.permissionProfiles.title");
    const path = entry?.paths[0];
    if (!path) return undefined;
    return { kind: "values", values: { [path]: selection.kind === "selected" ? { mode: "explicit", value: selection.name } : undefined } };
  }
  if (group === codexSubagentSettingsTitle) {
    if (!subagents) return undefined;
    const fields = Object.keys(subagents.paths) as (keyof CodexSubagentSettings)[];
    return { kind: "values", values: Object.fromEntries(fields.map((field) => [subagents.paths[field], subagents.settings[field]])) };
  }
  if (!editor || !actualValues) return undefined;
  return { kind: "values", values: Object.fromEntries(editor.specs.filter((spec) => spec.group === group)
    .map(({ key }) => [key, actualValues[key]])) };
}

function tomlString(value: string): string {
  return JSON.stringify(value).replace(/\x7f/g, "\\u007f");
}

function tomlKey(key: string): string {
  return /^[A-Za-z0-9_-]+$/.test(key) ? key : tomlString(key);
}

function tomlValue(value: ConfigValue): string {
  if (typeof value === "string") return tomlString(value);
  if (Array.isArray(value)) return "[" + value.map(tomlValue).join(", ") + "]";
  if (typeof value === "object") {
    const fields = Object.entries(value).map(([key, item]) => `${tomlKey(key)} = ${tomlValue(item)}`);
    return "{ " + fields.join(", ") + " }";
  }
  return String(value);
}

function jsonSettings(entries: SettingEntry[]): Record<string, ConfigValue> {
  const fields: SettingEntry[] = [];
  const branches = new Map<string, SettingEntry[]>();
  for (const [key, value] of entries) {
    const dot = key.indexOf(".");
    if (dot === -1) {
      fields.push([key, value]);
      continue;
    }
    const parent = key.slice(0, dot);
    const children = branches.get(parent) ?? [];
    children.push([key.slice(dot + 1), value]);
    branches.set(parent, children);
  }
  for (const [key, children] of branches) fields.push([key, jsonSettings(children)]);
  return Object.fromEntries(fields);
}

export function ClientSettingsCodeDialog({ app, group, preview, onClose }: {
  app: AppKind;
  group: string;
  preview?: GroupCodePreview;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const title = t("clientConfig.settings.groupCodeTitle", { group: catalogText(group, t) });
  const values = preview?.kind === "values" ? preview.values : undefined;
  const entries: SettingEntry[] = [];
  const unset: string[] = [];
  for (const [key, value] of Object.entries(values ?? {})) {
    if (value?.mode === "explicit") entries.push([key, value.value]);
    else unset.push(key);
  }
  const available = values !== undefined && entries.length + unset.length > 0;
  const code = entries.length > 0 && (app === "codex"
    ? entries.map(([key, value]) => `${key.split(".").map(tomlKey).join(".")} = ${tomlValue(value)}`).join("\n")
    : JSON.stringify(jsonSettings(entries), null, 2));
  return <AppDialog title={title} onClose={onClose} busy={false} wide>
    {preview?.kind === "invalidPermissionProfile"
      ? <p className="asb-field-error">{t(`clientConfig.permissions.${preview.issue}`)}</p>
      : code ? <CodePreview target={app === "codex" ? "config.toml" : "settings.json"} content={code} fitContent />
      : <p className={available ? "asb-field-help" : "asb-field-error"}>
        {t(available ? "clientConfig.settings.groupCodeEmpty" : "clientConfig.settings.groupCodeUnavailable")}
      </p>}
    {code && unset.length > 0 && <p className="asb-field-help">
      {t("clientConfig.settings.groupCodeUnsetFields", { keys: unset.join(", ") })}
    </p>}
  </AppDialog>;
}
