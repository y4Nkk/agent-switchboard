import { useEffect, useId, useState } from "react";
import type { CodexOfficialQuota } from "../api/client";
import { useI18n } from "../i18n";
import { Input } from "./Input";
import { QuotaWindowsTable } from "./QuotaWindowsTable";
import { SettingsRow } from "./SettingsLayout";
import type { CachedQuery } from "./use-cached-query";

interface Props {
  quota: CachedQuery<CodexOfficialQuota>;
  profileName: string;
  /** Backend auto-refresh cadence in minutes; 0 disables automatic queries. */
  refreshIntervalMinutes: number;
  /** Persists a committed interval on the owning profile; false restores the
   * previous value. */
  onSaveInterval: (minutes: number) => Promise<boolean>;
}

function QuotaRefreshInterval({
  refreshIntervalMinutes,
  onSaveInterval,
}: Pick<Props, "refreshIntervalMinutes" | "onSaveInterval">) {
  const { t } = useI18n();
  const id = useId();
  const noteId = `${id}-note`;
  const unitId = `${id}-unit`;
  const [intervalText, setIntervalText] = useState(() => String(refreshIntervalMinutes));
  const [savingInterval, setSavingInterval] = useState(false);
  useEffect(() => {
    setIntervalText(String(refreshIntervalMinutes));
  }, [refreshIntervalMinutes]);

  /** Commits the free-form interval; anything outside whole minutes within
   * 0–1440, or a rejected save, reverts to the persisted value. Zero saves as
   * the profile's absent interval, the single manual-only representation. */
  const commitInterval = async () => {
    if (savingInterval) return;
    const text = intervalText.trim();
    if (!/^\d+$/.test(text) || Number(text) > 1440) {
      setIntervalText(String(refreshIntervalMinutes));
      return;
    }
    const minutes = Number(text);
    if (minutes === refreshIntervalMinutes) return;
    setSavingInterval(true);
    try {
      if (!(await onSaveInterval(minutes))) {
        setIntervalText(String(refreshIntervalMinutes));
      }
    } finally {
      setSavingInterval(false);
    }
  };

  return (
    <SettingsRow label={<label htmlFor={id}>{t("codex.quota.intervalLabel")}</label>}
      description={t("codex.quota.intervalNote")} descriptionId={noteId}>
      <div className="asb-field is-narrow">
        <Input id={id} type="number" min={0} max={1440} step={1}
          aria-describedby={`${unitId} ${noteId}`}
          value={intervalText}
          disabled={savingInterval}
          onChange={(event) => setIntervalText(event.target.value)}
          onBlur={() => void commitInterval()}
          onKeyDown={(event) => {
            if (event.key === "Enter") void commitInterval();
          }} />
      </div>
      <span id={unitId} className="asb-scope-note">{t("codex.quota.intervalUnit")}</span>
    </SettingsRow>
  );
}

/** Row summary and details consume the same read; only the row owns polling. */
export function CodexOfficialQuotaPanel({
  quota,
  profileName,
  refreshIntervalMinutes,
  onSaveInterval,
}: Props) {
  const { t } = useI18n();
  const { data: reading } = quota;
  const showsWindows = (reading?.windows.length ?? 0) > 0;
  return (
    <section className="asb-official-quota" aria-label={t("codex.quota.panelAria", { name: profileName })}>
      <header className="asb-provider-usage-head">
        <div className="asb-provider-usage-title">
          <h3 className="asb-section-title">{t("codex.quota.title")}</h3>
        </div>
      </header>
      <QuotaRefreshInterval refreshIntervalMinutes={refreshIntervalMinutes} onSaveInterval={onSaveInterval} />
      {showsWindows && (
        <QuotaWindowsTable
          windows={reading!.windows}
          ariaLabel={t("codex.quota.panelAria", { name: profileName })}
        />
      )}
    </section>
  );
}
