import { useEffect, useState, type ReactNode } from "react";
import type { ExtensionsDeps } from "../app/extensions/extension-ops";
import { useI18n } from "../i18n";
import { useWorkspaceVisibility } from "../hooks/use-workspace-visibility";
import { EXTENSION_SECTIONS, type ExtensionSection } from "../app/navigation";
import { useOnReturnToRoot } from "../app/PageRoot";
import { usePanelSlideTransition } from "../app/usePanelSlideTransition";
import { Button } from "../components/Button";
import { ExtensionMarketPanel } from "./extensions/ExtensionMarketPanel";
import { ExtensionLibraryPanel } from "./extensions/ExtensionLibraryPanel";
import { ExtensionToolbar } from "./extensions/ExtensionToolbar";
import { ExtensionDiscoveryView } from "./extensions/ExtensionDiscoveryView";
import { ExtensionWorkspaceDialogs } from "./extensions/ExtensionWorkspaceDialogs";
import { extensionPanelId, type ExtensionNavigation } from "./extensions/useExtensionView";
import { useExtensionWorkspace, type ExtensionWorkspace } from "./extensions/useExtensionWorkspace";

type ExtensionsPageProps = ExtensionsDeps & ExtensionNavigation & { active: boolean };

const EXTENSION_PANES = EXTENSION_SECTIONS.flatMap(({ value: section }) =>
  (["library", "market"] as const).map((view) => ({ id: extensionPanelId(section, view), section, view })));
const EXTENSION_ORDER = EXTENSION_PANES.map(({ id }) => id);

function ExtensionViews({ workspace, active, notice }: {
  workspace: ExtensionWorkspace; active: boolean; notice: ReactNode;
}) {
  const { nav } = workspace;
  const [visitedMarkets, setVisitedMarkets] = useState<Partial<Record<ExtensionSection, true>>>({});
  useEffect(() => {
    if (nav.view !== "market") return;
    setVisitedMarkets((current) => current[nav.section] ? current : { ...current, [nav.section]: true });
  }, [nav.section, nav.view]);
  const selectedId = extensionPanelId(nav.section, nav.view);
  const transition = usePanelSlideTransition({ value: selectedId, order: EXTENSION_ORDER, active, capture: () => workspace,
    onChange: (id) => {
      const next = EXTENSION_PANES.find((pane) => pane.id === id);
      if (!next) return;
      if (next.section !== nav.section) nav.changeSection(next.section);
      if (next.view !== nav.view) nav.changeView(next.view);
    },
  });
  const withTransition: ExtensionWorkspace = { ...workspace, nav: { ...nav,
    changeSection: (section) => transition.select(extensionPanelId(section, nav.view)),
    changeView: (view) => transition.select(extensionPanelId(nav.section, view)),
    openMarket: () => {
      transition.select(extensionPanelId(nav.section, "market"));
      nav.marketButton.current?.focus({ preventScroll: true });
    },
  } };
  return <>
    <ExtensionToolbar workspace={withTransition} />
    {notice}
    <div className="asb-slide-stage asb-slide-stage-bounded asb-ext-panes" ref={transition.stageRef}>
      {EXTENSION_PANES.map(({ id, section, view }) => {
        const selected = id === selectedId;
        const leaving = transition.isLeaving(id);
        const frame = leaving ? transition.snapshotFor(id) : undefined;
        const library = view === "library" && (section === nav.section || leaving);
        const market = view === "market" && (selected || leaving || visitedMarkets[section]);
        return <div key={id} id={id} className="asb-ext-pane" role="tabpanel"
          aria-labelledby={`ext-workspace-${section}-tab`} {...transition.panelProps(id)}>
          {library && <ExtensionLibraryPanel workspace={frame ?? withTransition} />}
          {market && <ExtensionMarketPanel workspace={frame ?? workspace} kind={section} active={active && selected} />}
        </div>;
      })}
    </div>
  </>;
}

/** Keep the caller's source/search context behind full-page editors. */
export function ExtensionsPage(props: ExtensionsPageProps) {
  const { t } = useI18n();
  const { visible } = useWorkspaceVisibility(props.active);
  const workspace = useExtensionWorkspace({ ...props, active: visible });
  const nav = workspace.nav;
  const editing = nav.dialog?.type === "skillEditor" || nav.dialog?.type === "mcpEditor" || nav.dialog?.type === "newMcp";
  const discovery = nav.discoveryOpen;
  useOnReturnToRoot(visible && (editing || discovery), () => {
    nav.setDialog(null);
    nav.setDiscoveryOpen(false);
  }, workspace.busy);
  const [visitedDiscovery, setVisitedDiscovery] = useState(false);
  useEffect(() => {
    if (nav.discoveryOpen) setVisitedDiscovery(true);
  }, [nav.discoveryOpen]);
  const recovery = workspace.ext.workspace?.recoveryRequired ?? [];
  const notice = recovery.length > 0 ? <div className="asb-banner asb-banner-error" role="alert">
    <span>{t("extensions.recoveryBanner.text", { detail: recovery.join(t("extensions.join.semicolon")) })}</span>
    <Button variant="secondary" disabled={workspace.busy} onClick={() => void workspace.ext.recoverTransactions()}>
      {t("extensions.recoveryBanner.recover")}</Button></div> : null;
  return <>
    <div className="asb-subpage-route" hidden={editing || !discovery}>
      {(visitedDiscovery || discovery) && <ExtensionDiscoveryView workspace={workspace} notice={notice} />}</div>
    <section className="asb-ext" aria-label={t("nav.page.extensions")} hidden={editing || discovery}>
      <ExtensionViews workspace={workspace} active={visible && !editing && !discovery} notice={notice} />
    </section>
    <ExtensionWorkspaceDialogs workspace={workspace} editing={editing} />
  </>;
}
