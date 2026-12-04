import { useMessageState } from "../../i18n/use-message-state";
import { uiMessage } from "../../i18n/errors";
import { useId, useState } from "react";
import type { CodexUpstream } from "../../api/client";
import type { ProviderConnectionOptions } from "../../api/providers";
import { useI18n } from "../../i18n";
import { SettingsGroup, SettingsRow } from "../SettingsLayout";
import { clientName } from "../../lib/client-name";
import { requiresGateway } from "../../lib/protocol";
import { Input } from "../Input";
import { Select } from "../Select";
import { providerPreset } from "../../lib/provider-catalog";
import { Textarea } from "../Textarea";
import { ProviderCredentialField } from "../provider-editor/ProviderCredentialField";
import { ProviderEndpointField } from "../provider-editor/ProviderEndpointField";
import { ResponsesRequestModeField } from "../provider-editor/ResponsesRequestModeField";
import { applyCodexPreset, reconcileCodexUpstream } from "./draft";
import type { CodexEditorState } from "./useCodexProviderEditor";

interface Props { editor: CodexEditorState; busy: boolean; autoFill?: boolean }

function ProtocolField({ editor, busy }: Props) {
  const { t } = useI18n();
  const { draft, setDraft } = editor;
  return (
    <SettingsRow label={t("codex.connection.apiFormat")}>
      <Select ariaLabel={t("codex.connection.apiFormat")} value={draft.upstream} disabled={busy}
        options={[
          { value: "responses", label: "Responses (/responses)" },
          { value: "chatCompletions", label: "Chat Completions (/chat/completions)" },
          { value: "anthropicMessages", label: "Anthropic Messages (/v1/messages)" },
        ]}
        onChange={(value) => setDraft((current) =>
          reconcileCodexUpstream(current, value as CodexUpstream))} />
    </SettingsRow>
  );
}

function OverrideFields({ editor, busy }: Props) {
  const { t } = useI18n();
  const { draft, setDraft } = editor;
  const overrides = draft.connection.localProxyRequestOverrides ?? null;
  const [headers, setHeaders] = useState(() =>
    JSON.stringify(overrides?.headers ?? {}, null, 2));
  const [body, setBody] = useState(() =>
    JSON.stringify(overrides?.body ?? {}, null, 2));
  const [problem, setProblem] = useMessageState();
  const update = (patch: Partial<ProviderConnectionOptions>) =>
    setDraft((current) => ({ ...current, connection: { ...current.connection, ...patch } }));
  const applyOverrides = (parsedHeaders: Record<string, string>, parsedBody: Record<string, unknown>) => {
    const emptyHeaders = Object.keys(parsedHeaders).length === 0;
    const emptyBody = Object.keys(parsedBody).length === 0;
    update({ localProxyRequestOverrides: emptyHeaders && emptyBody ? null : {
      headers: parsedHeaders,
      body: emptyBody ? null : parsedBody,
    } });
  };
  return (
    <>
      <SettingsRow label={t("codex.connection.customUserAgent")}>
        <Input aria-label={t("codex.connection.customUserAgent")} value={draft.connection.customUserAgent ?? ""} disabled={busy}
          onChange={(e) => update({ customUserAgent: e.target.value || null })} />
      </SettingsRow>
      <SettingsRow label={t("codex.connection.headersOverride")} description={t("codex.connection.overrideNote")}
        details={<Textarea code aria-label={t("codex.connection.headersOverride")} value={headers} disabled={busy}
          onChange={(e) => {
            setHeaders(e.target.value);
            try {
              const parsed = JSON.parse(e.target.value);
              if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)
                || Object.values(parsed).some((value) => typeof value !== "string")) {
                throw uiMessage("codex.connection.headersMustBeObject");
              }
              setProblem(null);
              applyOverrides(parsed, parseBody(body));
            } catch (error) {
              setProblem(error);
            }
          }} />} />
      <SettingsRow label={t("codex.connection.bodyOverride")}
        details={<Textarea code aria-label={t("codex.connection.bodyOverride")} value={body} disabled={busy}
          onChange={(e) => {
            setBody(e.target.value);
            try {
              const parsed = parseBody(e.target.value);
              setProblem(null);
              applyOverrides(parseHeaders(headers), parsed);
            } catch (error) {
              setProblem(error);
            }
          }} />} />
      {problem && <p className="asb-field-error" role="alert">{problem}</p>}
    </>
  );
}

function parseHeaders(raw: string): Record<string, string> {
  const parsed = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)
    || Object.values(parsed).some((value) => typeof value !== "string")) {
    throw uiMessage("codex.connection.headersMustBeObject");
  }
  return parsed;
}

function parseBody(raw: string): Record<string, unknown> {
  const text = raw.trim();
  if (text === "" || text === "{}" || text === "null") return {};
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw uiMessage("codex.connection.bodyMustBeObject");
  }
  return parsed as Record<string, unknown>;
}

export function CodexConnectionFields({ editor, busy, autoFill }: Props) {
  const { t } = useI18n();
  const { draft, setDraft, connection } = editor;
  const modelsHelp = useId();
  const gatewayRoute = requiresGateway({
    app: "codex",
    routeMode: "custom",
    baseUrl: draft.endpoint,
    upstreamProtocol: draft.upstream,
    responsesOptions: draft.upstream === "responses" ? { requestMode: draft.requestMode } : null,
    connection: draft.connection,
    subagentRoute: draft.subagentRoute,
    modelRoutes: draft.modelRoutes,
    authentication: draft.authentication,
  });
  return (
    <SettingsGroup title={t("codex.connection.title")} description={<>
      {gatewayRoute ? <span className="asb-warn-text">{connection.gatewayRouteWarning}</span>
        : t("providers.editor.route.direct", { client: clientName("codex") })}
      {draft.upstream !== "responses" && <span className="asb-warn-text">{t("codex.connection.chatRouteWarning")}</span>}
    </>}>
        <ProtocolField editor={editor} busy={busy} />
        {draft.upstream === "responses" && <ResponsesRequestModeField value={draft.requestMode} busy={busy}
          onChange={(requestMode) => setDraft((current) => ({ ...current, requestMode }))} />}
        <ProviderEndpointField busy={busy} baseUrl={draft.endpoint} protocol={draft.upstream}
          endpointError={connection.endpointError}
          onChange={(value) => setDraft((current) => {
            const preset = autoFill && !current.catalog.length ? providerPreset(value) : undefined;
            if (!preset || preset.protocol === "geminiGenerateContent") return { ...current, endpoint: value };
            return { ...applyCodexPreset(current, preset), endpoint: value };
          })} />
        <ProviderCredentialField busy={busy} value={draft.apiKey} protocol={draft.upstream}
          authentication={draft.authentication}
          onChange={(value) => setDraft((current) => ({ ...current, apiKey: value }))} />
        <SettingsRow label={t("codex.connection.modelsUrl")} description={t("providers.editor.modelsUrlNote")} descriptionId={modelsHelp}
          field={<Input type="url" aria-label={t("codex.connection.modelsUrl")} aria-describedby={modelsHelp}
            value={draft.connection.modelsUrl ?? ""} disabled={busy}
            placeholder={draft.connection.isFullUrl ? t("codex.connection.modelsUrlRequired") : t("codex.optional")}
            onChange={(event) => setDraft((current) => ({
              ...current,
              connection: { ...current.connection, modelsUrl: event.target.value.trim() || null },
            }))} />} />
        {gatewayRoute && <OverrideFields editor={editor} busy={busy} />}
    </SettingsGroup>
  );
}
