import { lazy, Suspense, useEffect, useState, type FunctionComponent, type ReactNode } from "react";
import { AppDialogSuspension } from "../components/AppDialog";
import { ScrollArea } from "../components/ScrollArea";
import { PageErrorBoundary } from "../components/PageErrorBoundary";
import { useI18n } from "../i18n";
import { PAGES, pageLabelKey, type Page } from "./navigation";
import { PageRoot } from "./PageRoot";
import type { SwitchboardModel } from "./useSwitchboardModel";
import type { usePanelSlideTransition } from "./usePanelSlideTransition";

function workspaceModule<Props extends object>(importModule: () => Promise<FunctionComponent<Props>>) {
  let ready: FunctionComponent<Props> | null = null;
  let pending: Promise<{ default: FunctionComponent<Props> }> | undefined;
  const load = () => pending ??= importModule().then((component) => {
    ready = component;
    return { default: component };
  });
  const Lazy = lazy(load);
  function Workspace(props: Props) {
    // Keep the type used for the first mount stable when the lazy import resolves.
    const [Loaded] = useState(() => ready);
    return Loaded ? <Loaded {...props} /> : <Lazy {...props} />;
  }
  return { Workspace, preload: load, loaded: () => ready !== null };
}

const workspaceModules = {
  providers: workspaceModule(() => import("./ProvidersWorkspace").then((module) => module.ProvidersWorkspace)),
  gateway: workspaceModule(() => import("./GatewayWorkspace").then((module) => module.GatewayWorkspace)),
  clientConfiguration: workspaceModule(() => import("./ClientConfigurationWorkspace").then((module) => module.ClientConfigurationWorkspace)),
  extensions: workspaceModule(() => import("./ExtensionsWorkspace").then((module) => module.ExtensionsWorkspace)),
  sessions: workspaceModule(() => import("../components/SessionManager").then((module) => module.SessionManager)),
  usage: workspaceModule(() => import("./UsageWorkspace").then((module) => module.UsageWorkspace)),
  settings: workspaceModule(() => import("./SettingsWorkspace").then((module) => module.SettingsWorkspace)),
};

export function prepareWorkspace(page: Page) {
  const module = workspaceModules[page];
  return module.loaded() ? null : module.preload();
}

function WorkspaceContent({ page, model, active }: { page: Page; model: SwitchboardModel; active: boolean }) {
  switch (page) {
    case "usage": return <workspaceModules.usage.Workspace active={active} section={model.usageSection}
      onSectionChange={model.setUsageSection} probe={model.probe} />;
    case "sessions": return <workspaceModules.sessions.Workspace active={active} />;
    case "extensions": return <workspaceModules.extensions.Workspace model={model} active={active} />;
    case "settings": return <workspaceModules.settings.Workspace model={model} active={active} />;
    default: {
      const { Workspace } = workspaceModules[page];
      return <ConfigurationSurface ready={model.preparation.configurationReady}><Workspace model={model} active={active} /></ConfigurationSurface>;
    }
  }
}

export function AppWorkspace({ model, transition }: {
  model: SwitchboardModel; transition: ReturnType<typeof usePanelSlideTransition<Page>>;
}) {
  const { page } = model;
  const { t } = useI18n();
  const [opened, setOpened] = useState<ReadonlySet<Page>>(() => new Set());
  const { navigationReady } = model;
  useEffect(() => {
    if (!navigationReady) return;
    setOpened((current) => current.has(page) ? current : new Set([...current, page]));
  }, [navigationReady, page]);
  const visited = (target: Page) => page === target || opened.has(target);
  if (!navigationReady) return (
    <ScrollArea as="main" className="asb-main" aria-label={t("shell.workspaceRestoring.aria")}>
      <WorkspaceLoading label={t("shell.startupPageReading")} />
    </ScrollArea>
  );
  return (
    <div className="asb-slide-stage asb-workspace-slides" ref={transition.stageRef}>
      {PAGES.map((target) => {
        const leaving = transition.isLeaving(target);
        const Stack = target === "sessions" ? "section" : "div";
        return <PageRoot key={target} page={target} request={model.pageRoot}>
          {(visited(target) || leaving) && <div className="asb-workspace-pane" {...transition.panelProps(target)}>
            <ScrollArea as="main" className="asb-main" aria-label={t(pageLabelKey(target))}>
              <Stack className="asb-page-stack" aria-label={target === "sessions" ? t("shell.sessions.aria") : undefined}>
                <AppDialogSuspension suspended={leaving}>
                  <WorkspaceBoundary active={page === target}>
                    <WorkspaceContent page={target} model={model} active={page === target || leaving} />
                  </WorkspaceBoundary>
                </AppDialogSuspension>
              </Stack>
            </ScrollArea>
          </div>}
        </PageRoot>;
      })}
    </div>
  );
}

function WorkspaceLoading({ label }: { label: string }) {
  return <div className="asb-settings-skeleton" role="status" aria-label={label}>
    <div className="asb-skeleton" /><div className="asb-skeleton" /><div className="asb-skeleton" />
  </div>;
}

function WorkspaceBoundary({ active, children }: { active: boolean; children: ReactNode }) {
  const { t } = useI18n();
  return <PageErrorBoundary active={active}>
    <Suspense fallback={<WorkspaceLoading label={t("shell.workspaceLoading")} />}>
      {children}
      {active && <FirstWorkspacePaint />}
    </Suspense>
  </PageErrorBoundary>;
}

function FirstWorkspacePaint() {
  useEffect(() => {
    const name = "desktop:first-workspace-paint";
    if (performance.getEntriesByName(name, "measure").length > 0) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => performance.measure(name, { start: 0 }));
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return null;
}

function ConfigurationSurface({ ready, children }: { ready: boolean; children: ReactNode }) {
  const { t } = useI18n();
  return <>
    {!ready && <p className="asb-field-error" role="alert">{t("preparation.configurationUnavailable")}</p>}
    <div className="asb-page-stack" inert={!ready} aria-disabled={!ready}>{children}</div>
  </>;
}
