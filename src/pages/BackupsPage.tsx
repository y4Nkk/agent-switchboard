import { useEffect, useState } from "react";
import type { BackupRecord, ConfigWriteRecord } from "../api/client";
import type { useCloudBackup } from "../app/useCloudBackup";
import { BackupArchiveArt } from "../components/BackupArchiveArt";
import { BackupCleanup } from "../components/BackupCleanup";
import { BackupHistory } from "../components/BackupHistory";
import { Button } from "../components/Button";
import { CloudBackupPanel } from "../components/CloudBackupPanel";
import { SettingsGroup, SettingsLayout } from "../components/SettingsLayout";
import { Tabs } from "../components/Tabs";
import { Time } from "../components/Time";
import { ModuleHeader } from "../components/WorkspaceHeader";
import { useWorkspaceVisibility } from "../hooks/use-workspace-visibility";
import { usePanelSlideTransition } from "../app/usePanelSlideTransition";
import { useI18n } from "../i18n";
import { clientName } from "../lib/client-name";

interface BackupsPageProps {
  records: BackupRecord[];
  busy: boolean;
  active: boolean;
  recoveryRequest: number;
  configurationReady: boolean;
  recoveryBackupId: string | null;
  lastSwitch: ConfigWriteRecord | null;
  cloudBackup: ReturnType<typeof useCloudBackup>;
  onRestore: (backupId: string, transactionOnly: boolean) => Promise<void>;
  onUndo: (lastSwitch: ConfigWriteRecord) => void;
  onOpenDir: () => void;
  /** Refreshes the record list after a bulk cleanup reclaimed backups. */
  onCleaned: () => void;
}

const BACKUP_TABS = ["local", "cloud", "cleanup"] as const;
type BackupTab = typeof BACKUP_TABS[number];

function LastWrite({ lastSwitch, busy, configurationReady, onUndo }: {
  lastSwitch: ConfigWriteRecord;
  busy: boolean;
  configurationReady: boolean;
  onUndo: (lastSwitch: ConfigWriteRecord) => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <p className="asb-backup-last-write">
        {t("backup.lastSwitch.prefix", { app: clientName(lastSwitch.app) })}
        {lastSwitch.operation === "projection" && lastSwitch.profileName
          ? t("backup.lastSwitch.projectionNamed", { name: lastSwitch.profileName })
          : lastSwitch.operation === "projection"
            ? t("backup.lastSwitch.projectionPlain")
            : lastSwitch.operation === "restore"
              ? t("backup.lastSwitch.restored")
              : t("backup.lastSwitch.gatewayPort")}
        {t("backup.lastSwitch.timeBefore")}
        <Time iso={lastSwitch.at} />
        {t("backup.lastSwitch.timeAfter")}
      </p>
      {lastSwitch.operation !== "gatewayPortChange" && (
        <Button variant="danger" disabled={busy || !configurationReady} onClick={() => onUndo(lastSwitch)}>
          {lastSwitch.profileName ? t("backup.undoSwitch") : t("backup.undoWrite")}
        </Button>
      )}
    </>
  );
}

function LocalArchive({ records, lastSwitch, busy, configurationReady, active, onUndo }: Pick<BackupsPageProps,
  "records" | "lastSwitch" | "busy" | "configurationReady" | "active" | "onUndo">) {
  const { t } = useI18n();
  return <div className="asb-backup-hero">
    <div className="asb-backup-hero-art"><BackupArchiveArt kind="local" active={active} /></div>
    <div className="asb-backup-hero-copy">
      <span className="asb-backup-history-count asb-num">
        {records.length ? t("backup.history.count", { count: records.length }) : t("backup.history.empty")}
      </span>
      {lastSwitch && <LastWrite lastSwitch={lastSwitch} busy={busy} configurationReady={configurationReady} onUndo={onUndo} />}
    </div>
  </div>;
}

/** Backup history with restore, undo of the last switch, and the handoff to
 * the system file manager for cleanup. */
export function BackupsPage({
  records,
  busy,
  active,
  recoveryRequest,
  configurationReady,
  recoveryBackupId,
  lastSwitch,
  cloudBackup,
  onRestore,
  onUndo,
  onOpenDir,
  onCleaned,
}: BackupsPageProps) {
  const { t } = useI18n();
  const { visible } = useWorkspaceVisibility(active);
  const [activeTab, setActiveTab] = useState<BackupTab>("local");
  const transition = usePanelSlideTransition({ value: activeTab, order: BACKUP_TABS, active: visible, onChange: setActiveTab });
  useEffect(() => { setActiveTab("local"); }, [recoveryRequest]);

  return (
    <section className="asb-panel" aria-label={t("backup.aria")}>
      <ModuleHeader
        title={t("backup.title")}
        primary={
          <Tabs value={activeTab} onChange={transition.select} scope="backup" label={t("backup.tabsAria")}
            tabs={BACKUP_TABS.map((value) => ({ value, label: t(`backup.tab.${value}`), controls: `backup-${value}-panel` }))} />
        }
        primaryActions={activeTab === "local" && (
          <Button variant="secondary" onClick={onOpenDir}>{t("backup.openFolder")}</Button>
        )}
      />
      <div className="asb-slide-stage" ref={transition.stageRef}>
        <SettingsLayout id="backup-local-panel" role="tabpanel" aria-labelledby="backup-local-tab" {...transition.panelProps("local")}>
          <SettingsGroup title={t("backup.history.title")}>
            <LocalArchive records={records} lastSwitch={lastSwitch} busy={busy} configurationReady={configurationReady}
              active={visible && activeTab === "local"} onUndo={onUndo} />
            <BackupHistory records={records} busy={busy} onRestore={onRestore}
              configurationReady={configurationReady} recoveryBackupId={recoveryBackupId} />
          </SettingsGroup>
        </SettingsLayout>
        <SettingsLayout id="backup-cloud-panel" role="tabpanel" aria-labelledby="backup-cloud-tab" {...transition.panelProps("cloud")}>
          <CloudBackupPanel
            active={active && activeTab === "cloud"}
            visible={visible && activeTab === "cloud"}
            settings={cloudBackup.settings}
            loaded={cloudBackup.loaded}
            busy={busy}
            onSave={cloudBackup.saveSettings}
            onTestConnection={cloudBackup.testConnection}
            onUpload={cloudBackup.upload}
            onRestore={cloudBackup.restore}
          />
        </SettingsLayout>
        <SettingsLayout id="backup-cleanup-panel" role="tabpanel" aria-labelledby="backup-cleanup-tab" {...transition.panelProps("cleanup")}>
          <BackupCleanup active={active && activeTab === "cleanup"} busy={busy} onCleaned={onCleaned} />
        </SettingsLayout>
      </div>
    </section>
  );
}
