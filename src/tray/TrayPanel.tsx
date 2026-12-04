import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, LogOut } from "lucide-react";
import { openTrayMain, quitTray, type TraySnapshot } from "../api/client";
import { AppLogo } from "../components/AppLogo";
import { Button } from "@/components/Button";
import { ClientLogo } from "@/components/ClientLogo";
import { Collapsible, CollapsibleTrigger } from "@/components/Collapsible";
import { applyAppAppearance } from "@/lib/app-appearance";
import { useI18n } from "@/i18n";
import { TrayProviderItem } from "./TrayProviderItem";
import { useTraySnapshot } from "./useTraySnapshot";
import { useTrayActions } from "./useTrayActions";
import { useTrayPanelLayout } from "./useTrayPanelLayout";

type TrayApp = "codex" | "claude";
const PREVIEW_PROVIDER_COUNT = 2;

interface TrayGroupProps {
  app: TrayApp;
  providers: TraySnapshot["providers"];
  loaded: boolean;
  busy: boolean;
  expanded: boolean;
  switchingId: string | null;
  armedId: string | null;
  refreshingId: string | null;
  onToggle: () => void;
  onSwitch: (providerId: string) => void;
  onRefreshUsage: (provider: TraySnapshot["providers"][number]) => void;
}

function TrayGroup({
  app, providers, loaded, busy, expanded, switchingId, armedId, refreshingId, onToggle, onSwitch, onRefreshUsage,
}: TrayGroupProps) {
  const label = app === "codex" ? "Codex" : "Claude Code";
  const { t } = useI18n();
  const contentId = useId();
  const ordered = [...providers].sort((left, right) => Number(right.active) - Number(left.active));
  const additional = ordered.slice(PREVIEW_PROVIDER_COUNT);
  const renderProvider = (provider: TraySnapshot["providers"][number]) => (
    <TrayProviderItem
      key={provider.id}
      provider={provider}
      busy={busy}
      switchingId={switchingId}
      armedId={armedId}
      refreshingId={refreshingId}
      onSwitch={() => onSwitch(provider.id)}
      onRefreshUsage={() => onRefreshUsage(provider)}
    />
  );

  return (
    <section aria-label={label} className="tray-group">
      <h2 className="tray-group-heading"><ClientLogo app={app} className="tray-client-logo" />{label}</h2>
      {loaded && providers.length === 0 && <p className="tray-group-empty">{t("tray.emptyGroup")}</p>}
      {ordered.slice(0, PREVIEW_PROVIDER_COUNT).map(renderProvider)}
      {additional.length > 0 && (
        <>
          <CollapsibleTrigger
            className="asb-collapsible-summary tray-group-toggle"
            open={expanded}
            onOpenChange={onToggle}
            contentId={contentId}
            disabled={busy}
            label={expanded ? t("tray.collapseProviders") : t("tray.moreProviders", { count: additional.length })}
          />
          <Collapsible open={expanded} id={contentId}>
            {additional.map(renderProvider)}
          </Collapsible>
        </>
      )}
    </section>
  );
}

function TrayPanelContent({ snapshot, readError, initialized, refresh }: {
  snapshot: TraySnapshot | null;
  readError: string | null;
  initialized: boolean;
  refresh: () => Promise<void>;
}) {
  const { t } = useI18n();
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [expandedApp, setExpandedApp] = useState<TrayApp | null>(null);
  const resetGroups = useCallback(() => {
    setExpandedApp(null);
    if (list.current) list.current.scrollTop = 0;
  }, []);
  const { error: actionError, setError, pending, armedId, disarm, run, requestSwitch, refreshUsage } =
    useTrayActions(refresh, resetGroups);
  const busy = pending !== null || snapshot?.switching === true;
  const error = actionError ?? readError ?? snapshot?.error ?? null;
  const providers = snapshot?.providers ?? [];
  const armedProvider = providers.find((provider) => provider.id === armedId && !provider.active);
  const switchingId = pending?.kind === "switch" ? pending.providerId : null;
  const refreshingId = pending?.kind === "refresh" ? pending.providerId : null;
  const toggleGroup = (app: TrayApp) => {
    disarm();
    setExpandedApp((current) => current === app ? null : app);
  };
  useLayoutEffect(() => { applyAppAppearance(snapshot?.settings ?? null); }, [snapshot?.settings]);
  useTrayPanelLayout(panel, list, initialized, setError);
  return (
    <div ref={panel} className="tray-panel" aria-label={t("tray.panel.aria")}>
      <header className="tray-header">
        <AppLogo className="tray-app-logo" />
        <span className="tray-app-name">Agent Switchboard</span>
      </header>
      <div role="status" className="tray-switch-announcement">
        {armedProvider ? t("tray.provider.confirmSwitch", { name: armedProvider.name }) : null}
      </div>
      {error && <div role="alert" className="tray-error">{error}
        <Button variant="secondary" disabled={busy} onClick={() => void run({ kind: "panel" }, refresh)}>{t("tray.retry")}</Button></div>}
      <div ref={list} className="tray-list">
        <div>
          {!snapshot && !readError && <p role="status" className="tray-loading">{t("tray.loading")}</p>}
          {(["codex", "claude"] as const).map((app) => (
            <TrayGroup
              key={app}
              app={app}
              providers={providers.filter((provider) => provider.app === app)}
              loaded={snapshot !== null}
              busy={busy}
              expanded={expandedApp === app}
              switchingId={switchingId}
              armedId={armedProvider?.id ?? null}
              refreshingId={refreshingId}
              onToggle={() => toggleGroup(app)}
              onSwitch={requestSwitch}
              onRefreshUsage={refreshUsage}
            />
          ))}
        </div>
      </div>
      <footer className="tray-footer">
        <Button variant="unstyled" className="tray-ghost-button" disabled={busy} onClick={() => void run({ kind: "panel" }, openTrayMain)}>
          <ArrowUpRight size={16} aria-hidden="true" />
          {t("tray.openMain")}
        </Button>
        <Button variant="unstyled" className="tray-ghost-button" disabled={busy} onClick={() => void run({ kind: "panel" }, quitTray)}><LogOut size={16} aria-hidden="true" />{t("tray.quit")}</Button>
      </footer>
    </div>
  );
}

/** Snapshot loading commits the language before publishing the first content. */
export function TrayPanel() {
  const { snapshot, error: readError, initialized, refresh } = useTraySnapshot();
  return <TrayPanelContent snapshot={snapshot} readError={readError} initialized={initialized} refresh={refresh} />;
}
