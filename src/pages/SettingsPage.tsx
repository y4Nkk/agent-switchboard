import { useId, type ReactNode } from "react";
import type { AppSettings } from "../api/client";
import { AppLogo } from "../components/AppLogo";
import { SETTINGS_SECTIONS, type SettingsSection } from "../app/navigation";
import type { ApplicationUpdateControl } from "../app/update-state";
import type { usePanelSlideTransition } from "../app/usePanelSlideTransition";
import { useI18n } from "../i18n";
import { AppSettingsForm } from "../components/AppSettingsForm";
import { Button } from "../components/Button";
import { ModuleHeader, WorkspaceHeader } from "../components/WorkspaceHeader";
import { Tabs } from "../components/Tabs";
import { UpdateSection } from "../components/UpdateSection";
import { ChangelogHistory } from "../components/ChangelogHistory";
import { PageErrorBoundary } from "../components/PageErrorBoundary";
import { SettingsGroup, SettingsLayout, SettingsRow } from "../components/SettingsLayout";

interface SettingsPageProps {
  active: boolean;
  section: SettingsSection;
  transition: ReturnType<typeof usePanelSlideTransition<SettingsSection>>;
  onReturnToProviders?: () => void;
  backups: ReactNode;
  clientManagement: ReactNode;
  diagnostics: ReactNode;
  egress: ReactNode;
  storage: ReactNode;
  settings: AppSettings | null;
  /** Why settings could not load; null while loading or after success. */
  loadError: string | null;
  desktopError: string | null;
  /** Re-runs the settings load after a failure. */
  onRetryLoad: () => void;
  busy: boolean;
  /** Saves one field of the currently loaded settings. */
  onPatch: (patch: Partial<AppSettings>) => Promise<boolean>;
  /** Restarts the desktop process on the user's explicit request. */
  onRestart: () => void;
  update: ApplicationUpdateControl;
}

function ApplicationSettings(props: SettingsPageProps) {
  const { settings, busy, onPatch } = props;
  const { t } = useI18n();
  return (
    <SettingsLayout>
      {settings ? (
        <AppSettingsForm settings={settings} busy={busy} onPatch={onPatch}
          desktopError={props.desktopError} onRestart={props.onRestart} />
      ) : props.loadError ? (
        <div role="alert">
          <SettingsRow label={t("settings.loadFailed", { detail: props.loadError })} description={t("settings.loadFailedDetail")}>
            <Button variant="secondary" disabled={busy} onClick={props.onRetryLoad}>{t("settings.retry")}</Button>
          </SettingsRow>
        </div>
      ) : <div className="asb-settings-skeleton" role="status" aria-label={t("settings.page.loading")}>
        <div className="asb-skeleton" />
        <div className="asb-skeleton" />
        <div className="asb-skeleton" />
      </div>}
      {props.egress}
    </SettingsLayout>
  );
}

function AboutSettings(props: SettingsPageProps) {
  return (
    <SettingsLayout>
      <SettingsGroup title={<span className="asb-about-product">
        <AppLogo className="asb-about-logo" />
        Agent Switchboard
      </span>} />
      <UpdateSection update={props.update} busy={props.busy} />
      <ChangelogHistory appVersion={props.update.state.appVersion} />
    </SettingsLayout>
  );
}

export function SettingsPage(props: SettingsPageProps) {
  const { section, transition } = props;
  const { t } = useI18n();
  const id = useId();
  const contents: Record<SettingsSection, ReactNode> = {
    application: <ApplicationSettings {...props} />,
    "client-management": props.clientManagement,
    backups: props.backups,
    storage: props.storage,
    diagnostics: props.diagnostics,
    about: <AboutSettings {...props} />,
  };
  return (
    <section className="asb-page-stack asb-settings-content" aria-label={t("nav.page.settings")}>
      <WorkspaceHeader title={t("nav.page.settings")} primary={
        <Tabs value={section} onChange={transition.select} scope={id} label={t("settings.page.categories.aria")}
          tabs={SETTINGS_SECTIONS.map((tab) => ({
            value: tab.value, label: t(tab.labelKey), controls: `${id}-${tab.value}-panel`,
          }))} />
      } primaryActions={props.onReturnToProviders ? (
        <Button variant="secondary" onClick={props.onReturnToProviders}>{t("settings.page.backToProviders")}</Button>
      ) : undefined} />
      <div ref={transition.stageRef} className="asb-slide-stage asb-settings-panels">
        {SETTINGS_SECTIONS.map(({ value, labelKey }) => {
          const titled = value === "application" || value === "about";
          return <section key={value} {...transition.panelProps(value)} className={titled ? "asb-panel" : undefined}
            id={`${id}-${value}-panel`} role="tabpanel" aria-labelledby={`${id}-${value}-tab`}>
            <PageErrorBoundary active={props.active && section === value}>
              {titled && <ModuleHeader title={t(labelKey)} />}
              {contents[value]}
            </PageErrorBoundary>
          </section>;
        })}
      </div>
    </section>
  );
}
