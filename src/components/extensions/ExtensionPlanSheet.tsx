import { useId, useState } from "react";
import type {
  ExtensionListItem,
  ExtensionPlanView,
  KeyChange,
  PlanChangeView,
  PlannedTargetView,
} from "../../api/client";
import { useI18n } from "../../i18n";
import { Button } from "../Button";
import { Collapsible, CollapsibleTrigger } from "../Collapsible";
import { DiffView } from "../DiffView";
import { Select } from "../Select";
import { AppDialog } from "../AppDialog";
import { SettingsGroup } from "../SettingsLayout";
import { Table } from "../Table";
import { OPERATION_LABELS, targetLabel, targetValue } from "./labels";

interface Props {
  view: ExtensionPlanView;
  busy: boolean;
  projectNames: ReadonlyMap<string, string>;
  resourceNames: ReadonlyMap<string, string>;
  onConfirm: () => void;
  onCancel: () => void;
}

function toKeyChange(change: PlanChangeView): KeyChange {
  return {
    key: change.pointer,
    kind: change.after == null ? "remove" : "set",
    before: change.before ?? null,
    after: change.after ?? null,
  };
}

function TargetChanges({ target, label }: { target: PlannedTargetView; label: string }) {
  const { t } = useI18n();
  return (
    <div className="asb-ext-plan-changes">
      {target.changes.length > 0 && (
        <DiffView changes={target.changes.map(toKeyChange)} label={t("extensions.plan.diffLabel", { target: label })} />
      )}
      {target.files && target.files.length > 0 && (
        <div>
          <p className="asb-scope-note">{t("extensions.plan.fileChanges")}</p>
          <Table rows={target.files} rowKey={(file) => `${file.action}:${file.relativePath}`}
            ariaLabel={t("extensions.plan.diffLabel", { target: label })} columns={[
              { key: "file", header: t("extensions.table.file"), render: (file) => <span className="asb-code">{file.relativePath}</span> },
              { key: "action", header: t("extensions.table.actions"), render: (file) => t(file.action === "remove"
                ? "extensions.plan.fileRemove" : "extensions.plan.fileDeploy") },
            ]} />
        </div>
      )}
    </div>
  );
}

function TargetPreview({ target, label, expandable }: { target: PlannedTargetView; label: string; expandable: boolean }) {
  const { t } = useI18n();
  const targetId = useId();
  const detailsId = `${targetId}-changes`;
  const [open, setOpen] = useState(false);
  const hasChanges = target.changes.length > 0 || (target.files?.length ?? 0) > 0;
  const details = hasChanges && <TargetChanges target={target} label={label} />;
  return <div className="asb-ext-plan-target" role="group" aria-labelledby={targetId}>
    <div className="asb-ext-plan-target-heading">
      <h5 className="asb-group-title" id={targetId}>{label}</h5>
      {hasChanges && expandable && <CollapsibleTrigger open={open} onOpenChange={setOpen} contentId={detailsId}
        label={t("extensions.plan.reviewChanges")} />}
    </div>
    {target.warnings.map((warning, index) => <p key={index} className="asb-warn-text">
      {t("extensions.plan.warning", { warning })}
    </p>)}
    {expandable && hasChanges ? <Collapsible open={open} id={detailsId}>{details}</Collapsible> : details}
  </div>;
}

/** The only resident confirmation for extension writes: shown when a
 * prepared plan writes sensitive connection data or adopts a native entry. */
export function ExtensionPlanSheet({ view, busy, projectNames, resourceNames, onConfirm, onCancel }: Props) {
  const { t } = useI18n();
  const operation =
    view.operations.find((entry) => entry.operation === "install" || entry.operation === "remove")
      ?.operation ??
    view.operations[0]?.operation ??
    "update";
  const targetCount = view.operations.reduce((count, entry) => count + entry.targets.length, 0);
  const writesSensitive = view.operations.some((entry) => entry.targets.some((target) => target.writesSensitiveConnectionData));
  const notes = [
    writesSensitive && t("extensions.plan.note"),
    view.operations.length > 1 && t("extensions.plan.multiNote"),
  ].filter(Boolean).join(" ");
  return (
    <AppDialog
      title={t("extensions.plan.confirmTitle", { operation: t(OPERATION_LABELS[operation]) })}
      busy={busy}
      onClose={onCancel}
      wide
      footer={
        <>
          <Button variant="secondary" autoFocus disabled={busy} onClick={onCancel}>
            {t("confirm.cancel")}
          </Button>
          <Button
            variant={operation === "remove" || operation === "restore" ? "danger" : "primary"}
            disabled={busy}
            onClick={onConfirm}
          >
            {t("extensions.plan.confirmWrite")}
          </Button>
        </>
      }
    >
      <SettingsGroup title={t("extensions.plan.scope")} description={notes || undefined}>
        {view.operations.map((entry) => (
          <section key={`${view.planId}:${entry.definitionId}:${entry.operation}`} className="asb-ext-plan-operation">
            <h4 className="asb-section-title">
              {resourceNames.get(entry.definitionId) ?? entry.definitionId}
              <span className="asb-scope-note"> · {t(OPERATION_LABELS[entry.operation])}</span>
            </h4>
            {entry.targets.map((target) => (
              <TargetPreview
                key={targetValue(target.target)}
                target={target}
                label={targetLabel(target.target, projectNames)}
                expandable={targetCount > 1}
              />
            ))}
          </section>
        ))}
      </SettingsGroup>
    </AppDialog>
  );
}

/** One confirmation for the whole deletion: bindings are removed first (each
 * restorable from the transaction history), then the definition is deleted. */
export function ExtensionRemoveSheet({
  item,
  busy,
  onConfirm,
  onCancel,
}: {
  item: ExtensionListItem;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const bound = item.bindings.length > 0;
  return (
    <AppDialog
      title={t("extensions.remove.title")}
      busy={busy}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" autoFocus disabled={busy} onClick={onCancel}>
            {t("confirm.cancel")}
          </Button>
          <Button variant="danger" disabled={busy} onClick={onConfirm}>
            {t(bound ? "extensions.remove.confirmUnbind" : "extensions.remove.confirm")}
          </Button>
        </>
      }
    >
      <p>{t("extensions.remove.body", { name: item.name })}</p>
      {bound ? (
        <p>{t("extensions.remove.boundBody", { count: item.bindings.length })}</p>
      ) : (
        <p>{t("extensions.remove.unboundBody")}</p>
      )}
    </AppDialog>
  );
}

export function SkillDisableScopeSheet({
  sharedSettings,
  busy,
  onSharedSettingsChange,
  onConfirm,
  onCancel,
}: {
  sharedSettings: boolean | null;
  busy: boolean;
  onSharedSettingsChange: (shared: boolean) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  return (
    <AppDialog
      title={t("extensions.disableScope.title")}
      busy={busy}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" autoFocus disabled={busy} onClick={onCancel}>
            {t("confirm.cancel")}
          </Button>
          <Button variant="primary" disabled={busy || sharedSettings === null} onClick={onConfirm}>
            {t("extensions.disableScope.confirm")}
          </Button>
        </>
      }
    >
      <label className="asb-field">
        <span>{t("extensions.disableScope.field")}</span>
        <Select
          value={sharedSettings === null ? null : sharedSettings ? "shared" : "local"}
          options={[
            { value: "local", label: t("extensions.disableScope.local") },
            { value: "shared", label: t("extensions.disableScope.shared") },
          ]}
          onChange={(value) => onSharedSettingsChange(value === "shared")}
          placeholder={t("extensions.disableScope.placeholder")}
          ariaLabel={t("extensions.disableScope.selectAria")}
          disabled={busy}
        />
      </label>
    </AppDialog>
  );
}
