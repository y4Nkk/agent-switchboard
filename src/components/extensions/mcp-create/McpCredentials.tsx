import { useRef } from "react";
import { useI18n } from "../../../i18n";
import { Button } from "../../Button";
import { Input } from "../../Input";
import { Select } from "../../Select";
import { SettingsRow } from "../../SettingsLayout";
import { Switch } from "../../Switch";
import { Textarea } from "../../Textarea";
import { Tooltip } from "../../Tooltip";
import { PlusIcon, TrashIcon } from "../../icons";
import type { CreateCredential } from "./mcp-json";
import { credentialText, credentialValue, type CredentialRow } from "./wizard-state";

interface ValueProps {
  value: CreateCredential;
  label: string;
  busy: boolean;
  canKeep?: boolean;
  onChange: (value: CreateCredential) => void;
}

function CredentialFields({ value, label, busy, canKeep, onChange }: ValueProps) {
  const { t } = useI18n();
  const text = credentialText(value);
  const inputProps = {
    "aria-label": t("mcp.credential.valueAria", { label }), value: text, disabled: busy, autoComplete: "off",
    onChange: (event: { target: { value: string } }) => onChange(credentialValue(value.mode, event.target.value)),
  };
  const valueModes = [
    { value: "plain", label: t("mcp.credential.plain") },
    { value: "envRef", label: t("mcp.credential.envRef") },
    { value: "secret", label: t("mcp.credential.secret") },
  ];
  return (
    <>
      <div className="asb-mcp-slot-kind">
        <Select ariaLabel={t("mcp.credential.valueModeAria", { label })} value={value.mode} disabled={busy}
          options={canKeep ? [{ value: "secretConfigured", label: t("mcp.credential.keepStored") }, ...valueModes] : valueModes}
          onChange={(mode) => onChange(credentialValue(mode as CreateCredential["mode"], text))} />
      </div>
      <div className="asb-mcp-slot-value">
        {value.mode === "secretConfigured" ? <span className="asb-scope-note">{t("mcp.credential.storedNote")}</span>
          : value.mode === "envRef" ? <Input code {...inputProps} placeholder={t("mcp.placeholder.envName")} />
          : value.mode === "secret" && !/[\r\n]/.test(text) ? <Input {...inputProps} type="password" placeholder={t("mcp.placeholder.newSecret")} />
            : <Textarea code rows={1} {...inputProps} placeholder={t("mcp.placeholder.value")} />}
      </div>
    </>
  );
}

interface RowsProps {
  rows: CredentialRow[];
  kind: "env" | "headers";
  busy: boolean;
  onChange: (rows: CredentialRow[]) => void;
}

export function McpCredentialRows({ rows, kind, busy, onChange }: RowsProps) {
  const { t } = useI18n();
  const isEnv = kind === "env";
  const label = t(isEnv ? "mcp.field.env" : "mcp.field.headers");
  const nextId = useRef(Math.max(0, ...rows.map(({ id }) => id)) + 1);
  const addLabel = t(isEnv ? "mcp.env.add" : "mcp.headers.add");
  return (
    <SettingsRow label={label} details={rows.length > 0 && <div role="group" aria-label={label}>
      {rows.map((row, index) => (
        <div className="asb-mcp-credential-row" key={row.id}>
          <div className="asb-mcp-slot-name">
            <Input code aria-label={t(isEnv ? "mcp.env.nameAria" : "mcp.headers.nameAria", { index: index + 1 })}
              placeholder={isEnv ? t("mcp.placeholder.varName") : t("mcp.placeholder.headerName")}
              value={row.name} disabled={busy || row.value.mode === "secretConfigured"}
              onChange={(event) => onChange(rows.map((item) => item.id === row.id ? { ...item, name: event.target.value } : item))} />
          </div>
          <CredentialFields label={t(isEnv ? "mcp.env.rowLabel" : "mcp.headers.rowLabel", { index: index + 1 })} value={row.value} busy={busy}
            canKeep={row.storedName === row.name}
            onChange={(value) => onChange(rows.map((item) => item.id === row.id ? { ...item, value } : item))} />
          <div className="asb-mcp-slot-remove">
            <Tooltip label={t(isEnv ? "mcp.env.remove" : "mcp.headers.remove", { index: index + 1 })}>
              <Button variant="icon" disabled={busy} aria-label={t(isEnv ? "mcp.env.remove" : "mcp.headers.remove", { index: index + 1 })}
                onClick={() => onChange(rows.filter(({ id }) => id !== row.id))}><TrashIcon /></Button>
            </Tooltip>
          </div>
        </div>
      ))}
    </div>}>
      <Tooltip label={addLabel}>
        <Button variant="icon" disabled={busy} aria-label={addLabel}
          onClick={() => onChange([...rows, { id: nextId.current++, name: "", value: { mode: "plain", value: "" } }])}>
          <PlusIcon />
        </Button>
      </Tooltip>
    </SettingsRow>
  );
}

export function McpBearerField({ value, busy, canKeep, onChange }: {
  value?: CreateCredential; busy: boolean; canKeep?: boolean; onChange: (value: CreateCredential | undefined) => void;
}) {
  const { t } = useI18n();
  const label = t("mcp.credential.bearer");
  return (
    <SettingsRow label={label} details={
      value && <div className="asb-mcp-bearer-row"><CredentialFields value={value} label={label}
        busy={busy} canKeep={canKeep} onChange={onChange} /></div>
    }>
      <Switch label={label} checked={value !== undefined} disabled={busy}
        onChange={(checked) => onChange(checked ? canKeep ? { mode: "secretConfigured" } : { mode: "envRef", name: "" } : undefined)} />
    </SettingsRow>
  );
}
