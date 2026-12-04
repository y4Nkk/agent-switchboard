import { useEffect, useRef, useState } from "react";
import type { ExtensionKind } from "../../api/client";
import type { SkillUpdatePreparation } from "../../app/extensions/extension-ops";
import { analysisGroups, maintenanceFindings, onlineSource } from "./maintenance-findings";
import type { ExtensionApplyResult } from "./useExtensionApplies";
import type { ExtensionWorkspace } from "./useExtensionWorkspace";

export type MaintenanceResult = "success" | "needsReview" | "cancelled" | "unverified";

export function useExtensionMaintenance(w: ExtensionWorkspace) {
  const [checked, setChecked] = useState(false);
  const [checking, setChecking] = useState<"local" | "upstream" | null>(null);
  const [acting, setActing] = useState(false);
  const [result, setResult] = useState<MaintenanceResult | null>(null);
  const [localError, setLocalError] = useState(false);
  const started = useRef(false);
  const running = useRef(false);
  const scan = w.discovery.stale ? null : w.discovery.snapshot;
  const findings = checked && !checking ? maintenanceFindings(w, scan) : [];
  const check = async () => {
    if (running.current || w.ext.isBusy()) return;
    running.current = true;
    setChecked(false);
    setChecking("local");
    setResult(null);
    try {
      const [workspace, discovery] = await Promise.all([w.ext.refresh(), w.discovery.scan()]);
      setLocalError(workspace === null || discovery === null);
      if (!workspace) return;
      const online = workspace.items.filter(onlineSource);
      setChecking("upstream");
      await w.updates.check(online.filter((item) => item.kind === "skill").map((item) => item.id), true);
      await w.registryUpdates.check(online.filter((item) => item.kind === "mcp").map((item) => item.id), true);
      setChecked(true);
    } finally {
      setChecking(null);
      running.current = false;
    }
  };
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void check();
  }, [check]);
  const checkSource = (id: string, kind: ExtensionKind) =>
    kind === "skill" ? w.updates.check([id], true) : w.registryUpdates.check([id], true);
  const apply = async (action: () => Promise<MaintenanceResult>) => {
    if (running.current || w.ext.isBusy()) return;
    running.current = true;
    setActing(true);
    setResult(null);
    try {
      setResult(await action());
    } finally {
      setActing(false);
      running.current = false;
    }
  };
  return {
    checked, checking, localError: localError || w.discovery.stale, acting, result, check, apply, checkSource, findings,
    groups: analysisGroups(findings),
    observationsOutsideLibrary: scan?.observations.filter((entry) => !entry.managed).length ?? 0,
    diagnosticsOutsideLibrary: scan?.diagnostics.filter((entry) => entry.subject.kind !== "managedBinding").length ?? 0,
    clearResult: () => setResult(null),
  };
}

export function planResult(status: ExtensionApplyResult["status"]): MaintenanceResult {
  if (status === "applied") return "success";
  if (status === "cancelled") return "cancelled";
  if (status === "unverified") return "unverified";
  return "needsReview";
}

export async function deployMaintainedDefinition(
  w: ExtensionWorkspace, preparation: SkillUpdatePreparation | null,
): Promise<MaintenanceResult> {
  if (!preparation) return "needsReview";
  if (preparation.deployment === "unverified") return "unverified";
  if (preparation.deployment === "notRequired") return "success";
  const result = await w.applies.run({
    operations: [{ operation: "update", definitionId: preparation.definition.id }],
  });
  return result.status === "cancelled" ? "needsReview" : planResult(result.status);
}
