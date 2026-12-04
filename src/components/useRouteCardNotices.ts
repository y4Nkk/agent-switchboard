import { useState } from "react";
import type { AppKind, ConfigFileStatus, LockStatus, RouteState } from "../api/client";
import { useI18n, type TFunction } from "../i18n";
import { localizedMessageText } from "../i18n/errors";

export interface RouteNotice {
  id: string;
  text: string;
}

export interface RouteCardContent {
  status: ConfigFileStatus | undefined;
  route: RouteState | null;
  information: RouteNotice | null;
  warnings: readonly RouteNotice[];
}

function notice(app: AppKind, kind: string, text: string, ...details: unknown[]): RouteNotice {
  return { id: JSON.stringify([app, kind, ...details]), text };
}

function configurationWarnings(status: ConfigFileStatus | undefined, t: TFunction): RouteNotice[] {
  if (!status) return [];
  const { app, path, recoveryIssue, readError, exists, syntaxOk, clientSettingsError } = status;
  const warnings: RouteNotice[] = [];
  if (recoveryIssue) {
    warnings.push(notice(app, "recovery", t("providers.route.notes.recoveryBlocked", { detail: recoveryIssue }), path, recoveryIssue));
  }
  if (readError) {
    return [...warnings, notice(app, "read-error", t("providers.route.notes.readError", { detail: readError }), path, readError)];
  }
  if (!exists) return [...warnings, notice(app, "missing", t("providers.route.notes.missing"), path)];
  if (!syntaxOk) return [...warnings, notice(app, "syntax-error", t("providers.route.notes.syntaxError"), path)];
  if (clientSettingsError) {
    warnings.push(notice(app, "settings-error", t("providers.route.notes.settingsError", { detail: clientSettingsError }), path, clientSettingsError));
  }
  for (const warning of status.route?.scopeWarnings ?? []) {
    const sortedParams = Object.entries(warning.params ?? {}).sort(([left], [right]) => left.localeCompare(right));
    warnings.push(notice(app, "scope-warning", localizedMessageText(warning, t), path, warning.key, sortedParams, warning.text));
  }
  return warnings;
}

function lockWarning(app: AppKind, lock: LockStatus | undefined, t: TFunction): RouteNotice | null {
  if (!lock) return null;
  switch (lock.state) {
    case "free": return null;
    case "stale": return notice(app, "lock-stale", t("providers.route.lock.stale"), lock.pid, lock.acquiredAt);
    case "held": {
      const name = lock.processName ?? (lock.pid ? t("providers.route.lock.process", { pid: lock.pid }) : t("providers.route.lock.otherProcess"));
      return notice(app, "lock-held", t("providers.route.lock.held", { name }), lock.pid, lock.processName, lock.acquiredAt);
    }
    case "indeterminate":
      return notice(app, "lock-indeterminate", t("providers.route.lock.indeterminate", { detail: lock.reason }), lock.reason);
  }
}

function cardContent(app: AppKind, status: ConfigFileStatus | undefined, lock: LockStatus | undefined, t: TFunction): RouteCardContent {
  const readable = status && !status.readError && status.exists && status.syntaxOk;
  const information = !status ? notice(app, "not-read", t("providers.route.notes.notRead"))
    : readable && status.activeProfileId === null ? notice(app, "unlinked", t("providers.route.notes.unlinked"), status.path) : null;
  const warnings = configurationWarnings(status, t);
  const locked = lockWarning(app, lock, t);
  if (locked) warnings.push(locked);
  return { status, route: readable ? status.route : null, information, warnings };
}

function unread(card: RouteCardContent, readIds: ReadonlySet<string>): RouteCardContent {
  return {
    ...card,
    information: card.information && !readIds.has(card.information.id) ? card.information : null,
    warnings: card.warnings.filter((warning) => !readIds.has(warning.id)),
  };
}

export function useRouteCardNotices(statuses: ConfigFileStatus[] | null, locks: Partial<Record<AppKind, LockStatus>>) {
  const { t } = useI18n();
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(() => new Set());
  const codex = cardContent("codex", statuses?.find((status) => status.app === "codex"), locks.codex, t);
  const claude = cardContent("claude", statuses?.find((status) => status.app === "claude"), locks.claude, t);

  if (readIds.size > 0) {
    const present = [codex.information, ...codex.warnings, claude.information, ...claude.warnings];
    const stillRead = new Set(present.flatMap((item) => item && readIds.has(item.id) ? [item.id] : []));
    // Retire each acknowledgement when its condition clears so a recurrence is visible.
    if (stillRead.size < readIds.size) setReadIds(stillRead);
  }

  return {
    cards: { codex: unread(codex, readIds), claude: unread(claude, readIds) },
    markRead: (notices: readonly RouteNotice[]) => setReadIds((current) => new Set([...current, ...notices.map((item) => item.id)])),
  };
}
