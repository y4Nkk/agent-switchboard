import { useId, useState, type ReactNode } from "react";
import type { BindingStatus } from "../../api/client";
import { useI18n } from "../../i18n";
import { commandErrorText } from "../../i18n/errors";
import { ActionMenu, type ActionMenuItem } from "../ActionMenu";
import { Button } from "../Button";
import { Checkbox } from "../Checkbox";
import { ClientLabel } from "../ClientLogo";
import { Collapsible, CollapsibleTrigger } from "../Collapsible";
import { PreviewIcon } from "../icons";
import { Table, type TableColumn } from "../Table";
import { SettingsGroup } from "../SettingsLayout";
import type { ExtensionManagementProps } from "./management-types";
import { FILE_STATE_LABELS, outcomeText, targetLabel, targetValue } from "./labels";
import { extensionTargetOptions, type ExtensionTargetOption } from "./targets";

function BindingActions({ binding, props }: { binding: BindingStatus; props: ExtensionManagementProps }) {
  const { t } = useI18n();
  const target = targetLabel(binding.target, props.projectNames);
  const items: ActionMenuItem[] = [];
  if (props.item.kind === "skill") {
    items.push({
      id: "pin",
      label: t(binding.lockedDigest ? "extensions.bindings.unpin" : "extensions.bindings.pin"),
      disabled: !binding.lockedDigest && binding.fileState !== "inSync",
      onAction: () => props.onToggleLock(binding, binding.lockedDigest == null),
    });
  }
  items.push({
    id: "remove",
    label: t("extensions.bindings.remove"),
    danger: true,
    onAction: () => props.onRemoveBinding(binding),
  });
  return <ActionMenu ariaLabel={t("extensions.bindings.more", { target })} items={items} disabled={props.busy} />;
}

function ExtensionBindings({ addTargets, ...props }: ExtensionManagementProps & { addTargets?: ReactNode }) {
  const { t } = useI18n();
  const columns: TableColumn<BindingStatus>[] = [
    { key: "target", header: t("extensions.table.target"), render: (binding) => {
      const target = targetLabel(binding.target, props.projectNames);
      return <Checkbox checked={binding.desired === "enabled"} label={<ClientLabel app={binding.target.client} label={target} />}
        ariaLabel={`${t(binding.desired === "enabled" ? "extensions.bindings.disableAction" : "extensions.bindings.enableAction")} ${target}`}
        disabled={props.busy} ariaBusy={props.pendingBindings.has(binding.id)} onChange={(checked) => props.onChangeBinding(binding, checked)} />;
    } },
    { key: "status", header: t("extensions.table.status"), render: (binding) => {
      const pending = props.pendingBindings.has(binding.id);
      const feedback = props.bindingFeedback.get(binding.id);
      return <div className="asb-ext-table-cell-stack">
        <div className="asb-ext-binding-status">
          <span className="asb-pill-status">{t(FILE_STATE_LABELS[binding.fileState])}</span>
          {binding.desired === "disabled" && <span className="asb-pill-status">{t("extensions.bindings.disabled")}</span>}
          {props.item.kind === "skill" && binding.lockedDigest && <span className="asb-pill-status">
            {t("extensions.bindings.pinned", { digest: binding.lockedDigest.slice(0, 12) })}
          </span>}
        </div>
        {pending && <span className="asb-scope-note" role="status">{t("extensions.bindings.applying")}</span>}
        {!pending && feedback && <span className="asb-warn-text" role="status">
          {"kind" in feedback ? outcomeText(feedback) : commandErrorText(feedback, t)}
        </span>}
        {binding.warnings.map((warning) => <span key={warning} className="asb-warn-text">{warning}</span>)}
      </div>;
    } },
    { key: "actions", header: t("extensions.table.actions"), render: (binding) => <BindingActions binding={binding} props={props} /> },
  ];
  const needsDeploy = props.item.bindings.some((binding) => binding.desired === "enabled" && binding.fileState === "pendingApply");
  return <SettingsGroup title={t("extensions.bindings.title")} actions={(needsDeploy || addTargets) && (
    <div className="asb-ext-actions">
      {needsDeploy && <Button variant="secondary" disabled={props.busy} onClick={props.onDeployCurrent}>
        <PreviewIcon />{t("extensions.management.deployCurrent")}
      </Button>}
      {addTargets}
    </div>
  )}>
    <Table columns={columns} rows={props.item.bindings} rowKey={(binding) => binding.id}
      ariaLabel={t("extensions.bindings.title")} className="asb-ext-deployed-table" />
  </SettingsGroup>;
}

function ExtensionInstallTargets({
  options, busy, installTargets, installing, onInstallTargetsChange, onInstall,
}: Pick<ExtensionManagementProps, "busy" | "installTargets" | "installing" | "onInstallTargetsChange" | "onInstall">
  & { options: ExtensionTargetOption[] }) {
  const { t } = useI18n();
  const selected = options.filter((option) => installTargets.includes(option.value)).map((option) => option.value);
  return <SettingsGroup title={t("extensions.install.title")} actions={
    <Button variant="primary" disabled={busy || selected.length === 0} aria-busy={installing || undefined}
      onClick={() => onInstall(selected)}>
      {t(installing ? "extensions.install.applying" : "extensions.install.selected")}
    </Button>
  }>
    <ul className="asb-ext-install-targets" role="list" aria-label={t("extensions.install.listAria")}>
      {options.map((option) => <li key={option.value}>
        <Checkbox checked={selected.includes(option.value)} disabled={busy}
          label={<ClientLabel app={option.target.client} label={option.label} />}
          onChange={(checked) => onInstallTargetsChange(checked
            ? [...selected, option.value] : selected.filter((value) => value !== option.value))} />
      </li>)}
    </ul>
  </SettingsGroup>;
}

export function ExtensionDeployment(props: ExtensionManagementProps) {
  const { t } = useI18n();
  const targetsId = useId();
  const [adding, setAdding] = useState(false);
  const existing = new Set(props.item.bindings.map((binding) => targetValue(binding.target)));
  const options = extensionTargetOptions(props.item, props.projects).filter((option) => !existing.has(option.value));
  const hasBindings = existing.size > 0;
  if (!hasBindings && options.length === 0) return (
    <SettingsGroup title={t("extensions.install.title")}>
      <p className="asb-empty">{t("extensions.install.noTargets")}</p>
    </SettingsGroup>
  );
  return <>
    {hasBindings && <ExtensionBindings {...props} addTargets={options.length > 0 && (
      <CollapsibleTrigger open={adding} onOpenChange={setAdding} contentId={targetsId} disabled={props.busy}
        size="standard" label={t("extensions.install.addTargets")} />
    )} />}
    {options.length > 0 && <Collapsible open={!hasBindings || adding} id={targetsId}>
      <ExtensionInstallTargets {...props} options={options} />
    </Collapsible>}
  </>;
}
