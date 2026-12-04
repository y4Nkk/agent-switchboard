import { useState } from "react";
import type { CodexProbeGradingVersion, CodexProbeHistoryItem, CodexProbeQuestionSnapshot } from "../api/client";
import type { MessageKey } from "../i18n";
import { useI18n } from "../i18n";
import { Button } from "./Button";
import { Checkbox } from "./Checkbox";
import { ConfirmSheet } from "./ConfirmSheet";
import { Pagination } from "./Pagination";
import { ProbeBatchDetails } from "./ProbeBatchDetails";
import { ProbeBatchOutcome, ProbeRecord } from "./ProbeRecord";
import { ProbeTaskProgress } from "./ProbeTaskProgress";
import { BATCH_STATUS_LABEL } from "./probe-shared";
import { Select } from "./Select";
import { Time } from "./Time";
import { WorkspaceSubpage } from "./WorkspaceSubpage";
import type { useCodexProbe } from "../app/useCodexProbe";
import { useCodexProbeDetail } from "./use-codex-probe-detail";
import { useCodexProbeHistory } from "./use-codex-probe-history";

interface Props {
  open: boolean;
  active: boolean;
  probe: ReturnType<typeof useCodexProbe>;
  onClose: () => void;
  onReuseQuestion: (question: CodexProbeQuestionSnapshot, runCount: number, grading: CodexProbeGradingVersion) => void;
  onChanged: () => void;
}

type History = ReturnType<typeof useCodexProbeHistory>;
type ReuseQuestion = Props["onReuseQuestion"];

const RANGE_OPTIONS: Array<{ value: History["range"]; labelKey: MessageKey }> = [
  { value: "all", labelKey: "codex.history.rangeAll" },
  { value: "last7Days", labelKey: "codex.history.range7" },
  { value: "last30Days", labelKey: "codex.history.range30" },
];

function HistoryFilters({ history, resetRows }: { history: History; resetRows: () => void }) {
  const { t } = useI18n();
  return <div className="asb-probe-filters">
    <Select value={history.range} options={RANGE_OPTIONS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
      ariaLabel={t("codex.history.rangeAria")}
      onChange={(value) => { resetRows(); history.changeRange(value as History["range"]); }} />
    <Select value={history.profileFilter} options={[
      { value: "all", label: t("codex.history.profileAll") },
      { value: "unlinked", label: t("codex.probe.unlinkedProfile") },
      ...(history.profiles ?? []).map(({ profileId, profileName }) => ({ value: profileId, label: profileName })),
    ]} ariaLabel={t("codex.history.profileAria")}
      onChange={(value) => { resetRows(); history.changeProfile(value); }} />
    <Select value={history.statusFilter} options={[
      { value: "all", label: t("codex.history.statusAll") },
      ...Object.entries(BATCH_STATUS_LABEL).map(([value, labelKey]) => ({ value, label: t(labelKey) })),
    ]} ariaLabel={t("codex.history.statusAria")}
      onChange={(value) => { resetRows(); history.changeStatus(value); }} />
  </div>;
}

function HistoryBatchContents({ id, revision, open, onReuseQuestion }: {
  id: string;
  revision: string;
  open: boolean;
  onReuseQuestion: ReuseQuestion;
}) {
  const { t } = useI18n();
  const { detail: batch, detailError, refreshDetail } = useCodexProbeDetail(open, id, revision, true);
  return <>
    {detailError && <div className="asb-probe-state-row">
      <p className="asb-warn-text" role="alert">{detailError}</p>
      <Button variant="secondary" size="compact" onClick={refreshDetail}>{t("codex.probe.retryRead")}</Button>
    </div>}
    {batch ? <>
      {batch.statusError && <p className="asb-warn-text" role="alert">{batch.statusError}</p>}
      {batch.persistPending && <p className="asb-warn-text" role="alert">
        {batch.persistError ?? t("codex.history.persistPending")}
      </p>}
      <ProbeBatchDetails batch={batch} action={
        <Button variant="secondary" size="compact"
          onClick={() => onReuseQuestion(batch.question, batch.plannedRuns, batch.gradingVersion)}>
          {t("codex.history.reuseQuestion")}
        </Button>
      } />
    </> : !detailError && <p className="asb-codex-probe-meta" role="status">{t("codex.history.detailLoading")}</p>}
  </>;
}

function HistoryBatch({ item, history, open, managing, pendingId, onToggle, onReuseQuestion }: {
  item: CodexProbeHistoryItem;
  history: History;
  open: boolean;
  managing: boolean;
  pendingId: string | null;
  onToggle: () => void;
  onReuseQuestion: ReuseQuestion;
}) {
  const { t } = useI18n();
  return <li>
    <ProbeRecord title={item.questionLabel}
      subtitle={<><Time iso={item.startedAt} /> · {item.profileName ?? t("codex.probe.unlinkedProfile")}</>}
      selection={managing && <Checkbox checked={history.selection.has(item.batchId)} label=""
        disabled={item.status === "running" || item.batchId === pendingId || history.loading || history.deleting}
        ariaLabel={t("codex.history.selectAria", { time: item.startedAt })}
        onChange={(checked) => history.toggleSelected(item.batchId, checked)} />}
      result={<ProbeBatchOutcome status={item.status} grading={item.gradingVersion}
        passed={item.passedCount} judged={item.judgedCount} completed={item.status === "running" ? item.judgedCount : item.runCount}
        persistPending={item.batchId === pendingId} />}
      open={open} onToggle={onToggle}>
      <HistoryBatchContents id={item.batchId} revision={history.detailRevision} open={open} onReuseQuestion={onReuseQuestion} />
    </ProbeRecord>
  </li>;
}

function HistoryList({ history, pendingId, onRequestDelete, onReuseQuestion }: {
  history: History;
  pendingId: string | null;
  onRequestDelete: () => void;
  onReuseQuestion: ReuseQuestion;
}) {
  const { t } = useI18n();
  const [managing, setManaging] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const filtered = history.range !== "all" || history.profileFilter !== "all" || history.statusFilter !== "all";
  const resetRows = () => { setDetailId(null); history.clearSelection(); };

  return <>
    <div className="asb-probe-toolbar">
      <HistoryFilters history={history} resetRows={resetRows} />
      <div className="asb-probe-action">
        <Button variant="ghost" size="compact" disabled={history.loading || history.deleting} onClick={history.refresh}>
          {t("codex.history.refresh")}
        </Button>
        <Button variant="secondary" size="compact" aria-pressed={managing} disabled={history.deleting}
          onClick={() => { history.clearSelection(); setManaging((current) => !current); }}>
          {t(managing ? "codex.history.finishManage" : "codex.history.manage")}
        </Button>
        {managing && <Button variant="dangerText" size="compact" onClick={onRequestDelete}
          disabled={history.selection.size === 0 || history.loading || history.deleting}>
          {t("codex.history.deleteSelected", { count: history.selection.size })}
        </Button>}
      </div>
    </div>
    {history.profilesError && <p className="asb-warn-text" role="alert">
      {t("codex.history.profilesError", { error: history.profilesError })}
    </p>}
    {history.listError && <p className="asb-warn-text" role="alert">{t("codex.history.listError", { error: history.listError })}</p>}
    {history.items.length > 0 ? (
      <ol className="asb-probe-batch-list" aria-label={t("codex.history.listAria")} aria-busy={history.loading || undefined}>
        {history.items.map((item) => <HistoryBatch key={item.batchId} item={item} history={history} pendingId={pendingId}
          open={detailId === item.batchId} managing={managing} onReuseQuestion={onReuseQuestion}
          onToggle={() => setDetailId((current) => current === item.batchId ? null : item.batchId)} />)}
      </ol>
    ) : history.loading ? <p className="asb-codex-probe-meta" role="status">{t("codex.history.loading")}</p>
      : !history.listError && <div className="asb-empty-state">
        <p>{t(filtered ? "codex.history.emptyFiltered" : "codex.history.emptyAll")}</p>
        {filtered && <Button variant="secondary" size="compact" onClick={() => { resetRows(); history.clearFilters(); }}>
          {t("codex.history.clearFilters")}
        </Button>}
      </div>}
    <Pagination total={history.total} page={history.page} pageSize={history.pageSize}
      onPageChange={(page) => { resetRows(); history.setPage(page); }} label={t("codex.history.paginationAria")} />
  </>;
}

function HistoryDeleteConfirmation({ items, history, onConfirm, onCancel }: {
  items: CodexProbeHistoryItem[];
  history: History;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const times = items.map((item) => item.startedAt).sort();
  return <ConfirmSheet title={t("codex.history.deleteTitle")} confirmLabel={t("codex.history.confirmDelete")} destructive
    confirmDisabled={history.deleting} busy={history.deleting} onConfirm={onConfirm} onCancel={onCancel}>
    <ul className="asb-dialog-details">
      {history.deleteError && <li className="asb-warn-text" role="alert">{history.deleteError}</li>}
      <li>{t("codex.history.deleteCount", { count: items.length })}</li>
      <li>{t("codex.history.timeRangeLabel")} <Time iso={times[0]} />
        {times.length > 1 && <> {t("codex.history.timeRangeTo")} <Time iso={times[times.length - 1]} /></>}
      </li>
      <li>{t("codex.history.deleteScope")}</li>
      <li>{t("codex.history.deleteIrreversible")}</li>
    </ul>
  </ConfirmSheet>;
}

export function CodexProbeHistory({ open, active, probe, onClose, onReuseQuestion, onChanged }: Props) {
  const { t } = useI18n();
  const [pendingDelete, setPendingDelete] = useState<CodexProbeHistoryItem[] | null>(null);
  const history = useCodexProbeHistory(active, probe.detailRevision, pendingDelete !== null);
  if (!open) return null;
  const running = probe.status?.status === "running" ? probe.status : null;
  const pendingId = probe.status?.persistPending ? probe.status.batchId : null;
  const requestDelete = () => {
    const items = history.items.filter((item) => history.selection.has(item.batchId)
      && item.status !== "running" && item.batchId !== pendingId);
    if (items.length) setPendingDelete(items);
  };
  const confirmDelete = async () => {
    if (!pendingDelete || !await history.deleteSelected(pendingDelete.map((item) => item.batchId))) return;
    setPendingDelete(null);
    onChanged();
  };
  return <WorkspaceSubpage layout="page" title={t("codex.history.title")} backLabel={t("codex.history.backToRadar")}
    onBack={onClose} busy={history.deleting}>
    {active && <>
      <section className="asb-usage-surface asb-probe-history" aria-label={t("codex.history.title")}>
        {running && <ProbeTaskProgress batch={running} stale={!probe.synchronized} />}
        {probe.readError && <div className="asb-probe-state-row">
          <p className="asb-warn-text" role="alert">{t("codex.probe.readError", { error: probe.readError })}</p>
          <Button variant="secondary" size="compact" onClick={probe.refresh}>{t("codex.probe.retryRead")}</Button>
        </div>}
        <HistoryList history={history} pendingId={pendingId} onRequestDelete={requestDelete} onReuseQuestion={onReuseQuestion} />
      </section>
      {pendingDelete && <HistoryDeleteConfirmation items={pendingDelete} history={history}
        onConfirm={() => void confirmDelete()} onCancel={() => setPendingDelete(null)} />}
    </>}
  </WorkspaceSubpage>;
}
