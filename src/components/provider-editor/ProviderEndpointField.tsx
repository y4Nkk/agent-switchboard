import { useId } from "react";
import type { ProviderEndpoints, UpstreamProtocol } from "../../api/client";
import { useI18n } from "../../i18n";
import { Input } from "../Input";
import { SettingsRow } from "../SettingsLayout";
import { PROTOCOL_NOTES } from "./draft";

interface Props {
  baseUrl: string | null;
  required?: boolean;
  protocol: UpstreamProtocol | null;
  endpoints: ProviderEndpoints | null;
  endpointError: string | null;
  resolvingEndpoint: boolean;
  busy: boolean;
  onChange: (value: string) => void;
}

export function ProviderEndpointField({
  baseUrl, protocol, endpoints, endpointError, resolvingEndpoint, busy, onChange, required = true,
}: Props) {
  const { t } = useI18n();
  const urlId = useId();
  const helpId = `${urlId}-help`;
  const resultId = `${urlId}-result`;
  const feedback = resolvingEndpoint || endpointError || endpoints;
  return (
    <SettingsRow label={<label htmlFor={urlId}>{t("providers.label.serviceAddress")}</label>}
      description={protocol ? t(PROTOCOL_NOTES[protocol]) : undefined} descriptionId={helpId}
      field={<Input id={urlId} code type="url" required={required} value={baseUrl ?? ""}
        disabled={busy} aria-describedby={[protocol && helpId, feedback && resultId].filter(Boolean).join(" ") || undefined}
        aria-invalid={endpointError ? true : undefined}
        onChange={(event) => onChange(event.target.value)} />}
      details={feedback && <div id={resultId} aria-live="polite">
        {resolvingEndpoint && <p className="asb-field-help">{t("providers.editor.resolvingEndpoint")}</p>}
        {endpointError && <p className="asb-field-error" role="alert">{endpointError}</p>}
        {endpoints && <label className="asb-field">
          <span>{t("providers.label.requestUrl")}</span>
          <Input code readOnly value={endpoints.requestUrl} />
        </label>}
      </div>} />
  );
}
