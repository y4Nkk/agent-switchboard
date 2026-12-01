import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { AppKind } from "../../api/client";
import type { SessionRangeAction, SessionRangePreview, SessionRangeProgress } from "../../api/session-range";
import { useI18n } from "../../i18n";
import { AppDialog } from "../AppDialog";
import { Button } from "../Button";
import { Checkbox } from "../Checkbox";
import { Pagination } from "../Pagination";
import { Select } from "../Select";
import { SettingsGroup, SettingsRow } from "../SettingsLayout";
import { Time } from "../Time";
import { SessionDateFields } from "./SessionDateFields";
import { sessionTitle } from "./session-content";
import type { SessionDates } from "./session-dates";
import { useSessionRange, type SessionRangeState } from "./use-session-range";

function RangeForm({ state, app, archived, scopeRef }: {
  state: SessionRangeState; app: AppKind | null; archived: boolean; scopeRef: RefObject<HTMLSpanElement | null>;
}) {
  const { t } = useI18n();
  const locked = state.busy || state.preview !== null;
  const options = [
    { value: archived ? "unarchive" : "archive", label: t(archived ? "sessions.range.unarchive" : "sessions.range.archive") },
    { value: "delete", label: t("sessions.delete.title") },
  ] as const;
  return <SettingsGroup title={t("sessions.operation.scope")} description={
    <span ref={scopeRef} tabIndex={-1}>{t("sessions.range.scope", {
      client: app === "codex" ? "Codex" : app === "claude" ? "Claude" : t("clientConfig.filter.all"),
      state: t(archived ? "sessions.archive.title" : "sessions.list.heading"),
    })}</span>
  } actions={state.preview ? <Button variant="secondary" disabled={state.busy} onClick={() => void state.edit()}>
    {t("sessions.range.change")}</Button> : <Button variant="primary" disabled={state.busy || !state.valid}
      onClick={() => void state.prepare()}>{t(state.stage === "preview" ? "sessions.range.preparing" : "sessions.range.preview")}</Button>}>
    <SettingsRow label={t("sessions.range.dates")} description={t("sessions.range.datePolicy")} field={<>
      <div className="asb-session-range-fields">
        <SessionDateFields dates={state.dates} disabled={locked} onChange={state.setDates} />
      </div>
      {!state.valid && <p className="asb-field-error" role="alert">{t("sessions.range.invalidDates")}</p>}
    </>} />
    <SettingsRow label={t("sessions.range.action")}
      description={t(state.action === "delete" ? "sessions.range.deletePolicy" : "sessions.range.archivePolicy")}>
      <Select value={state.action} disabled={locked} ariaLabel={t("sessions.range.action")} options={options}
        onChange={(value) => {
          const option = options.find((item) => item.value === value);
          if (option) state.setAction(option.value);
        }} />
    </SettingsRow>
  </SettingsGroup>;
}

function RangePreview({ preview, children }: { preview: SessionRangePreview; children: ReactNode }) {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const related = preview.items.filter((item) => item.related).length;
  return <SettingsGroup className="asb-session-range-preview" title={t("sessions.range.preview")} description={
    <span role="status">{t("sessions.range.summary", { matched: preview.matched, total: preview.items.length })}</span>
  }>
    {related > 0 && <p className="asb-warn-text">{t("sessions.range.related", { count: related })}</p>}
    {preview.items.length === 0 && <p>{t("sessions.range.empty")}</p>}
    <ul className="asb-session-range-items">{preview.items.slice((page - 1) * 25, page * 25).map(({ session, related }) =>
      <li key={`${session.app}:${session.sessionId}`}>
        <div><strong>{sessionTitle(session)}</strong><span>{session.app === "codex" ? "Codex" : "Claude"}
          {related && ` · ${t("sessions.range.relatedLabel")}`}</span></div>
        {session.lastActiveAt ? <Time iso={session.lastActiveAt} /> : <span>{t("sessions.time.unknown")}</span>}
      </li>)}</ul>
    <Pagination total={preview.items.length} page={page} pageSize={25} label={t("sessions.range.previewPages")} onPageChange={setPage} />
    {preview.issues.map((issue, index) => <p className="asb-warn-text" key={index}>{issue.message}</p>)}
    {children}
  </SettingsGroup>;
}

function RangeResults({ progress, action }: { progress: SessionRangeProgress; action: SessionRangeAction }) {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const failed = progress.outcomes.filter((item) => !item.completed || item.error);
  const completed = progress.outcomes.filter((item) => item.completed).length;
  return <SettingsGroup className="asb-session-range-results" title={t("sessions.range.results")} description={
    <span role="status">{t(progress.running ? "sessions.range.progress" : "sessions.range.done", {
      completed: progress.running ? progress.completed : completed, total: progress.total, failed: failed.length,
    })}</span>
  }>
    {progress.running && <progress className="asb-session-range-progress" value={progress.completed} max={Math.max(1, progress.total)}
      aria-label={t("sessions.range.executing")} />}
    {progress.warning && <p className="asb-warn-text" role="alert">{progress.warning}</p>}
    <ul className="asb-session-range-items">{progress.outcomes.slice((page - 1) * 25, page * 25).map((item) =>
      <li key={`${item.app}:${item.sessionId}`}><div><code>{item.sessionId}</code>
        {item.error ? <span className="asb-warn-text">{item.error}</span> : <span>{t(item.completed
          ? action === "delete" ? "sessions.range.deleted" : action === "archive" ? "sessions.range.archived" : "sessions.range.restored"
          : "sessions.range.kept")}</span>}</div></li>)}</ul>
    <Pagination total={progress.outcomes.length} page={page} pageSize={25} label={t("sessions.range.resultPages")} onPageChange={setPage} />
  </SettingsGroup>;
}

export function SessionRangeDialog({ app, archived, dates, onClose, onChanged }: {
  app: AppKind | null; archived: boolean; dates: SessionDates; onClose: () => void; onChanged: () => void;
}) {
  const { t } = useI18n();
  const state = useSessionRange(app, archived, dates, onChanged, onClose);
  const scope = useRef<HTMLSpanElement>(null);
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !state.busy) scope.current?.focus();
    wasBusy.current = state.busy;
  }, [state.busy]);
  return <AppDialog title={t("sessions.range.title")} busy={state.busy} onClose={() => void state.close()} wide footer={state.preview &&
    <Button variant={state.action === "delete" ? "danger" : "primary"}
      disabled={state.busy || !state.confirmed || state.preview.items.length === 0 || state.preview.issues.length > 0}
      onClick={() => void state.execute()}>{t(state.stage === "execute" ? "sessions.range.executing" : "sessions.range.confirm")}</Button>}>
    <RangeForm state={state} app={app} archived={archived} scopeRef={scope} />
    {state.error && <p className="asb-warn-text" role="alert">{state.error}</p>}
    {state.preview && !state.progress && <RangePreview key={state.preview.id} preview={state.preview}>
      {state.stage !== "execute" && <Checkbox checked={state.confirmed} disabled={state.busy} onChange={state.setConfirmed}
        label={t(state.action === "delete" ? "sessions.range.confirmDelete" : "sessions.range.confirmArchive")} />}
    </RangePreview>}
    {state.progress && <RangeResults progress={{ ...state.progress, running: state.stage === "execute" }} action={state.resultAction} />}
  </AppDialog>;
}
