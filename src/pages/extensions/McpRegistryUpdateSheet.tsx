import { ArrowUpRight, Plug } from "lucide-react";
import type { McpRegistryUpdate } from "../../api/extensions/registry";
import { ConfirmSheet } from "../../components/ConfirmSheet";
import { FactList } from "../../components/FactList";
import { useI18n } from "../../i18n";
import { deployUpdatedDefinition } from "./ExtensionEditorDialogs";
import type { ExtensionWorkspace } from "./useExtensionWorkspace";

export function McpRegistryUpdateSheet({ workspace: w, report, onClose = w.nav.closeDialog, onApply }: {
  workspace: ExtensionWorkspace;
  report: McpRegistryUpdate;
  onClose?: () => void;
  onApply?: () => void;
}) {
  const { t } = useI18n();
  const item = w.items.find((entry) => entry.id === report.definitionId);
  const previous = item?.mcpMetadata?.registry;
  const stale = !previous || item?.revision !== report.revision;
  const associate = report.action === "associateCurrent";
  const confirm = async () => {
    if (stale) return;
    if (onApply) { onApply(); return; }
    const saved = await w.registryUpdates.apply(report);
    if (!saved) return;
    onClose();
    if (saved.kind === "endpointReplaced") await deployUpdatedDefinition(w, saved.preparation);
  };
  return <ConfirmSheet title={t(associate ? "extensions.registry.associateTitle" : "extensions.registry.updateTitle", { name: item?.name ?? report.source.name })}
    confirmLabel={t(associate ? "extensions.registry.associateVersion" : "extensions.registry.confirmUpdate")} busy={w.busy} confirmDisabled={stale || w.writeBlocked}
    onCancel={onClose} onConfirm={() => void confirm()}>
    {stale ? <p role="alert">{t("extensions.registry.updateStale")}</p> : <>
      <p>{previous.version === report.source.version
        ? t("extensions.registry.sourceVersion", { name: report.source.name, version: report.source.version })
        : t("extensions.registry.versionChange", { from: previous.version, to: report.source.version })}</p>
      <FactList rows={[
        { label: t("extensions.registry.currentEndpoint"), icon: Plug, format: "code",
          value: associate ? report.source.endpoint : previous.endpoint },
        ...(associate ? [] : [{ label: t("extensions.registry.nextEndpoint"), icon: ArrowUpRight,
          format: "code" as const, value: report.source.endpoint }]),
      ]} />
      <p>{t(associate ? "extensions.registry.associateEffect" : "extensions.registry.updateEffect")}</p>
    </>}
  </ConfirmSheet>;
}
