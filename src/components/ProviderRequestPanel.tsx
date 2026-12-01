import { useId } from "react";
import type { ProviderDiagnosticKind, ProviderRequestTarget, ProviderRequestOutcome } from "../api/client";
import type { MessageKey } from "../i18n";
import { useI18n } from "../i18n";
import { protocolLabel } from "../lib/protocol";
import { Button } from "./Button";
import { ProviderDiagnosticDetails } from "./ProviderDiagnosticDetails";
import { Input } from "./Input";
import { ModelPicker } from "./ModelPicker";
import { Time } from "./Time";
import { ScrollArea } from "./ScrollArea";
import { SettingsGroup, SettingsRow } from "./SettingsLayout";
import { CheckIcon, CloseIcon, RequestIcon } from "./icons";
import { useProviderRequest, type RequestView } from "./use-provider-request";

const OUTCOME_TITLES: Record<ProviderRequestOutcome, MessageKey> = {
  success: "providers.request.outcome.success",
  authenticationFailed: "providers.request.outcome.authFailed",
  rateLimited: "providers.request.outcome.rateLimited",
  httpError: "providers.request.outcome.httpError",
  networkError: "providers.request.outcome.networkError",
  timeout: "providers.request.outcome.timeout",
  invalidResponse: "providers.request.outcome.invalidResponse",
  cancelled: "providers.request.outcome.cancelled",
};

const DIAGNOSTIC_TITLES: Record<ProviderDiagnosticKind, MessageKey> = {
  dns: "providers.request.diag.dns",
  tls: "providers.request.diag.tls",
  network: "providers.request.diag.network",
  timeout: "providers.request.diag.timeout",
  websocketUnsupported: "providers.request.diag.websocketUnsupported",
  endpoint: "providers.request.diag.endpoint",
  authentication: "providers.request.diag.authentication",
  requestParameters: "providers.request.diag.requestParameters",
  modelNotFound: "providers.request.diag.modelNotFound",
  rateLimit: "providers.request.diag.rateLimit",
  upstream: "providers.request.diag.upstream",
  responseParse: "providers.request.diag.responseParse",
  streamParse: "providers.request.diag.streamParse",
};

const PHASE_TITLES: Record<RequestView["phase"], MessageKey> = {
  preparing: "providers.request.phase.preparing",
  ready: "providers.request.phase.ready",
  sending: "providers.request.phase.sending",
  cancelling: "providers.request.phase.cancelling",
  complete: "providers.request.phase.complete",
  failed: "providers.request.phase.failed",
  cancelled: "providers.request.phase.cancelled",
};

const PHASE_HELP: Partial<Record<RequestView["phase"], MessageKey>> = {
  ready: "providers.request.note.ready",
  sending: "providers.request.note.sending",
  cancelling: "providers.request.note.cancelling",
  cancelled: "providers.request.note.cancelled",
};

function RequestReceipt({ view }: { view: RequestView }) {
  const { t } = useI18n();
  const { phase, result, error } = view;
  const diagnostic = result?.diagnostic;
  const success = result?.outcome === "success";
  const cancelled = result?.outcome === "cancelled" || phase === "cancelled";
  const failure = phase === "failed" || (result !== null && !success && !cancelled);
  const StatusIcon = success ? CheckIcon : failure ? CloseIcon : RequestIcon;
  const title = diagnostic ? DIAGNOSTIC_TITLES[diagnostic.kind] : result ? OUTCOME_TITLES[result.outcome] : PHASE_TITLES[phase];
  const help = PHASE_HELP[phase];
  return (
    <div role="status" aria-label={t("providers.request.receipt.aria")} aria-live="polite">
      <SettingsGroup title={t("providers.request.receipt.aria")} description={help && t(help)} actions={
        <span className="asb-request-status" data-phase={success ? "success" : failure ? "failure" : phase}>
          <StatusIcon aria-hidden="true" />{t(title)}
        </span>
      }>
        {result && <p className="asb-request-metrics">
          {!diagnostic && result.status !== null && <>HTTP {result.status} · </>}{result.latencyMs} ms
          {result.model !== null && t("providers.request.metrics.model", { model: result.model })}
          {" · "}<Time iso={result.at} />
        </p>}
        {success && <ScrollArea className="asb-request-reply" aria-label={t("providers.request.receipt.aria")}>
          <blockquote>{result.reply}</blockquote>
        </ScrollArea>}
        {diagnostic ? <ProviderDiagnosticDetails diagnostic={diagnostic} /> : result?.error && <p className="asb-warn-text">{result.error}</p>}
        {error && <p className="asb-field-error" role="alert">{error}</p>}
      </SettingsGroup>
    </div>
  );
}

type RequestControls = ReturnType<typeof useProviderRequest>;

function RequestModelField({ request, active }: { request: RequestControls; active: boolean }) {
  const { t } = useI18n();
  const id = useId();
  const { view, model, models, modelsBusy, modelsError } = request;
  const disabled = request.busy || modelsBusy || !view.preparation;
  return <SettingsRow label={<label htmlFor={id}>{t("providers.request.field.model")}</label>} field={
    <Input id={id} code value={model} placeholder={t("providers.request.field.modelPlaceholder")} disabled={disabled}
      onChange={(event) => request.setModel(event.target.value)} />
  } details={modelsError && <p className="asb-field-error" role="alert">{modelsError}</p>}>
    {models && <ModelPicker models={models.map(({ id, ownedBy }) => ({ value: id, label: id, group: ownedBy }))}
      current={model} ariaLabel={t("providers.request.field.modelPickerAria")} disabled={!active || disabled} onSelect={request.setModel} />}
    <Button variant="secondary" disabled={disabled} onClick={() => void request.fetchModels()}>
      {modelsBusy ? t("providers.request.fetching") : t("providers.request.fetchModels")}
    </Button>
  </SettingsRow>;
}

function RequestAction({ request }: { request: RequestControls }) {
  const { t } = useI18n();
  const { view, model, busy, modelsBusy } = request;
  if (!view.preparation && view.phase !== "preparing") {
    return <Button variant="primary" onClick={request.reload}>{t("providers.request.reload")}</Button>;
  }
  if (busy) return <Button variant="secondary" disabled={view.phase === "cancelling"} onClick={request.cancel}>
    <CloseIcon />{view.phase === "cancelling" ? t("providers.request.cancelling") : t("providers.request.cancel")}
  </Button>;
  return <Button variant="primary" disabled={!view.preparation || modelsBusy || !model.trim()} onClick={request.send}>
    <RequestIcon />{t("providers.request.send")}
  </Button>;
}

export function ProviderRequestPanel({ target, name, active }: { target: ProviderRequestTarget; name: string; active: boolean }) {
  const { t } = useI18n();
  const endpointId = useId();
  const request = useProviderRequest(target, active);
  const { view } = request;
  const { preparation } = view;
  return (
    <section className="asb-request-panel" aria-label={t("providers.request.aria", { name })}>
      <SettingsGroup title={t("providers.test.liveRequest")}
        description={t(target.kind === "draft" ? "providers.request.note.draft" : "providers.request.note.saved")}
        actions={!preparation && <RequestAction request={request} />}>
        {preparation && <SettingsRow label={<label htmlFor={endpointId}>{t("providers.request.field.endpoint")}</label>}
          description={`${t("providers.label.apiFormat")} · ${protocolLabel(t, preparation.upstreamProtocol)}`}
          field={<Input id={endpointId} code readOnly value={preparation.endpoint} />} />}
        <RequestModelField request={request} active={active} />
        {preparation && <SettingsRow label={t("providers.request.field.prompt")} description={<>
          <span className="asb-request-prompt">{preparation.prompt}</span>
          <span>{t("providers.request.note.cost")}</span>
        </>}>
          <RequestAction request={request} />
        </SettingsRow>}
      </SettingsGroup>
      <RequestReceipt view={view} />
    </section>
  );
}
