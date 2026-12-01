import type { ExtensionListItem, McpCheckOutcome, SkillUpdate } from "../../api/client";
import type { McpRegistryUpdate } from "../../api/extensions/registry";
import { Button } from "../../components/Button";
import { Tooltip } from "../../components/Tooltip";
import { ClientToggleGroup } from "../../components/extensions/ClientToggleGroup";
import { ExtensionCard } from "../../components/extensions/ExtensionCard";
import { MANAGEMENT_CLIENTS } from "../../components/extensions/client-presentation";
import { TRANSPORT_LABELS } from "../../components/extensions/labels";
import { UpdateIcon } from "../../components/icons";
import { useI18n, type MessageKey } from "../../i18n";
import { pendingDeployment } from "./pending-deployment";
import type { ExtensionWorkspace } from "./useExtensionWorkspace";

const MCP_CHECK_STATES: Record<McpCheckOutcome["kind"], { tone: "neutral" | "success" | "warning" | "danger"; key: MessageKey }> = {
  passed: { tone: "success", key: "extensions.list.checkPassed" },
  partial: { tone: "warning", key: "extensions.list.checkPartial" },
  failed: { tone: "danger", key: "extensions.list.checkFailed" },
  cancelled: { tone: "neutral", key: "extensions.list.checkCancelled" },
  needsNativeConfirmation: { tone: "neutral", key: "extensions.list.checkNativeConfirmation" },
};

function McpSummary({ item }: { item: Extract<ExtensionListItem, { kind: "mcp" }> }) {
  const { t } = useI18n();
  const check = item.checks[0];
  const state = check && MCP_CHECK_STATES[check.outcome.kind];
  return (
    <>
      <p className="asb-ext-card-description">
        {t(TRANSPORT_LABELS[item.transport])} ·{" "}
        <span className="asb-ext-card-check" data-tone={state?.tone ?? "neutral"}>
          {t(state?.key ?? "extensions.list.neverChecked")}
        </span>
      </p>
      {item.transport === "stdio" && (
        <code className="asb-ext-card-command">
          {t("extensions.list.argsDetail", { command: item.command, count: item.argumentCount })}
        </code>
      )}
    </>
  );
}

function LibraryActions({ item, skillUpdate, registryUpdate, workspace }: {
  item: ExtensionListItem;
  skillUpdate?: SkillUpdate;
  registryUpdate?: McpRegistryUpdate;
  workspace: ExtensionWorkspace;
}) {
  const { t } = useI18n();
  const updateLabel = t(registryUpdate?.action === "associateCurrent"
    ? "extensions.registry.associateVersion" : "extensions.management.applyUpdate");
  return (
    <>
      <Tooltip label={t("extensions.management.aria", { name: item.name })}>
        <Button variant="secondary" size="compact" disabled={workspace.writeBlocked}
          aria-label={t("extensions.list.openManagementAria", { name: item.name })}
          onClick={() => workspace.nav.openManagement(item.id, item.kind)}>
          {t("extensions.list.manage")}
        </Button>
      </Tooltip>
      {(skillUpdate || registryUpdate) && (
        <Button variant="secondary" size="compact" className="asb-ext-card-update" disabled={workspace.writeBlocked}
          aria-label={t("extensions.list.updateAria", { action: updateLabel, name: item.name })}
          onClick={() => {
            if (registryUpdate) workspace.nav.setDialog({ type: "mcpRegistryUpdate", report: registryUpdate });
            else if (skillUpdate) void workspace.updates.update([skillUpdate]);
          }}>
          <UpdateIcon />{updateLabel}
        </Button>
      )}
    </>
  );
}

function LibraryCard({ item, skillUpdate, workspace }: {
  item: ExtensionListItem;
  skillUpdate?: SkillUpdate;
  workspace: ExtensionWorkspace;
}) {
  const { t } = useI18n();
  const report = workspace.updates.reportMap.get(item.id);
  const registry = workspace.registryUpdates.reportMap.get(item.id);
  const registryUpdate = registry?.status === "available" ? registry : undefined;
  const failure = report?.status === "failed" ? report.message : registry?.status === "failed" ? registry.message : null;
  const metadata = item.kind === "skill"
    ? item.source?.resolvedCommit ? "GitHub" : t("extensions.list.sourceLocal")
    : item.mcpMetadata?.registry?.version;
  const description = item.kind === "skill" ? item.manifest.description : null;
  const updateText = registry?.status === "manual" ? t("extensions.registry.manualUpdate", { version: registry.version })
    : skillUpdate || registryUpdate ? t("extensions.list.updatable") : null;

  return (
    <ExtensionCard
      title={<Button variant="ghost" size="compact" className="asb-ext-card-edit"
        aria-label={t(item.kind === "skill" ? "extensions.list.editSkillAria" : "extensions.list.editMcpAria", { name: item.name })}
        onClick={() => void workspace.edit(item)}>
        {item.name}
      </Button>}
      metadata={metadata && <span className="asb-ext-card-meta">{metadata}</span>}
      status={(updateText || failure) && <>
        {updateText && <span className="asb-ext-card-tag">{updateText}</span>}
        {failure && <Tooltip asChild label={failure}>
          <span className="asb-ext-card-error" tabIndex={0}>{t("extensions.list.checkError")}</span>
        </Tooltip>}
      </>}
      description={description && <Tooltip asChild label={description}>
        <span className="asb-ext-card-summary">{description}</span>
      </Tooltip>}
      controls={<ClientToggleGroup item={item} busy={workspace.writeBlocked}
        pendingClients={MANAGEMENT_CLIENTS.filter((client) =>
          pendingDeployment(workspace.applies.pendingOperations, item, client))}
        onToggle={(client) => void workspace.toggleClient(item, client)} />}
      actions={<LibraryActions item={item} skillUpdate={skillUpdate} registryUpdate={registryUpdate} workspace={workspace} />}
    >
      {item.kind === "mcp" && <McpSummary item={item} />}
    </ExtensionCard>
  );
}

export function ExtensionLibraryCards({ workspace }: { workspace: ExtensionWorkspace }) {
  const updates = new Map(workspace.updates.updatable.map((report) => [report.definitionId, report]));
  return (
    <ul className="asb-ext-card-grid" role="list">
      {workspace.visible.map((item) => (
        <LibraryCard key={item.id} item={item} skillUpdate={updates.get(item.id)} workspace={workspace} />
      ))}
    </ul>
  );
}
