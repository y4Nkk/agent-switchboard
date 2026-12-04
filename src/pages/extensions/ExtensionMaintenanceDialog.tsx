import { useState } from "react";
import type { ExtensionListItem, SkillUpdate } from "../../api/client";
import type { MaintenanceIssue } from "../../api/extensions/maintenance";
import type { McpRegistryUpdate } from "../../api/extensions/registry";
import { AppDialog, AppDialogSuspension } from "../../components/AppDialog";
import { Button } from "../../components/Button";
import { SettingsGroup, SettingsLayout, SettingsRow } from "../../components/SettingsLayout";
import { Table } from "../../components/Table";
import { useI18n } from "../../i18n";
import { catalogText } from "../../i18n/errors";
import { ExtensionMaintenanceAnalysis } from "./ExtensionMaintenanceAnalysis";
import { SkillMaintenanceReview, SkillSourceLinkSheet } from "./ExtensionMaintenanceSource";
import type { MaintenanceFinding } from "./maintenance-findings";
import { McpRegistryUpdateSheet } from "./McpRegistryUpdateSheet";
import { deployMaintainedDefinition, planResult, useExtensionMaintenance } from "./useExtensionMaintenance";
import type { ExtensionWorkspace } from "./useExtensionWorkspace";

type Review =
  | { kind: "skills"; reports: SkillUpdate[] }
  | { kind: "mcp"; report: McpRegistryUpdate }
  | { kind: "link"; item: Extract<ExtensionListItem, { kind: "skill" }> };

export function ExtensionMaintenanceDialog({ workspace: w }: { workspace: ExtensionWorkspace }) {
  const { t } = useI18n();
  const task = useExtensionMaintenance(w);
  const [review, setReview] = useState<Review | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const closeReview = () => setReview(null);
  const busy = w.busy || task.checking !== null || task.acting || analyzing;
  const disabled = busy || w.writeBlocked;
  const repair = (ids: string[]) => void task.apply(async () => planResult((await w.applies.repair(ids, true)).status));
  const deploy = (ids: string[]) => void task.apply(async () => planResult((await w.applies.run({
    operations: ids.map((definitionId) => ({ operation: "update", definitionId })),
  }, true)).status));
  const act = (finding: MaintenanceFinding) => {
    const { item, type } = finding;
    task.clearResult();
    switch (type) {
    case "skillUpdate": setReview({ kind: "skills", reports: [finding.report] }); break;
    case "mcpUpdate": setReview({ kind: "mcp", report: finding.report }); break;
    case "deploymentMissing":
      if (finding.diagnosticIds.length > 0) repair(finding.diagnosticIds);
      else w.nav.openManagement(item.id, item.kind);
      break;
    case "deploymentPending": deploy([item.id]); break;
    case "sourceUnlinked":
      if (item.kind === "skill") setReview({ kind: "link", item });
      else w.nav.openManagement(item.id, item.kind);
      break;
    case "updateUnchecked": void task.apply(async () => await task.checkSource(item.id, item.kind) ? "success" : "needsReview"); break;
    default: w.nav.openManagement(item.id, item.kind);
    }
  };
  return <>
    <AppDialogSuspension suspended={review !== null}>
      <AppDialog wide tall title={t("extensions.maintenance.title")} busy={busy} onClose={w.nav.closeDialog} footer={
        <Button variant="secondary" disabled={busy} onClick={() => void task.check()}>
          {t("extensions.maintenance.recheck")}
        </Button>
      }>
        <SettingsLayout>
          <MaintenanceResults workspace={w} task={task} busy={busy} disabled={disabled}
            onRepair={repair} onAction={act}
            onReviewSkills={(reports) => setReview({ kind: "skills", reports })} />
          {task.groups.length > 0 && <ExtensionMaintenanceAnalysis groups={task.groups}
            busy={analyzing} disabled={busy && !analyzing} onBusyChange={setAnalyzing}
            renderAction={(issue) => <MaintenanceAdviceAction issue={issue} findings={task.findings}
              busy={busy} disabled={disabled} onAction={act} onRepair={repair} onDeploy={deploy} />} />}
        </SettingsLayout>
      </AppDialog>
    </AppDialogSuspension>
    {review && <MaintenanceReview workspace={w} task={task} review={review} onClose={closeReview} />}
  </>;
}

type Task = ReturnType<typeof useExtensionMaintenance>;

function MaintenanceReview({ workspace: w, task, review, onClose }: {
  workspace: ExtensionWorkspace;
  task: Task;
  review: Review;
  onClose: () => void;
}) {
  const busy = w.writeBlocked || task.acting;
  switch (review.kind) {
  case "skills": return <SkillMaintenanceReview reports={review.reports} items={w.items} busy={busy}
    onClose={onClose} onConfirm={() => {
      onClose();
      void task.apply(async () => {
        const applied = await w.updates.update(review.reports);
        const checked = await w.updates.check(review.reports.map((report) => report.definitionId), true);
        return applied && checked ? "success" : "needsReview";
      });
    }} />;
  case "mcp": return <McpRegistryUpdateSheet workspace={w} report={review.report} onClose={onClose}
    onApply={() => {
      onClose();
      void task.apply(async () => {
        const saved = await w.registryUpdates.apply(review.report);
        if (!saved) return "needsReview";
        const result = saved.kind === "associated" ? (saved.verified ? "success" : "unverified")
          : await deployMaintainedDefinition(w, saved.preparation);
        const checked = await task.checkSource(review.report.definitionId, "mcp");
        return checked || result === "unverified" ? result : "needsReview";
      });
    }} />;
  case "link": {
    const item = w.items.find((entry) => entry.id === review.item.id);
    return item?.kind === "skill" && <SkillSourceLinkSheet item={item} busy={busy} onClose={onClose}
      onConfirm={(candidateId, revision) => {
        onClose();
        void task.apply(async () => {
          const saved = await w.ext.linkSkillSource(item.id, candidateId, revision);
          const result = await deployMaintainedDefinition(w, saved);
          const checked = saved && await task.checkSource(item.id, "skill");
          return checked || result === "unverified" ? result : "needsReview";
        });
      }} />;
  }
  }
}

function MaintenanceResults({ workspace: w, task, busy, disabled, onRepair, onAction, onReviewSkills }: {
  workspace: ExtensionWorkspace;
  task: Task;
  busy: boolean;
  disabled: boolean;
  onRepair: (ids: string[]) => void;
  onAction: (finding: MaintenanceFinding) => void;
  onReviewSkills: (reports: SkillUpdate[]) => void;
}) {
  const { t } = useI18n();
  const { findings } = task;
  const recovery = w.ext.workspace?.recoveryRequired ?? [];
  const repairs = findings.flatMap((finding) => finding.type === "deploymentMissing" ? finding.diagnosticIds : []);
  const updates = findings.flatMap((finding) => finding.type === "skillUpdate" ? [finding.report] : []);
  return <SettingsGroup title={t("extensions.maintenance.findings")} busy={task.checking !== null}
    description={task.checked && t("extensions.maintenance.scope", { count: w.items.length })}
    actions={<div className="asb-ext-actions">
      {repairs.length > 1 && <Button variant="secondary" disabled={disabled} onClick={() => onRepair(repairs)}>
        {t("extensions.maintenance.repairAll", { count: repairs.length })}
      </Button>}
      {updates.length > 1 && <Button variant="secondary" disabled={disabled} onClick={() => onReviewSkills(updates)}>
        {t("extensions.maintenance.updateAll", { count: updates.length })}
      </Button>}
    </div>}>
    {task.checking && <p role="status">{t(task.checking === "local"
      ? "extensions.maintenance.localCheck" : "extensions.maintenance.upstreamCheck")}</p>}
    {task.localError && !task.checking && <p className="asb-warn-text" role="alert">{t("extensions.maintenance.localFailed")}</p>}
    {recovery.length > 0 && <p className="asb-warn-text" role="alert">{t("extensions.recoveryBanner.text", {
      detail: recovery.join(t("extensions.join.semicolon")),
    })}</p>}
    {task.result && <p role="status">{t(`extensions.maintenance.result.${task.result}`)}</p>}
    {task.checked && !task.checking && !task.localError && recovery.length === 0 && findings.length === 0 &&
      <p role="status">{t(w.items.length === 0 ? "extensions.maintenance.empty" : "extensions.maintenance.clear")}</p>}
    {findings.length > 0 && <MaintenanceRows findings={findings} busy={busy} disabled={disabled} onAction={onAction} />}
    {task.checked && task.observationsOutsideLibrary + task.diagnosticsOutsideLibrary > 0 && (
      <SettingsRow label={t("extensions.maintenance.outsideLibrary", {
        count: task.observationsOutsideLibrary, diagnostics: task.diagnosticsOutsideLibrary,
      })}>
        <Button variant="secondary" disabled={busy} onClick={() => {
          w.nav.closeDialog();
          w.nav.setDiscoveryOpen(true);
        }}>{t("extensions.maintenance.openDiscovery")}</Button>
      </SettingsRow>
    )}
  </SettingsGroup>;
}

function MaintenanceRows({ findings, busy, disabled, onAction }: {
  findings: MaintenanceFinding[];
  busy: boolean;
  disabled: boolean;
  onAction: (finding: MaintenanceFinding) => void;
}) {
  const { t } = useI18n();
  return <Table rows={findings} rowKey={({ item, type }) => `${item.id}:${type}`}
    ariaLabel={t("extensions.maintenance.findings")} columns={[
      { key: "name", header: t("extensions.table.name"), render: ({ item }) => <>
        {item.name} <span className="asb-scope-note">· {t(`extensions.kind.${item.kind}`)}</span>
      </> },
      { key: "finding", header: t("extensions.table.status"), render: (finding) => {
        const { type } = finding;
        const label = type === "skillUpdate" || type === "mcpUpdate"
          ? t("extensions.maintenance.upgradeAvailable") : t(`extensions.maintenance.issue.${type}`);
        return <>{label}{"detail" in finding && finding.detail && (
          <div className="asb-scope-note">{catalogText(finding.detail, t)}</div>
        )}</>;
      } },
      { key: "action", header: t("extensions.table.actions"), render: (finding) =>
        <MaintenanceFindingButton finding={finding} busy={busy} disabled={disabled} onAction={onAction} /> },
    ]} />;
}

function MaintenanceAdviceAction({ issue, findings, busy, disabled, onAction, onRepair, onDeploy }: {
  issue: MaintenanceIssue;
  findings: MaintenanceFinding[];
  busy: boolean;
  disabled: boolean;
  onAction: (finding: MaintenanceFinding) => void;
  onRepair: (ids: string[]) => void;
  onDeploy: (ids: string[]) => void;
}) {
  const { t } = useI18n();
  const matches = findings.filter((finding) => finding.type === issue);
  if (matches.length === 1) {
    return <MaintenanceFindingButton finding={matches[0]} busy={busy} disabled={disabled} onAction={onAction} />;
  }
  const repairs = matches.flatMap((finding) => finding.type === "deploymentMissing" ? finding.diagnosticIds : []);
  if (repairs.length > 0) {
    return <Button variant="secondary" disabled={disabled} onClick={() => onRepair(repairs)}>
      {t("extensions.maintenance.repairAll", { count: repairs.length })}
    </Button>;
  }
  if (issue === "deploymentPending" && matches.length > 1) {
    return <Button variant="secondary" disabled={disabled} onClick={() => onDeploy(matches.map(({ item }) => item.id))}>
      {t("extensions.maintenance.deployAll", { count: matches.length })}
    </Button>;
  }
  return null;
}

function MaintenanceFindingButton({ finding, busy, disabled, onAction }: {
  finding: MaintenanceFinding;
  busy: boolean;
  disabled: boolean;
  onAction: (finding: MaintenanceFinding) => void;
}) {
  const { t } = useI18n();
  const action = rowAction(finding);
  return <Button variant="secondary" disabled={action === "openManagement" || action === "checkSource" ? busy : disabled}
    onClick={() => onAction(finding)}>{t(`extensions.maintenance.${action}`)}</Button>;
}

function rowAction(finding: MaintenanceFinding) {
  switch (finding.type) {
  case "skillUpdate":
  case "mcpUpdate": return "previewUpdate";
  case "deploymentPending": return "previewDeploy";
  case "deploymentMissing": return finding.diagnosticIds.length > 0 ? "previewRepair" : "openManagement";
  case "sourceUnlinked": return finding.item.kind === "skill" ? "linkSource" : "openManagement";
  case "updateUnchecked": return "checkSource";
  default: return "openManagement";
  }
}
