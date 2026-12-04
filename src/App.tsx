import { useEffect, useRef } from "react";
import { AppShell } from "./app/AppShell";
import { AppWorkspace, prepareWorkspace } from "./app/AppWorkspace";
import { useDevtoolsShortcut, useKeyboardFocusMarker, useScrollActivityMarker } from "./app/global-effects";
import { OperationConfirmSheets } from "./app/OperationConfirmSheets";
import { useSwitchboardModel } from "./app/useSwitchboardModel";
import { PAGES, type Page } from "./app/navigation";
import { usePanelSlideTransition } from "./app/usePanelSlideTransition";

import { ApplicationPreparation as PreparationScreen } from "./components/ApplicationPreparation";
import { useApplicationPreparation } from "./app/useApplicationPreparation";
import { UpdateRestartDialog } from "./components/UpdateRestartDialog";
import { AppDialogSuspension } from "./components/AppDialog";

export default function App() {
  const preparation = useApplicationPreparation();
  useDevtoolsShortcut();
  useKeyboardFocusMarker();
  useScrollActivityMarker();
  if (!preparation.activated) return <PreparationScreen snapshot={preparation.snapshot} error={preparation.error}
    onRecheck={() => void preparation.recheck()} />;
  return <PreparedApp preparation={preparation} />;
}

function PreparedApp({ preparation }: { preparation: ReturnType<typeof useApplicationPreparation> }) {
  const model = useSwitchboardModel(preparation.snapshot!, preparation.completedRevision);
  const { page, selectPage, error, busy, providers, operations, appSettingsState, update } = model;
  const suspended = preparation.snapshot?.status === "running" || preparation.snapshot?.status === "blocked" || !!preparation.error;
  const workspace = usePanelSlideTransition({ value: page, order: PAGES, active: model.navigationReady && !suspended, onChange: selectPage });
  const pageIntent = useRef(0);
  useEffect(() => () => { pageIntent.current += 1; }, []);
  const changeWorkspace = (next: Page) => {
    const intent = ++pageIntent.current;
    if (next === page || !model.navigationReady) { selectPage(next); return; }
    const version = model.pageVersion();
    const commit = () => {
      if (pageIntent.current === intent && model.pageVersion() === version) workspace.select(next);
    };
    const ready = prepareWorkspace(next);
    if (ready) void ready.then(commit, commit);
    else commit();
  };
  const settingsReady = appSettingsState.appSettings !== null || appSettingsState.loadError !== null;
  if (!settingsReady || !model.sidebar.ready) {
    return (
      <main className="asb-splash" aria-label="Agent Switchboard">
        <div className="asb-settings-skeleton" role="status">
          <div className="asb-skeleton" /><div className="asb-skeleton" /><div className="asb-skeleton" />
        </div>
      </main>
    );
  }
  return (
    <>
      <div className="asb-prepared-app" inert={suspended}>
        <AppDialogSuspension suspended={suspended || update.restartConfirmationOpen}>
          <AppShell page={page} onPageChange={changeWorkspace} error={error} busy={busy}
            sidebar={model.sidebar}
            preparation={preparation.snapshot!} settingsError={appSettingsState.loadFailure}
            pin={appSettingsState.pin} update={update} onOpenUpdate={() => model.openSettings("about")}>
            <AppWorkspace model={model} transition={workspace} />
          </AppShell>
          <OperationConfirmSheets operations={operations} providers={providers} busy={busy} />
        </AppDialogSuspension>
        {!suspended && <UpdateRestartDialog update={update} />}
      </div>
      {suspended &&
        <PreparationScreen snapshot={preparation.snapshot} error={preparation.error} overlay
          onRecheck={() => void preparation.recheck()} />}
    </>
  );
}
