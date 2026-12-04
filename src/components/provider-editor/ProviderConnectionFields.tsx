import { usesClaudeManagedAuth } from "../../api/claude-accounts";
import { useId } from "react";
import type { UpstreamProtocol } from "../../api/client";
import { useI18n } from "../../i18n";
import { SettingsGroup, SettingsRow } from "../SettingsLayout";
import { clientName } from "../../lib/client-name";
import { requiresGateway } from "../../lib/protocol";
import { Input } from "../Input";
import { Select } from "../Select";
import { applyProviderPreset } from "./draft";
import { providerPreset } from "../../lib/provider-catalog";
import { ProviderCredentialField } from "./ProviderCredentialField";
import { ProviderEndpointField } from "./ProviderEndpointField";
import { ResponsesRequestModeField } from "./ResponsesRequestModeField";
import type { ProviderEditorState } from "./useProviderEditor";

interface Props { editor: ProviderEditorState; busy: boolean; autoFill?: boolean }

function ProtocolField({ editor, busy }: Props) {
  const { t } = useI18n();
  const { draft, setDraft } = editor;
  return (
    <SettingsRow label={t("providers.label.apiFormat")}>
      <Select ariaLabel={t("providers.label.apiFormat")} value={draft.upstreamProtocol} disabled={busy}
        options={[
          { value: "anthropicMessages", label: "Anthropic Messages (/v1/messages)" },
          { value: "chatCompletions", label: "Chat Completions (/chat/completions)" },
          { value: "responses", label: "Responses (/responses)" },
          { value: "geminiGenerateContent", label: "Gemini Native (generateContent)" },
        ]}
        onChange={(value) => {
          const upstreamProtocol = value as UpstreamProtocol;
          setDraft((current) => ({
            ...current, upstreamProtocol,
            authentication: upstreamProtocol === "geminiGenerateContent" && current.authentication === "xApiKey"
              || upstreamProtocol !== "geminiGenerateContent" && current.authentication === "xGoogApiKey"
              ? null : current.authentication,
            responsesOptions: upstreamProtocol === "responses"
              ? { requestMode: "standard" } : null,
          }));
        }} />
    </SettingsRow>
  );
}

export function ProviderConnectionFields({ editor, busy, autoFill }: Props) {
  const { t } = useI18n();
  const { draft, setDraft, connection } = editor;
  const modelsHelp = useId();
  const native = draft.connection?.claudeNative;
  const managed = usesClaudeManagedAuth(draft.connection);
  const routeDescription = native ? t("providers.editor.route.claudeNative", { kind: native.kind })
    : requiresGateway(draft) ? <span className="asb-warn-text">{connection.gatewayRouteWarning}</span>
    : t("providers.editor.route.direct", { client: clientName(draft.app) });
  return (
    <SettingsGroup title={t("providers.editor.section.connection")} description={routeDescription}>
        <ProtocolField editor={editor} busy={busy || !!native} />
        {draft.upstreamProtocol === "responses" && <ResponsesRequestModeField
          value={draft.responsesOptions?.requestMode ?? null} busy={busy}
          onChange={(requestMode) => setDraft((current) => ({ ...current, responsesOptions: { requestMode } }))} />}
        <ProviderEndpointField busy={busy} required={!native} baseUrl={draft.baseUrl} protocol={draft.upstreamProtocol}
          endpointError={connection.endpointError}
          onChange={(value) => setDraft((current) => {
            const preset = autoFill && !current.model ? providerPreset(value) : undefined;
            return preset ? { ...applyProviderPreset(current, preset), baseUrl: value } : { ...current, baseUrl: value };
          })} />
        <ProviderCredentialField key={`credential-${draft.app}`} busy={busy}
          value={draft.apiKey} protocol={draft.upstreamProtocol}
          authentication={draft.authentication}
          required={!managed && !native}
          onChange={(value) => setDraft((current) => ({ ...current, apiKey: value }))} />
        {!native && !managed && <SettingsRow label={t("providers.editor.modelsUrl")}
          description={t("providers.editor.modelsUrlNote")} descriptionId={modelsHelp}
          field={<Input type="url" aria-label={t("providers.editor.modelsUrl")} aria-describedby={modelsHelp}
            value={draft.connection?.modelsUrl ?? ""} disabled={busy}
            placeholder={draft.connection?.isFullUrl ? t("providers.editor.modelsUrlRequired") : t("providers.editor.optional")}
            onChange={(event) => setDraft((current) => ({
              ...current,
              connection: { ...current.connection, modelsUrl: event.target.value.trim() || null },
            }))} />} />}
    </SettingsGroup>
  );
}
