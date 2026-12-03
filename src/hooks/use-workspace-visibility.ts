import { useSyncExternalStore } from "react";
import { onWorkspaceVisibilityChanged, readWorkspaceVisibility } from "../api/client";
import { WorkspaceVisibilityStore } from "./workspace-visibility";

const workspace = new WorkspaceVisibilityStore(onWorkspaceVisibilityChanged, readWorkspaceVisibility, () => document);

export function useWorkspaceVisibility(active: boolean) {
  const state = useSyncExternalStore(workspace.subscribe, workspace.getSnapshot, workspace.getSnapshot);
  return { ...state, visible: active && state.visible, retry: workspace.retry };
}
