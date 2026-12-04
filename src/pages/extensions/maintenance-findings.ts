import type { ExtensionDiagnostic, ExtensionDiscovery, ExtensionListItem, SkillUpdate } from "../../api/client";
import type { MaintenanceIssue, MaintenanceIssueGroup } from "../../api/extensions/maintenance";
import type { McpRegistryUpdate } from "../../api/extensions/registry";
import type { ExtensionWorkspace } from "./useExtensionWorkspace";

type FindingDetails =
  | { type: "skillUpdate"; report: SkillUpdate }
  | { type: "mcpUpdate"; report: McpRegistryUpdate }
  | { type: "deploymentMissing"; diagnosticIds: string[]; detail?: string }
  | { type: Exclude<MaintenanceIssue, "deploymentMissing">; detail?: string };

export type MaintenanceFinding = FindingDetails & { item: ExtensionListItem };

export function onlineSource(item: ExtensionListItem): boolean {
  return item.kind === "skill" ? Boolean(item.source?.resolvedCommit) : Boolean(item.mcpMetadata?.registry);
}

function sourceFinding(
  w: ExtensionWorkspace, item: ExtensionListItem, skillUpdate: SkillUpdate | undefined,
): FindingDetails | null {
  if (!onlineSource(item)) return { type: "sourceUnlinked" };
  if (item.kind === "skill") {
    if (skillUpdate?.revision === item.revision) return { type: "skillUpdate", report: skillUpdate };
    const report = w.updates.reportMap.get(item.id);
    if (report?.status === "current") return null;
    return { type: "updateUnchecked", detail: report?.status === "failed" ? report.message : undefined };
  }
  const report = w.registryUpdates.reportMap.get(item.id);
  if (report?.status === "current") return null;
  if (report?.status === "available") return { type: "mcpUpdate", report };
  if (report?.status === "manual") return { type: "registryMigration", detail: report.version };
  return { type: "updateUnchecked", detail: report?.status === "failed" ? report.message : undefined };
}

function deploymentFindings(
  item: ExtensionListItem, diagnostics: Map<string, ExtensionDiagnostic>,
): FindingDetails[] {
  const targets = item.bindings.filter((binding) => binding.desired === "enabled")
    .map((binding) => ({ binding, diagnostic: diagnostics.get(binding.id) }));
  const fixable = targets.flatMap(({ diagnostic }) => diagnostic?.remediation.kind === "auto" ? [diagnostic.id] : []);
  const findings: FindingDetails[] = [];
  const missing = targets.filter(({ binding, diagnostic }) => binding.fileState === "missing" ||
    diagnostic?.code === "managedTargetMissing" || diagnostic?.code === "managedEntryMissing");
  if (fixable.length > 0 || missing.length > 0) {
    const manual = missing.find(({ diagnostic }) => diagnostic?.remediation.kind === "manual")?.diagnostic?.remediation;
    findings.push({ type: "deploymentMissing", diagnosticIds: fixable, detail: manual?.kind === "manual" ? manual.reason : undefined });
  }
  if (targets.some(({ binding, diagnostic }) => diagnostic
      ? diagnostic.code === "managedTargetExternalChange" : binding.fileState === "externalChange")) {
    findings.push({ type: "deploymentChanged" });
  }
  if (targets.some(({ binding, diagnostic }) => diagnostic
      ? diagnostic.code === "managedTargetUnreadable" : binding.fileState === "unreadable")) {
    findings.push({ type: "deploymentUnreadable" });
  }
  if (targets.some(({ binding, diagnostic }) => !diagnostic && binding.fileState === "pendingApply" && !binding.lockedDigest)) {
    findings.push({ type: "deploymentPending" });
  }
  if (targets.length > 0 && item.dependencyStates.some((dependency) => dependency.state !== "bound")) {
    findings.push({ type: "dependencyUnavailable" });
  }
  return findings;
}

export function maintenanceFindings(w: ExtensionWorkspace, scan: ExtensionDiscovery | null): MaintenanceFinding[] {
  const updateById = new Map(w.updates.updatable.map((report) => [report.definitionId, report]));
  const diagnostics = new Map(scan?.diagnostics.flatMap((diagnostic) =>
    diagnostic.subject.kind === "managedBinding" ? [[diagnostic.subject.bindingId, diagnostic] as const] : [],
  ));
  return w.items.flatMap((item) => {
    const source = sourceFinding(w, item, updateById.get(item.id));
    return [...(source ? [source] : []), ...deploymentFindings(item, diagnostics)].map((finding) => ({ ...finding, item }));
  });
}

export function analysisGroups(findings: MaintenanceFinding[]): MaintenanceIssueGroup[] {
  const groups = new Map<MaintenanceIssue, MaintenanceIssueGroup>();
  for (const finding of findings) {
    const { type } = finding;
    if (type === "skillUpdate" || type === "mcpUpdate") continue;
    const group = groups.get(type) ?? { issue: type, affected: 0, previewable: 0 };
    group.affected += 1;
    if (type === "deploymentPending" || (type === "deploymentMissing" && finding.diagnosticIds.length > 0)) {
      group.previewable += 1;
    }
    groups.set(type, group);
  }
  return [...groups.values()].sort((first, second) => first.issue.localeCompare(second.issue));
}
