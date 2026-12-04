import { useId } from "react";
import type { AppKind, SettingSpec, SettingValue } from "../api/client";
import { useI18n, type TFunction } from "../i18n";
import { catalogText } from "../i18n/errors";
import { integerSettingIssue, sameSettingValue } from "../lib/setting-values";
import { ApprovalPolicyRow } from "./ApprovalPolicyInput";
import { Button } from "./Button";
import { ClientSettingsCodeButton } from "./ClientSettingsCodeDialog";
import { RadioOption } from "./RadioOption";
import { SettingInput, type SettingEditorRowProps, type SettingInputProps } from "./SettingInput";
import { SettingListRow } from "./SettingList";
import { SettingTextRow } from "./SettingText";
import { SettingsGroup, SettingsRow } from "./SettingsLayout";
import { Slider } from "./Slider";
import { Tooltip } from "./Tooltip";
import { settingDetail, settingValueLabel } from "./setting-detail";

interface Props {
  specs: SettingSpec[];
  groups: string[];
  values: Record<string, SettingValue>;
  baselineValues?: Record<string, SettingValue>;
  actualValues?: Record<string, SettingValue>;
  supportedSettings?: readonly string[];
  savedValues?: Record<string, SettingValue>;
  keepFileValues?: readonly string[];
  busy: boolean;
  onChange: (key: string, value: SettingValue) => void;
  onKeepFileValue?: (key: string) => void;
  onViewGroupCode?: (group: string) => void;
  groupDescriptions?: Record<string, string>;
  clientApp?: AppKind;
}

const automatic: SettingValue = { mode: "automatic" };
function explicit(value: boolean | string): SettingValue { return { mode: "explicit", value }; }

function choiceIndex(spec: SettingSpec, value: SettingValue): number {
  return value.mode === "automatic" ? 0 : spec.options.findIndex((option) => option.value === value.value) + 1;
}

interface SettingControlProps extends SettingInputProps {
  clientApp?: AppKind;
}

function SettingControl({ spec, value, busy, descriptionId, onChange, clientApp }: SettingControlProps) {
  const { t } = useI18n();
  const name = useId();
  const label = catalogText(spec.label, t);
  if (spec.control === "slider") {
    const current = settingValueLabel(spec, value, t);
    return <div className="asb-slider-control">
      <span className="asb-choice-current">{current}</span>
      <Slider value={choiceIndex(spec, value)} min={0} max={spec.options.length} step={1}
        ariaLabel={label} ariaValueText={current} disabled={busy}
        onValueChange={(index) => onChange(index === 0 ? automatic : explicit(spec.options[index - 1].value))} />
    </div>;
  }
  if (spec.control !== "toggle" && spec.control !== "segment") {
    return <SettingInput spec={spec} value={value} busy={busy} descriptionId={descriptionId} onChange={onChange} />;
  }
  const options = spec.control === "toggle"
    ? [{ value: true, label: t("clientConfig.settings.on") }, { value: false, label: t("clientConfig.settings.off") }]
    : spec.options;
  return (
    <div className="asb-segments" role="radiogroup" aria-label={label}>
      <RadioOption name={name} checked={value.mode === "automatic"} disabled={busy}
        label={t(clientApp ? "clientConfig.settings.notSet" : "clientConfig.settings.automatic")} onChange={() => onChange(automatic)} />
      {options.map((option) => (
        <RadioOption key={String(option.value)} name={name}
          checked={value.mode === "explicit" && value.value === option.value}
          disabled={busy} label={catalogText(option.label, t)} onChange={() => onChange(explicit(option.value))} />
      ))}
    </div>
  );
}

function preferenceDetail(spec: SettingSpec, t: TFunction): string | undefined {
  if (spec.key === "autoMemoryDirectory") return t("clientConfig.settings.memoryDirectoryHelp");
  if (spec.control === "notifications") return t("clientConfig.settings.notificationsHelp");
  if (spec.control === "stringList") return settingDetail(spec.key, t) ?? t("clientConfig.settings.listHelp");
  return settingDetail(spec.key, t);
}

function providerParameterDetail(spec: SettingSpec, t: TFunction): string | undefined {
  const detail = settingDetail(spec.key, t);
  if (detail) return detail;
  if (spec.key === "alwaysThinkingEnabled") return t("clientConfig.settings.thinkingHelp");
  if (spec.key === "service_tier") return t("clientConfig.settings.serviceTierHelp");
  if (spec.key === "fastMode") return t("clientConfig.settings.fastModeHelp");
  return undefined;
}

function SettingValueRow({ clientApp, ...props }: SettingEditorRowProps & { clientApp?: AppKind }) {
  const descriptionId = useId();
  switch (props.spec.control) {
    case "stringList":
    case "notifications":
      return <SettingListRow {...props} />;
    case "multilineText":
    case "editableChoice":
      return <SettingTextRow {...props} />;
    case "approvalPolicy":
      return <ApprovalPolicyRow {...props} />;
  }
  const { spec, value, busy, onChange, children, ...row } = props;
  const describedBy = row.description ? descriptionId : undefined;
  return <SettingsRow {...row} descriptionId={describedBy}>
    <SettingControl spec={spec} value={value} busy={busy} descriptionId={describedBy} onChange={onChange} clientApp={clientApp} />
    {children}
  </SettingsRow>;
}

interface ClientPreferenceRowProps extends SettingControlProps {
  clientApp: AppKind;
  baselineValue?: SettingValue;
  actualValue?: SettingValue;
  versionUnavailable: boolean;
  keepFileValuePending?: boolean;
  onKeepFileValue?: () => void;
}

function ClientPreferenceRow({ spec, value, baselineValue, actualValue, busy, onChange, clientApp,
  versionUnavailable, keepFileValuePending, onKeepFileValue }: ClientPreferenceRowProps) {
  const { t } = useI18n();
  const label = catalogText(spec.label, t);
  const canUndo = baselineValue !== undefined && !sameSettingValue(baselineValue, value);
  return (
    <SettingValueRow label={label} description={preferenceDetail(spec, t)} spec={spec} value={value}
      busy={busy || versionUnavailable} onChange={onChange} clientApp={clientApp}
      details={versionUnavailable && spec.minimumVersion && <p className="asb-field-help">
        {t("clientConfig.settings.versionUnverified", { version: spec.minimumVersion })}
      </p>}>
      {versionUnavailable && actualValue?.mode === "explicit" && <Button variant="secondary" size="compact" disabled={busy}
        onClick={() => onChange(automatic)}>{t("clientConfig.settings.removeUserValue")}</Button>}
      {onKeepFileValue && <Tooltip asChild enabled={keepFileValuePending === true} label={t("clientConfig.settings.pendingKeepFile")}>
        <Button variant="secondary" size="compact" disabled={busy} onClick={onKeepFileValue}>
          {t(keepFileValuePending ? "clientConfig.settings.undoChange" : "clientConfig.settings.releaseToFile")}
        </Button>
      </Tooltip>}
      {canUndo && <SettingUndoButton busy={busy} onClick={() => onChange(baselineValue)} />}
    </SettingValueRow>
  );
}

export function SettingUndoButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  const { t } = useI18n();
  return <Button variant="secondary" size="compact" disabled={busy} onClick={onClick}>{t("clientConfig.settings.undoChange")}</Button>;
}

function ProviderParameterRow({ spec, value, baselineValue = automatic, busy, onChange }: SettingInputProps & {
  baselineValue?: SettingValue;
}) {
  const { t } = useI18n();
  const changed = !sameSettingValue(baselineValue, value);
  return (
    <SettingValueRow label={catalogText(spec.label, t)} spec={spec} value={value} busy={busy} onChange={onChange}
      description={providerParameterDetail(spec, t)}
      details={changed && !integerSettingIssue(spec, value) && <p className="asb-setting-pending" role="status">
        {t("clientConfig.settings.pendingParameterChange", {
          before: settingValueLabel(spec, baselineValue, t), after: settingValueLabel(spec, value, t),
        })}
      </p>}>
      {changed && <SettingUndoButton busy={busy} onClick={() => onChange(baselineValue)} />}
    </SettingValueRow>
  );
}

/** The setting catalog supplies the groups, values and editor controls for both ownership domains. */
export function SettingsFields({
  specs, groups, values, baselineValues, actualValues, supportedSettings,
  savedValues, keepFileValues, onKeepFileValue, onViewGroupCode, groupDescriptions, busy, onChange, clientApp,
}: Props) {
  const { t } = useI18n();
  return (
    <div className="asb-settings-groups">
      {groups.map((group) => {
        const groupSpecs = specs.filter((spec) => spec.group === group);
        if (groupSpecs.length === 0) return null;
        const title = catalogText(group, t);
        return (
          <SettingsGroup key={group} title={title}
            titleAction={onViewGroupCode && <ClientSettingsCodeButton groupTitle={title} onClick={() => onViewGroupCode(group)} />}
            description={groupDescriptions?.[group]
              ?? (group === "ownership.group.sandbox" ? t("clientConfig.settings.sandboxPlatform") : undefined)}>
            {groupSpecs.map((spec) => {
              const props = { spec, value: values[spec.key] ?? automatic, baselineValue: baselineValues?.[spec.key],
                busy, onChange: (next: SettingValue) => onChange(spec.key, next) };
              return clientApp ? <ClientPreferenceRow key={spec.key} {...props} clientApp={clientApp}
                actualValue={actualValues?.[spec.key]}
                versionUnavailable={!!spec.minimumVersion && !supportedSettings?.includes(spec.key)}
                keepFileValuePending={keepFileValues?.includes(spec.key)}
                onKeepFileValue={onKeepFileValue && savedValues?.[spec.key]?.mode === "explicit" ? () => onKeepFileValue(spec.key) : undefined} />
                : <ProviderParameterRow key={spec.key} {...props} />;
            })}
          </SettingsGroup>
        );
      })}
    </div>
  );
}
