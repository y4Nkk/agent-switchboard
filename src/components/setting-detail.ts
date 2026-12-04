import type { SettingSpec, SettingValue } from "../api/client";
import type { MessageKey, TFunction } from "../i18n";
import { catalogText } from "../i18n/errors";

export function settingValueLabel(spec: SettingSpec, value: SettingValue, t: TFunction): string {
  if (value.mode === "automatic") {
    return t(spec.key === "env.API_TIMEOUT_MS" ? "providers.label.clientDefault" : "clientConfig.settings.automatic");
  }
  if (spec.control === "approvalPolicy" && typeof value.value === "object" && !Array.isArray(value.value)) {
    const fields = value.value.granular;
    if (typeof fields === "object" && !Array.isArray(fields)) return t("clientConfig.settings.granularSummary", {
      enabled: Object.values(fields).filter((enabled) => enabled === true).length, total: spec.options.length,
    });
  }
  if (spec.control === "toggle") return t(value.value === true ? "clientConfig.settings.on" : "clientConfig.settings.off");
  const option = spec.options.find((choice) => choice.value === value.value);
  if (option) return catalogText(option.label, t);
  if (value.value === "") return t("clientConfig.settings.emptyText");
  return typeof value.value === "object" ? JSON.stringify(value.value) : String(value.value);
}

const details = {
  "approval_policy": "clientConfig.settings.approvalPolicyHelp",
  "tui.theme": "clientConfig.settings.themeHelp",
  "tui.auto_recap": "clientConfig.settings.recapHelp",
  "tui.notification_method": "clientConfig.settings.notificationMethodHelp",
  "tui.notification_condition": "clientConfig.settings.notificationConditionHelp",
  "permissions.defaultMode": "clientConfig.settings.permissionModeHelp",
  "permissions.allow": "clientConfig.settings.permissionsHelp",
  "permissions.ask": "clientConfig.settings.permissionsHelp",
  "permissions.deny": "clientConfig.settings.permissionsHelp",
  "permissions.additionalDirectories": "clientConfig.settings.directoriesHelp",
  "permissions.blockReadsOutsideWorkingDirectories": "clientConfig.settings.blockReadsHelp",
  "permissions.blockWritesOutsideWorkingDirectories": "clientConfig.settings.blockWritesHelp",
  "sandbox.allowUnsandboxedCommands": "clientConfig.settings.unsandboxedHelp",
  "sandbox.failIfUnavailable": "clientConfig.settings.failSandboxHelp",
  "defaultShell": "clientConfig.settings.defaultShellHelp",
  "plansDirectory": "clientConfig.settings.plansHelp",
  "cleanupPeriodDays": "clientConfig.settings.cleanupHelp",
  "attribution.commit": "clientConfig.settings.emptyAttribution",
  "attribution.pr": "clientConfig.settings.emptyAttribution",
  "outputStyle": "clientConfig.settings.outputStyleHelp",
  "features.ultrafast_mode": "clientConfig.settings.ultrafastHelp",
  "model_auto_compact_token_limit": "clientConfig.settings.codexCompactLimitHelp",
  "model_post_turn_compact_threshold_percent": "clientConfig.settings.postTurnCompactHelp",
  "env.CLAUDE_CODE_MAX_OUTPUT_TOKENS": "clientConfig.settings.outputLimitHelp",
  "maxEffortLevel": "clientConfig.settings.effortCapHelp",
  "promptCacheTtl": "clientConfig.settings.cacheTtlHelp",
  "subagentPromptCacheTtl": "clientConfig.settings.cacheTtlHelp",
} as const satisfies Record<string, MessageKey>;

export function settingDetail(key: string, t: TFunction): string | undefined {
  const message = details[key as keyof typeof details];
  if (message) return t(message);
  if (key.startsWith("sandbox.filesystem.")) return t("clientConfig.settings.sandboxPathsHelp");
  if (key.startsWith("sandbox.network.")) return t("clientConfig.settings.sandboxDomainsHelp");
  return undefined;
}
