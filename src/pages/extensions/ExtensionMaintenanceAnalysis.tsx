import { useEffect, useRef, useState, type ReactNode } from "react";
import type { CommandError } from "../../api/client";
import {
  analyzeMaintenance, listMaintenanceProviders, type MaintenanceAdvice, type MaintenanceIssue,
  type MaintenanceIssueGroup, type MaintenanceProvider,
} from "../../api/extensions/maintenance";
import { Button } from "../../components/Button";
import { Select } from "../../components/Select";
import { SettingsGroup, SettingsRow } from "../../components/SettingsLayout";
import { useI18n } from "../../i18n";
import { errorText } from "../../i18n/errors";
import { clientName } from "../../lib/client-name";

type ProviderState = { providers: MaintenanceProvider[] } | { error: unknown };

function useMaintenanceProviders() {
  const [state, setState] = useState<ProviderState | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void listMaintenanceProviders().then(
      (providers) => { if (live) setState({ providers }); },
      (error: unknown) => { if (live) setState({ error }); },
    );
    return () => { live = false; };
  }, [attempt]);
  return {
    state,
    refresh: () => { setState(null); setAttempt((value) => value + 1); },
  };
}

const providerKey = ({ app, profileId }: MaintenanceProvider) => `${app}:${profileId}`;

export function ExtensionMaintenanceAnalysis({ groups, disabled, busy, onBusyChange, renderAction }: {
  groups: MaintenanceIssueGroup[];
  disabled: boolean;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  renderAction: (issue: MaintenanceIssue) => ReactNode;
}) {
  const { t, language } = useI18n();
  const { state, refresh } = useMaintenanceProviders();
  const [selected, setSelected] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<{ signature: string; details: MaintenanceAdvice[] } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const running = useRef(false);
  const providers = state && "providers" in state ? state.providers : [];
  const provider = providers.find((entry) => providerKey(entry) === selected) ?? providers[0];
  const signature = JSON.stringify([provider && providerKey(provider), language, groups]);
  const analyze = async () => {
    if (!provider || disabled || running.current) return;
    running.current = true;
    onBusyChange(true);
    setError(null);
    setAnalysis(null);
    try {
      const details = await analyzeMaintenance(provider, language, groups);
      setAnalysis({ signature, details });
    } catch (caught) {
      setError(caught);
      if (caught && (caught as CommandError).code === "extension-maintenance-provider-changed") refresh();
    } finally {
      running.current = false;
      onBusyChange(false);
    }
  };
  const loadError = state && "error" in state ? state.error : null;
  const message = error || loadError;
  return <SettingsGroup title={t("extensions.maintenance.aiTitle")} busy={busy}>
    {provider ? <SettingsRow label={t("extensions.maintenance.activeProvider")}
      description={t("extensions.maintenance.aiPrivacy")}
      field={<Select value={providerKey(provider)} options={providers.map((entry) => ({
        value: providerKey(entry), label: `${clientName(entry.app)} · ${entry.name}`,
      }))} ariaLabel={t("extensions.maintenance.activeProvider")} disabled={busy || disabled}
        onChange={(value) => { setSelected(value); setError(null); }} />}>
      <Button variant="secondary" disabled={busy || disabled} onClick={() => void analyze()}>
        {t(busy ? "extensions.maintenance.analyzing" : "extensions.maintenance.analyze")}
      </Button>
    </SettingsRow> : <SettingsRow label={t(state ? "extensions.maintenance.noProvider" : "extensions.maintenance.readingProviders")}>
      {state && <Button variant="secondary" disabled={disabled} onClick={refresh}>
        {t("extensions.maintenance.refreshProviders")}
      </Button>}
    </SettingsRow>}
    {message != null && <p className="asb-warn-text" role="alert">{errorText(message, t)}</p>}
    {analysis?.signature === signature && <>
      <p role="status">{t("extensions.maintenance.aiOrder")}</p>
      {analysis.details.map(({ index, advice }) => {
        const { issue } = groups[index];
        return <SettingsRow key={issue} label={t(`extensions.maintenance.issue.${issue}`)} description={advice}>
          {renderAction(issue)}
        </SettingsRow>;
      })}
    </>}
  </SettingsGroup>;
}
