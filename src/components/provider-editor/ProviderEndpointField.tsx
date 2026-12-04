import { useId } from "react";
import type { UpstreamProtocol } from "../../api/client";
import { useI18n } from "../../i18n";
import { Input } from "../Input";
import { SettingsRow } from "../SettingsLayout";
import { PROTOCOL_NOTES } from "./draft";

interface Props {
  baseUrl: string | null;
  required?: boolean;
  protocol: UpstreamProtocol | null;
  endpointError: string | null;
  busy: boolean;
  onChange: (value: string) => void;
}

export function ProviderEndpointField({
  baseUrl, protocol, endpointError, busy, onChange, required = true,
}: Props) {
  const { t } = useI18n();
  const urlId = useId();
  const helpId = `${urlId}-help`;
  const errorId = `${urlId}-error`;
  return (
    <SettingsRow label={<label htmlFor={urlId}>{t("providers.label.serviceAddress")}</label>}
      description={protocol ? t(PROTOCOL_NOTES[protocol]) : undefined} descriptionId={helpId}
      field={<Input id={urlId} code type="url" required={required} value={baseUrl ?? ""}
        disabled={busy} aria-describedby={[protocol && helpId, endpointError && errorId].filter(Boolean).join(" ") || undefined}
        aria-invalid={endpointError ? true : undefined}
        onChange={(event) => onChange(event.target.value)} />}
      details={endpointError && <p id={errorId} className="asb-field-error" role="alert">{endpointError}</p>} />
  );
}
