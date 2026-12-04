import { useRef } from "react";
import type { CodexAutomaticOperation, CodexChatReasoning } from "../../api/client";
import chatCompatibilityArt from "../../assets/provider-capabilities/chat-compatibility.svg";
import imageEditingArt from "../../assets/provider-capabilities/image-editing.svg";
import imageGenerationArt from "../../assets/provider-capabilities/image-generation.svg";
import modelListArt from "../../assets/provider-capabilities/model-list.svg";
import webSearchArt from "../../assets/provider-capabilities/web-search.svg";
import { useI18n, type MessageKey, type TFunction } from "../../i18n";
import { Button } from "../Button";
import { Select } from "../Select";
import { SettingsGroup, SettingsRow } from "../SettingsLayout";
import { Switch } from "../Switch";
import type { CodexEditorState } from "./useCodexProviderEditor";
import { AUTOMATIC_OPERATIONS, restoreCodexAutomaticOperation, setCodexOperation } from "./operations";
import "../../styles/base/provider-capabilities.css";

const operationDetails: Record<CodexAutomaticOperation, { label: MessageKey; artwork: string }> = {
  models: { label: "codex.capability.models", artwork: modelListArt },
  chatCompletions: { label: "codex.capability.chatCompletions", artwork: chatCompatibilityArt },
  alphaSearch: { label: "codex.capability.alphaSearch", artwork: webSearchArt },
  imageGeneration: { label: "codex.capability.imageGeneration", artwork: imageGenerationArt },
  imageEdit: { label: "codex.capability.imageEdit", artwork: imageEditingArt },
};

function optionLabel(option: string, t: TFunction): string {
  if (option === "true" || option === "false") return t(option === "true" ? "providerSetup.enabled" : "providerSetup.disabled");
  return ({ none: "—", enableThinking: "enable_thinking", reasoningEffort: "reasoning_effort",
    reasoningObject: "reasoning.effort", deepSeek: "DeepSeek", openRouter: "OpenRouter" } as Record<string, string>)[option] ?? option;
}

function ChatReasoning({ editor, busy }: { editor: CodexEditorState; busy: boolean }) {
  const { t } = useI18n();
  const value = editor.draft.capabilities.chatReasoning;
  const configured = value.kind === "configured";
  const update = (next: CodexChatReasoning) => editor.setDraft((current) => ({ ...current,
    capabilities: { ...current.capabilities, chatReasoning: next },
  }));
  const patch = (key: string, next: string) => {
    if (value.kind === "configured") update({ ...value, [key]: key === "separateOutput" ? next === "true" : next });
  };
  const select = (key: "thinkingParameter" | "effortParameter" | "effortMode", labelKey: MessageKey, options: readonly string[]) => <SettingsRow label={t(labelKey)}>
    <Select ariaLabel={t(labelKey)} disabled={busy} value={String(value.kind === "configured" ? value[key] : "")}
      options={options.map((option) => ({ value: option, label: optionLabel(option, t) }))}
      onChange={(next) => patch(key, next)} /></SettingsRow>;
  return <>
    <SettingsRow label={t("codex.chatReasoning.title")} description={t("codex.chatReasoning.note")}>
      <Switch checked={configured} disabled={busy} label={t("codex.chatReasoning.title")}
        onChange={(on) => update(on ? { kind: "configured", thinkingParameter: "none",
          separateOutput: false, effortParameter: "none", effortMode: "passthrough" } : { kind: "unsupported" })} />
    </SettingsRow>
    {configured && <>
      {select("thinkingParameter", "codex.chatReasoning.thinkingParam", ["none", "thinking", "enableThinking"])}
      <SettingsRow label={t("codex.chatReasoning.separateOutput")}>
        <Switch checked={value.separateOutput} disabled={busy} label={t("codex.chatReasoning.separateOutput")}
          onChange={(on) => patch("separateOutput", on ? "true" : "false")} /></SettingsRow>
      {select("effortParameter", "codex.chatReasoning.effortParam", ["none", "reasoningEffort", "reasoningObject"])}
      {select("effortMode", "codex.chatReasoning.effortMode", ["passthrough", "lowHigh", "deepSeek", "openRouter", "catalog"])}
    </>}
  </>;
}

function CapabilityCard({ editor, operation, busy }: {
  editor: CodexEditorState; operation: CodexAutomaticOperation; busy: boolean;
}) {
  const { t } = useI18n();
  const { draft, setDraft } = editor;
  const { label, artwork } = operationDetails[operation];
  const name = t(label);
  const enabled = draft.capabilities[operation];
  const automatic = draft.capabilities.automaticOperations.includes(operation);
  const switchRef = useRef<HTMLInputElement>(null);

  return <article className="asb-provider-capability-card" data-enabled={enabled || undefined}>
    <h4 className="asb-provider-capability-title">{name}</h4>
    <div className="asb-provider-capability-state">
      <span>{t(enabled ? "codex.capability.enabled" : "providerSetup.disabled")}</span>
      <Switch checked={enabled} disabled={busy} label={name} inputRef={switchRef}
        onChange={(on) => setDraft((current) => setCodexOperation(current, operation, on))} />
    </div>
    <div className="asb-provider-capability-mode">
      <span>{t(automatic ? "codex.capability.automatic" : "codex.capability.manual")}</span>
      {!automatic && <Button variant="ghost" size="compact" disabled={busy || editor.connection.modelsBusy}
        aria-label={t("codex.capability.restoreAutomaticFor", { operation: name })}
        onClick={() => {
          switchRef.current?.focus({ preventScroll: true });
          setDraft((current) => restoreCodexAutomaticOperation(current, operation));
        }}>
        {t("codex.capability.restoreAutomatic")}
      </Button>}
    </div>
    <div className="asb-provider-capability-art" aria-hidden="true"
      style={enabled ? { maskImage: `url("${artwork}")` } : undefined} />
  </article>;
}

export function CodexCapabilitiesSection({ editor, busy }: { editor: CodexEditorState; busy: boolean }) {
  const { t } = useI18n();
  const { draft } = editor;
  return <SettingsGroup title={t("codex.capabilities.title")}>
    <div className="asb-provider-capability-grid">
      {AUTOMATIC_OPERATIONS.map((operation) => <CapabilityCard key={operation} operation={operation} editor={editor} busy={busy} />)}
    </div>
    {draft.upstream === "chatCompletions" && draft.capabilities.reasoning && <ChatReasoning editor={editor} busy={busy} />}
  </SettingsGroup>;
}
