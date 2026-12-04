import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { AppKind } from "../../api/client";
import type { ProviderEditorContext, ProviderEditorSection, ProviderEditorNavigation as RequestNavigation } from "../../app/provider-editor-session";
import { usePanelSlideTransition } from "../../app/usePanelSlideTransition";
import type { RouteRole } from "../model-routing/model";
import { useUnsavedChanges } from "../useUnsavedChanges";

export type { ProviderEditorSection } from "../../app/provider-editor-session";

export const PROVIDER_EDITOR_SECTIONS = ["connection", "models", "parameters"] as const;
export const OFFICIAL_EDITOR_SECTIONS = ["connection", "parameters"] as const;

export interface ProviderEditorNavigation extends RequestNavigation, Pick<ProviderEditorContext, "profileId" | "section"> {
  routeRole?: RouteRole;
}

export function useProviderEditorSections(props: ProviderEditorNavigation & {
  app: AppKind; official: boolean; dirty: boolean; busy: boolean; active: boolean;
  viewportRef: RefObject<HTMLDivElement | null>;
}) {
  const [section, updateSection] = useState<ProviderEditorSection>(
    props.official && props.section === "models" ? "connection" : props.section,
  );
  const [role, setRole] = useState<RouteRole>(props.routeRole ?? "main");
  const positions = useRef<Partial<Record<ProviderEditorSection, number>>>({});
  const seen = useRef(0);
  const current = (props.app === "codex" ? props.inventory.codex.find(({ profile }) => profile.id === props.profileId) : null)
    ?? props.inventory.profiles.find(({ profile }) => profile.app === props.app && profile.id === props.profileId);
  const originalHash = useRef(current?.fileHash ?? null);
  const stale = originalHash.current !== null && current?.fileHash !== originalHash.current;
  const leave = useUnsavedChanges(props.dirty, props.busy, { guardPageRoot: props.active });
  const changeSection = (target: ProviderEditorSection, source?: "tab") => {
    if (target === section) return;
    positions.current[section] = props.viewportRef.current?.scrollTop ?? 0;
    if (source === "tab") positions.current[target] = 0;
    updateSection(target);
  };
  // The main model is edited from the catalog; the other purposes have their own controls.
  const focusRole = (requestedRole: RouteRole = role) => requestAnimationFrame(() => {
    const target = props.viewportRef.current?.querySelector<HTMLElement>(requestedRole === "main"
      ? "[data-provider-model-entry]" : `[data-route-role="${requestedRole}"]`);
    target?.scrollIntoView({ block: "nearest" });
    const enabled = "input:not(:disabled),button:not(:disabled)";
    const control = target?.matches(enabled) ? target : target?.querySelector<HTMLElement>(enabled);
    (control ?? target)?.focus({ preventScroll: true });
  });
  useLayoutEffect(() => {
    props.viewportRef.current?.scrollTo({ top: positions.current[section] ?? 0, behavior: "instant" });
  }, [section, props.viewportRef]);
  const transition = usePanelSlideTransition<ProviderEditorSection, never, HTMLFormElement>({
    value: section, order: props.official ? OFFICIAL_EDITOR_SECTIONS : PROVIDER_EDITOR_SECTIONS,
    active: props.active, onChange: (next) => changeSection(next, "tab"),
  });
  const selectSection = (next: ProviderEditorSection, source?: "tab") => {
    const target = props.official && next === "models" ? "connection" : next;
    if (source === "tab") transition.select(target);
    else changeSection(target);
  };
  useEffect(() => {
    if (props.section !== "models" || props.official || !props.active) return;
    const frame = focusRole();
    return () => cancelAnimationFrame(frame);
  }, [props.profileId]);
  useEffect(() => {
    const request = props.request;
    if (!props.active || props.busy || !request || seen.current === request.revision) return;
    seen.current = request.revision;
    props.onRequestHandled(request.revision);
    if (!request.reload && request.app === props.app && request.profileId === props.profileId) {
      selectSection(request.section);
      setRole(request.role ?? "main");
      if (request.section === "models" && !props.official) focusRole(request.role ?? "main");
    } else leave.request(() => props.onReplaceSession(request));
  }, [props.request, props.busy, props.active]);
  return { section, selectSection, role, setRole, focusRole, leave, stale, transition };
}

/** Native constraints are checked after revealing their owning tab. */
export function validateEditorForm(form: HTMLFormElement, selectSection: (section: ProviderEditorSection) => void) {
  const invalid = [...form.elements].find((element) =>
    (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)
      && !element.disabled && !element.validity.valid,
  );
  if (!(invalid instanceof HTMLInputElement || invalid instanceof HTMLTextAreaElement || invalid instanceof HTMLSelectElement)) return true;
  const section = invalid.closest<HTMLElement>("[data-editor-section]")?.dataset.editorSection as ProviderEditorSection | undefined;
  if (section) selectSection(section);
  requestAnimationFrame(() => {
    if (invalid.validity.customError && invalid.getAttribute("aria-invalid") === "true") invalid.focus();
    else invalid.reportValidity();
  });
  return false;
}
