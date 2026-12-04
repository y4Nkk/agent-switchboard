import { useI18n } from "../i18n";
import { Button } from "./Button";
import { Input } from "./Input";
import { OverlayMotionContext } from "./overlay-motion";
import { Tabs } from "./Tabs";
import { WorkspaceHeader } from "./WorkspaceHeader";
import { SessionBatchDialog } from "./session/SessionBatchDialog";
import { SessionBookmarksPane } from "./session/SessionBookmarksPane";
import { SessionDeletionConfirm } from "./session/SessionDeletion";
import { SessionPageActions } from "./session/SessionPageActions";
import { SessionSearchControls } from "./session/SessionSearchControls";
import { SessionHistory } from "./session/SessionHistory";
import { SessionOrganizationFilters } from "./session/SessionOrganizationFilters";
import { SessionRangeDialog } from "./session/SessionRangeDialog";
import { SessionSourcesDialog } from "./session/SessionSourcesDialog";
import { CodexSessionProviderTransfer } from "./session/CodexSessionProviderTransfer";
import { useOnReturnToRoot } from "../app/PageRoot";
import { usePanelSlideTransition } from "../app/usePanelSlideTransition";
import { useSessionWorkspace } from "./session/use-session-workspace";

const SESSION_VIEWS = ["history", "archived", "bookmarks"] as const;
const SESSION_LABELS = { history: "sessions.list.heading", archived: "sessions.archive.title", bookmarks: "sessions.bookmarks.title" } as const;

export function SessionManager({ active }: { active: boolean }) {
  const { t } = useI18n();
  const { view, history, changeView, clearSelection, action, openAction, closeAction, batchOpen, filtersOpen,
    bookmarkQuery, setBookmarkQuery, bookmarkFilter, setBookmarkFilter,
    search, detail, bookmarks, selection, deletion, organization, busy, open, refresh, changeHistoryFilter, rangeChanged } = useSessionWorkspace(active);
  useOnReturnToRoot(active && (detail.selected !== null || batchOpen), clearSelection, busy);
  const bookmarkPane = <SessionBookmarksPane bookmarks={bookmarks} onOpen={open} />;
  const body = history
    ? <SessionHistory search={search} detail={detail} bookmarks={bookmarks} organization={organization} deletion={deletion} onOpen={open} />
    : bookmarkPane;
  const transition = usePanelSlideTransition({ value: view, order: SESSION_VIEWS, active, onChange: changeView, capture: () => body });
  return <OverlayMotionContext.Provider value><div className="asb-sessions">
    <WorkspaceHeader title={t("nav.page.sessions")} primary={
      <Tabs value={view} onChange={transition.select} scope="sessions" label={t("sessions.views")}
        tabs={SESSION_VIEWS.map((value) => ({ value, label: t(SESSION_LABELS[value]), controls: `sessions-${value}-panel`, disabled: busy }))} />
    } primaryActions={<SessionPageActions filter={history ? search.filter : bookmarkFilter}
      history={history} onAction={openAction}
      onFilterChange={history ? changeHistoryFilter : setBookmarkFilter}
      refresh={history ? refresh : bookmarks.refresh}
      refreshKey={history ? "sessions.refresh" : "sessions.bookmarks.refresh"}
      busy={history ? busy : bookmarks.busy} loading={history ? search.busy : bookmarks.loading} />}
      secondary={history ? <SessionSearchControls search={search} disabled={busy}
        filtersOpen={filtersOpen} onOpenFilters={() => openAction("filters")} />
        : <div className="asb-session-bookmark-search"><Input type="search" value={bookmarkQuery}
          onChange={(event) => setBookmarkQuery(event.target.value)} aria-label={t("sessions.bookmarks.search")}
          placeholder={t("sessions.bookmarks.search")} /></div>} />
    {action === "sources" && <SessionSourcesDialog onClose={closeAction} onChanged={refresh} />}
    {action === "range" && <SessionRangeDialog app={search.filter === "all" ? null : search.filter}
      archived={view === "archived"} dates={search.timeFilter.dates} onClose={closeAction} onChanged={rangeChanged} />}
    {action === "transfer" && <CodexSessionProviderTransfer onClose={closeAction} onChanged={refresh} />}
    {filtersOpen && <SessionOrganizationFilters search={search} busy={busy} onClose={closeAction} />}
    {bookmarks.error && <div className="asb-session-bookmark-error" role="alert">
      <p className="asb-warn-text">{bookmarks.error}</p>
      <Button variant="secondary" disabled={bookmarks.loading || bookmarks.busy}
        onClick={bookmarks.refresh}>{t("sessions.bookmarks.refresh")}</Button>
    </div>}
    {history && !batchOpen && <>
      {organization.error && <p className="asb-warn-text" role="alert">{organization.error}</p>}
      {organization.status && <p className="asb-scope-note" role="status">{organization.status}</p>}
      {deletion.error && <p className="asb-warn-text" role="alert">{deletion.error}</p>}
    </>}
    {batchOpen && <SessionBatchDialog search={search} selection={selection} deletion={deletion} organization={organization}
      onClose={closeAction} />}
    {history && !batchOpen && (active || deletion.busy) && <SessionDeletionConfirm state={deletion} disabled={organization.busy} />}
    <div className="asb-slide-stage asb-slide-stage-bounded asb-session-panels" ref={transition.stageRef}>
      {SESSION_VIEWS.map((panel) => <div key={panel} className="asb-session-panel" id={`sessions-${panel}-panel`}
        role="tabpanel" aria-labelledby={`sessions-${panel}-tab`} {...transition.panelProps(panel)}>
        {view === panel ? body : transition.snapshotFor(panel) ?? (panel === "bookmarks" ? bookmarkPane : null)}
      </div>)}
    </div>
  </div></OverlayMotionContext.Provider>;
}
