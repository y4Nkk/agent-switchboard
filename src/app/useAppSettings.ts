import { useMessageState } from "../i18n/use-message-state";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAppSettings, onDesktopSettingsError, restartApplication, setAppSettings,
  type AppSettings, type AppSettingsSnapshot, type CommandError,
} from "../api/client";
import { applyAppAppearance } from "../lib/app-appearance";
import { applyLanguagePreference } from "../i18n/current";
import { isBrowserDevelopment } from "../lib/runtime";
import { useI18n } from "../i18n";
import { errorText } from "../i18n/errors";

interface AppSettingsDeps {
  busy: boolean;
  onError: (error: CommandError) => void;
  clearError: () => void;
  setBusy: (busy: boolean) => void;
}

function useLoadedAppSettings(onError: AppSettingsDeps["onError"], revision: number) {
  const [appSettings, setAppSettingsState] = useState<AppSettings | null>(null);
  const [loadFailure, setLoadFailure] = useState<CommandError | null>(null);
  const { t } = useI18n();
  const loadError = loadFailure === null ? null : errorText(loadFailure, t);
  const [desktopError, setDesktopError] = useMessageState();
  const [reload, setReload] = useState(0);
  const acceptSnapshot = useCallback((snapshot: AppSettingsSnapshot) => {
    applyLanguagePreference(snapshot.settings.language);
    setAppSettingsState(snapshot.settings);
    setDesktopError(snapshot.desktopError);
    setLoadFailure(null);
    if (snapshot.desktopError) onError(snapshot.desktopError);
  }, [onError]);
  useEffect(() => {
    let disposed = false;
    void getAppSettings().then((snapshot) => {
      if (!disposed) acceptSnapshot(snapshot);
    }).catch((caught: CommandError) => {
      if (!disposed) { onError(caught); setLoadFailure(caught); }
    });
    return () => { disposed = true; };
  }, [onError, reload, revision, acceptSnapshot]);
  useEffect(() => {
    let disposed = false;
    let stop: (() => void) | undefined;
    void onDesktopSettingsError((error) => {
      setDesktopError(error);
      onError(error);
    }).then((unlisten) => {
      if (disposed) unlisten(); else stop = unlisten;
    }).catch((error: unknown) => {
      if (!disposed) {
        setDesktopError(error);
        onError({ code: "desktop-settings-listen-failed", message: String(error) });
      }
    });
    return () => { disposed = true; stop?.(); };
  }, [onError]);
  useEffect(() => {
    applyAppAppearance(appSettings);
    // Mirror native main-window zoom in the development browser only.
    if (isBrowserDevelopment) document.documentElement.style.zoom = String((appSettings?.interfaceScale ?? 100) / 100);
  }, [appSettings]);
  const retryLoad = useCallback(() => setReload((count) => count + 1), []);
  return { appSettings, loadError, loadFailure, desktopError, setAppSettingsState, setDesktopError, acceptSnapshot, retryLoad };
}

function useSettingsRestart({ busy, onError, clearError, setBusy }: AppSettingsDeps, saving: { current: boolean }) {
  const restart = useCallback(async () => {
    if (busy || saving.current) return;
    setBusy(true);
    clearError();
    try { await restartApplication(); }
    catch (caught) { onError(caught as CommandError); }
    finally { setBusy(false); }
  }, [busy, clearError, onError, saving, setBusy]);
  return { restart };
}

/** Owns the complete app preference snapshot and its one native save path.
 * Preference saves are local millisecond writes and never raise the global
 * busy state, which stays with real operations; the saving flag blocks re-entry. */
export function useAppSettings(deps: AppSettingsDeps, revision: number) {
  const { busy, onError } = deps;
  const loaded = useLoadedAppSettings(onError, revision);
  const { appSettings, setAppSettingsState, setDesktopError } = loaded;
  const saving = useRef(false);
  const recovery = useSettingsRestart(deps, saving);
  const saveSettingsPatch = useCallback(async (patch: Partial<AppSettings>) => {
    if (!appSettings || busy || saving.current) return false;
    saving.current = true;
    try {
      const saved = await setAppSettings({ ...appSettings, ...patch });
      applyLanguagePreference(saved.language);
      setAppSettingsState(saved);
      setDesktopError(null);
      return true;
    } catch (caught) {
      setDesktopError(caught);
      onError(caught as CommandError);
      return false;
    } finally {
      saving.current = false;
    }
  }, [appSettings, busy, onError, setAppSettingsState, setDesktopError]);
  const pin = appSettings ? {
    active: appSettings.alwaysOnTop,
    onToggle: () => saveSettingsPatch({ alwaysOnTop: !appSettings.alwaysOnTop }),
  } : null;
  const toggleUsageExpanded = useCallback((profileId: string) => {
    if (!appSettings) return;
    const expandedUsageIds = appSettings.expandedUsageIds.includes(profileId)
      ? appSettings.expandedUsageIds.filter((id) => id !== profileId)
      : [...appSettings.expandedUsageIds, profileId];
    void saveSettingsPatch({ expandedUsageIds });
  }, [appSettings, saveSettingsPatch]);
  return {
    appSettings, loadError: loaded.loadError, loadFailure: loaded.loadFailure,
    desktopError: loaded.desktopError, retryLoad: loaded.retryLoad,
    ...recovery, saveSettingsPatch, pin, toggleUsageExpanded,
  };
}
