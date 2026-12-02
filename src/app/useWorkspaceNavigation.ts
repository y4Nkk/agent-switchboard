import { useCallback, useEffect, useRef, useState } from "react";
import { getStartupPage, onExitRecovery, rememberWorkspacePage, type AppKind, type CommandError } from "../api/client";
import type { DiagnosticSection, ExtensionSection, Page, ProviderView, SettingsSection, UsageSection } from "./navigation";
import type { PageRootRequest } from "./page-root";
import { markUsageOpen } from "./usage-open-timing";

interface ProviderConfigurationOrigin {
  app: AppKind;
  editorInstanceId: string;
  trigger: HTMLButtonElement;
}

export function useWorkspaceNavigation(settingsReady: boolean, settingsError: string | null, onError: (error: CommandError) => void) {
  const [page, setPageState] = useState<Page>("providers");
  const [providerConfigurationOrigin, setProviderConfigurationOrigin] = useState<ProviderConfigurationOrigin | null>(null);
  const currentPage = useRef<Page>("providers");
  const [usageSection, setUsageSectionState] = useState<UsageSection>("consumption");
  const currentUsage = useRef<UsageSection>("consumption");
  const pageRevision = useRef(0);
  const changePage = useCallback((next: Page) => {
    if (currentPage.current !== next) {
      if (next === "usage") markUsageOpen(currentUsage.current);
      setProviderConfigurationOrigin(null);
      currentPage.current = next; pageRevision.current += 1;
    }
    setPageState(next);
  }, []);
  const setUsageSection = useCallback((next: UsageSection) => {
    if (currentUsage.current === next) return;
    if (currentPage.current === "usage") markUsageOpen(next);
    currentUsage.current = next; setUsageSectionState(next);
  }, []);
  const pageVersion = useCallback(() => pageRevision.current, []);
  const { navigationReady, userNavigated } = useRememberedWorkspacePage(page, changePage, settingsReady, settingsError, onError);
  const [providerView, setProviderView] = useState<ProviderView>({ kind: "list" });
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("application");
  const [diagnosticSection, setDiagnosticSection] = useState<DiagnosticSection>("configuration");
  const [extensionSection, setExtensionSection] = useState<ExtensionSection>("skill");
  const [settingsReturnToProviders, setSettingsReturnToProviders] = useState(false);
  const [backupRecoveryRequest, setBackupRecoveryRequest] = useState(0);
  const [pageRoot, setPageRoot] = useState<PageRootRequest | null>(null);
  const setPage = useCallback((next: Page) => {
    userNavigated.current = true;
    setSettingsReturnToProviders(false);
    changePage(next);
  }, [changePage, userNavigated]);
  /** Sidebar selection only: choosing the page already shown returns it to
   * its first-level view. Programmatic setPage callers keep their meaning. */
  const selectPage = useCallback((next: Page) => {
    if (currentPage.current === next) setPageRoot({ page: next });
    else setPage(next);
  }, [setPage]);
  const openSettings = useCallback((section: SettingsSection, diagnostic?: DiagnosticSection) => {
    userNavigated.current = true;
    setSettingsReturnToProviders(page === "providers");
    setSettingsSection(section);
    if (diagnostic) setDiagnosticSection(diagnostic);
    changePage("settings");
  }, [changePage, page, userNavigated]);
  const returnToProviders = useCallback(() => setPage("providers"), [setPage]);
  const openProviderConfiguration = useCallback((origin: ProviderConfigurationOrigin) => {
    setPage("clientConfiguration");
    setProviderConfigurationOrigin(origin);
  }, [setPage]);
  const openQuota = useCallback(() => {
    setUsageSection("quota");
    setPage("usage");
  }, [setPage, setUsageSection]);
  useRecoveryNavigation({ setUsageSection, setSettingsSection, setPage, setBackupRecoveryRequest, onError });
  return { page, pageVersion, setPage, selectPage, pageRoot, navigationReady, providerView, setProviderView, settingsSection, setSettingsSection, diagnosticSection, setDiagnosticSection,
    extensionSection, setExtensionSection, usageSection, setUsageSection, settingsReturnToProviders,
    openSettings, returnToProviders, openQuota, backupRecoveryRequest, providerConfigurationOrigin, openProviderConfiguration };
}

function useRememberedWorkspacePage(page: Page, changePage: (page: Page) => void, settingsReady: boolean,
  settingsError: string | null, onError: (error: CommandError) => void) {
  const [navigationReady, setNavigationReady] = useState(false);
  const initialized = useRef(false);
  const userNavigated = useRef(false);
  const writes = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    if (!settingsReady || initialized.current) return;
    if (settingsError) {
      initialized.current = true;
      setNavigationReady(true);
      return;
    }
    let disposed = false;
    void getStartupPage().then((saved) => {
      if (!disposed && !userNavigated.current) changePage(saved);
    }).catch((error: CommandError) => {
      if (!disposed) onError(error);
    }).finally(() => {
      if (!disposed) { initialized.current = true; setNavigationReady(true); }
    });
    return () => { disposed = true; };
  }, [changePage, settingsReady, settingsError, onError]);
  useEffect(() => {
    if (!navigationReady || !userNavigated.current) return;
    // Serialize explicit visits so a slower earlier save cannot replace a newer page.
    writes.current = writes.current.then(() => rememberWorkspacePage(page)).catch(onError);
  }, [navigationReady, page, onError]);
  return { navigationReady, userNavigated };
}

function useRecoveryNavigation({ setUsageSection, setSettingsSection, setPage, setBackupRecoveryRequest, onError }: {
  setUsageSection: (section: UsageSection) => void;
  setSettingsSection: (section: SettingsSection) => void;
  setPage: (page: Page) => void;
  setBackupRecoveryRequest: (update: (value: number) => number) => void;
  onError: (error: CommandError) => void;
}) {
  useEffect(() => {
    let disposed = false;
    let stop: (() => void) | undefined;
    void onExitRecovery((destination) => {
      if (destination === "radar") { setUsageSection("radar"); setPage("usage"); }
      else if (destination === "clientManagement") { setSettingsSection("client-management"); setPage("settings"); }
      else if (destination === "sessions") setPage("sessions");
      else { setBackupRecoveryRequest((request) => request + 1); setSettingsSection("backups"); setPage("settings"); }
    }).then((unlisten) => { if (disposed) unlisten(); else stop = unlisten; })
      .catch((error: CommandError) => onError(error));
    return () => { disposed = true; stop?.(); };
  }, [setUsageSection, setSettingsSection, setPage, setBackupRecoveryRequest, onError]);
}
