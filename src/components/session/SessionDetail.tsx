import { useEffect, useId, useRef, useState } from "react";
import { Archive, Clock3, Copy, FolderOpen, Hash, Search, Terminal } from "lucide-react";
import { ActionMenu } from "../ActionMenu";
import { exportSessionMarkdown, resumeSession, type SessionMeta } from "../../api/client";
import { useI18n, type MessageKey } from "../../i18n";
import { uiMessage } from "../../i18n/errors";
import { useMessageState } from "../../i18n/use-message-state";
import { clientFullName } from "../../lib/client-name";
import { Button } from "../Button";
import { ClientLogo } from "../ClientLogo";
import { Collapsible, CollapsibleTrigger } from "../Collapsible";
import { FactList } from "../FactList";
import { Time } from "../Time";
import { ScrollArea } from "../ScrollArea";
import { Tooltip } from "../Tooltip";
import { copyText, sessionTitle } from "./session-content";
import { sessionReadingViewport } from "./ReadingWindow";
import { SessionOrganizationEditor } from "./SessionOrganizationEditor";
import type { SessionOrganization } from "./use-session-organization";
import { SessionTranscript, SessionTranscriptPreview } from "./SessionTranscript";
import { SessionFind } from "./SessionFind";
import type { SessionDetailState } from "./use-session-detail";
import type { SessionBookmarks } from "./use-session-bookmarks";

function useDetailActions(session: SessionMeta) {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [status, setStatus] = useMessageState();
  const [error, setError] = useMessageState();
  const run = async (action: "resume" | "export") => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setStatus(null); setError(null);
    try {
      if (action === "resume") {
        const result = await resumeSession(session.app, session.sessionId);
        setStatus(uiMessage(result.usedProjectDir ? "sessions.resume.done" : "sessions.resume.doneFallback"));
      } else {
        const path = await exportSessionMarkdown(session.app, session.sessionId);
        if (path) setStatus(uiMessage("sessions.export.done", { path }));
      }
    } catch (caught) { setError(caught); }
    finally { lock.current = false; setBusy(false); }
  };
  const copy = async (text: string, labelKey: MessageKey) => {
    setError(null);
    try { await copyText(text); setStatus(uiMessage("sessions.status.copied", { labelKey })); }
    catch { setError(uiMessage("sessions.status.copyFailed", { labelKey })); }
  };
  return { busy, status, error, run, copy };
}

function SessionFacts({ session, copy }: { session: SessionMeta; copy: (text: string, labelKey: MessageKey) => Promise<void> }) {
  const { t } = useI18n();
  const resumeCommand = session.app === "codex" ? session.resumeCommand : null;
  const { projectDir } = session;
  const copyCommandLabel = t("sessions.action.copy", { label: t("sessions.label.resumeCommand") });
  return <FactList rows={[
    { label: t("sessions.fact.sessionId"), icon: Hash, format: "code", value: session.sessionId },
    { label: t("sessions.fact.lastActive"), icon: Clock3, value: session.lastActiveAt
      ? <Time iso={session.lastActiveAt} /> : t("sessions.time.unknown") },
    ...(projectDir ? [{ label: t("sessions.label.projectDir"), icon: FolderOpen, value:
      <Tooltip asChild label={t("sessions.projectDir.copyHint", { dir: projectDir })}>
        <Button variant="unstyled" className="asb-fact-path"
          onClick={() => void copy(projectDir, "sessions.label.projectDir")}>{projectDir}</Button>
      </Tooltip> }] : []),
    ...(resumeCommand ? [{ label: t("sessions.label.resumeCommand"), icon: Terminal, value: <span className="asb-session-resume-fact">
      <Tooltip asChild label={resumeCommand}><code className="asb-code">{resumeCommand}</code></Tooltip>
      <Tooltip asChild label={copyCommandLabel}>
        <Button variant="icon" aria-label={copyCommandLabel}
          onClick={() => void copy(resumeCommand, "sessions.label.resumeCommand")}><Copy aria-hidden="true" /></Button>
      </Tooltip>
    </span> }] : []),
    ...(session.preservation ? [{ label: t("sessions.preservation.saved"), icon: Archive,
      value: <Time iso={session.preservation.savedAt} /> }] : []),
  ]} />;
}

function SessionMoreActions({ session, organization, disabled, onExport, onOrganize, onDelete }: {
  session: SessionMeta; organization: SessionOrganization; disabled: boolean;
  onExport: () => void; onOrganize: () => void; onDelete: () => void;
}) {
  const { t } = useI18n();
  return <ActionMenu label={t("sessions.actions.more")} ariaLabel={t("sessions.actions.moreAria")}
    disabled={disabled} items={[
      { id: "export", label: t("sessions.export.action"), onAction: onExport },
      { id: "organize", label: t("sessions.organize.heading"), onAction: onOrganize },
      { id: "pin", label: t(session.pinned ? "sessions.organize.unpin" : "sessions.organize.pin"),
        onAction: () => void organization.save([session], { kind: "pin", pinned: !session.pinned }) },
      { id: "delete", label: t("sessions.delete.title"), danger: true,
        disabled: !session.canDelete, onAction: onDelete },
    ]} />;
}

function useSessionInformation(session: SessionMeta, copy: Parameters<typeof SessionFacts>[0]["copy"]) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const readingTop = useRef<number | null>(null);
  const contentId = useId();
  const toggle = (next: boolean) => {
    if (next) {
      const view = sessionReadingViewport(viewport.current);
      readingTop.current ??= view?.scrollTop ?? null;
      view?.scrollTo({ top: 0, behavior: "instant" });
    }
    setOpen(next);
  };
  const restoreReadingPosition = () => {
    const top = readingTop.current;
    readingTop.current = null;
    if (top === null) return;
    window.requestAnimationFrame(() => {
      if (readingTop.current === null) sessionReadingViewport(viewport.current)?.scrollTo({ top, behavior: "instant" });
    });
  };

  return {
    viewport,
    trigger: <div className="asb-collapsible-section is-quiet">
      <CollapsibleTrigger className="asb-collapsible-summary" open={open} onOpenChange={toggle}
        contentId={contentId} label={t("sessions.detail.information")} />
    </div>,
    content: <Collapsible id={contentId} open={open} onClosed={restoreReadingPosition}>
      <div className="asb-session-information-content">
        <SessionFacts session={session} copy={copy} />
        {session.preservation && <p className="asb-scope-note">{t("sessions.preservation.resume")}</p>}
        {session.preservation && !session.preservation.sourceAvailable && <p className="asb-scope-note">{t("sessions.preservation.sourceMissing")}</p>}
        {!session.canDelete && <p className="asb-scope-note">{t("sessions.delete.unavailable")}</p>}
      </div>
    </Collapsible>,
  };
}

export function SessionDetail({ detail, session, bookmarks, deleting, onDelete, organization }: {
  detail: SessionDetailState; session: SessionMeta; bookmarks: SessionBookmarks;
  organization: SessionOrganization;
  deleting: boolean; onDelete: (session: SessionMeta) => void;
}) {
  const { t } = useI18n();
  const actions = useDetailActions(session);
  const information = useSessionInformation(session, actions.copy);
  const title = sessionTitle(session);
  const [organizing, setOrganizing] = useState(false);
  const [findSelection, setFindSelection] = useState<number | null>(null);
  const findId = useId();
  const findInput = useRef<HTMLInputElement>(null);
  const findButton = useRef<HTMLButtonElement>(null);
  const { active, clearMatch } = detail;
  const canFind = active && !!detail.page && !deleting;
  const findOpen = active && findSelection === detail.selectionRevision;
  const openFind = () => setFindSelection(detail.selectionRevision);
  useEffect(() => {
    if (active) return;
    setFindSelection(null); clearMatch();
  }, [active, clearMatch]);
  useEffect(() => {
    if (findOpen) findInput.current?.focus();
  }, [findOpen]);
  const closeFind = () => {
    setFindSelection(null); clearMatch(); findButton.current?.focus();
  };
  return <ScrollArea as="section" className="asb-session-detail" aria-label={t("sessions.detail.aria")}
    onKeyDown={(event) => {
      if (!active || deleting || event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || event.shiftKey
        || (!event.ctrlKey && !event.metaKey) || event.key.toLowerCase() !== "f"
        || !(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
      event.preventDefault();
      if (!canFind) return;
      if (findOpen) { findInput.current?.focus(); findInput.current?.select(); }
      else openFind();
    }}>
    <header className="asb-session-detail-head asb-session-conversation-head">
      <div className="asb-session-detail-title">
        <span className="asb-session-client"><ClientLogo app={session.app} className="asb-session-logo" />
          {clientFullName(session.app)}</span>
        <Tooltip asChild label={title}><h3 className="asb-section-title">{title}</h3></Tooltip>
      </div>
      <div className="asb-session-actions">
        <Button ref={findButton} variant="secondary" disabled={!canFind}
          aria-expanded={findOpen} aria-controls={findOpen ? findId : undefined} aria-keyshortcuts="Control+F Meta+F"
          onClick={() => findOpen ? closeFind() : openFind()}>
          <Search size={16} aria-hidden="true" />{t("sessions.find.label")}
        </Button>
        <Button variant="primary" disabled={actions.busy || deleting} onClick={() => void actions.run("resume")}>{t("sessions.resume.action")}</Button>
        <SessionMoreActions session={session} organization={organization}
          disabled={actions.busy || organization.busy || deleting || detail.busy}
          onExport={() => void actions.run("export")} onOrganize={() => setOrganizing(true)}
          onDelete={() => onDelete(session)} />
      </div>
    </header>
    {information.trigger}
    {session.preservation?.needsAttention && <p className="asb-warn-text" role="status">{t("sessions.preservation.attention")}</p>}
    {organizing && <SessionOrganizationEditor session={session} organization={organization}
      disabled={deleting || detail.busy} onClose={() => setOrganizing(false)} />}
    {actions.status && <p className="asb-scope-note" role="status">{actions.status}</p>}
    {actions.error && <p className="asb-warn-text" role="alert">{actions.error}</p>}
    {findOpen && <SessionFind id={findId} session={session} input={findInput} refreshRevision={detail.refreshRevision}
      navigationFailed={detail.error !== null} onMatch={detail.revealMatch} onClear={clearMatch} onClose={closeFind}
      onRetry={() => { clearMatch(); detail.setError(null); }} />}
    {detail.busy && !detail.preview.length && <p role="status">{t("sessions.transcript.loading.aria")}</p>}
    {detail.error && <p className="asb-warn-text" role="alert">{detail.error}</p>}
    {detail.page && <SessionTranscript key={`${detail.selectionRevision}:${detail.refreshRevision}:${detail.page.snapshot.revision}`}
      session={session} detail={detail} bookmarks={bookmarks} information={information.content} viewport={information.viewport} />}
    {!detail.page && (detail.preview.length > 0 ? <SessionTranscriptPreview detail={detail}
      information={information.content} viewport={information.viewport} /> : <ScrollArea className="asb-session-transcript"
      viewportRef={information.viewport} aria-label={t("sessions.transcript.aria")}>{information.content}</ScrollArea>)}
  </ScrollArea>;
}
