import type { ProviderConversion, UsageQuery } from "../../api/client";
import { selectedConversionUsage } from "../../lib/provider-conversion";
import { useI18n } from "../../i18n";
import { localizedMessageText } from "../../i18n/errors";
import { Checkbox } from "../Checkbox";
import { SettingsGroup } from "../SettingsLayout";

export function ProviderConversionSummary({ conversion, busy, usageQuery, onUsageChange }: {
  conversion: ProviderConversion; busy: boolean; usageQuery: UsageQuery | null;
  onUsageChange: (query: UsageQuery | null) => void;
}) {
  const { t } = useI18n();
  const target = conversion.targetApp === "codex" ? "Codex" : "Claude";
  const source = conversion.source.app === "codex" ? "Codex" : "Claude";
  return <SettingsGroup title={t("providers.conversion.from", { source, name: conversion.source.name, target })}
    description={t("providers.conversion.snapshot")}
    actions={conversion.usageQuery && <Checkbox label={t("providers.conversion.copyUsage")} checked={usageQuery !== null}
      disabled={busy} onChange={(checked) => onUsageChange(selectedConversionUsage(conversion.usageQuery, checked))} />}>
      {conversion.notices.length > 0 && <ul>{conversion.notices.map((notice, index) =>
        <li key={`${notice.key}-${index}`}>{localizedMessageText(notice, t)}</li>)}</ul>}
  </SettingsGroup>;
}
