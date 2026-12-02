import { useI18n } from "../../i18n";
import { localizedMessageText } from "../../i18n/errors";
import { Button } from "../Button";
import { DiffView } from "../DiffView";
import { PreviewInspector } from "../PreviewInspector";
import { SettingsGroup } from "../SettingsLayout";
import type { ProviderRepairState } from "./use-provider-repair";

export function ProviderRepairPane({ repair, canRepair, disabled }: {
  repair: ProviderRepairState;
  canRepair: boolean;
  disabled: boolean;
}) {
  const { t } = useI18n();
  const pending = repair.pending;
  return <SettingsGroup title={t("doctor.repairTab")} description={t("doctor.repairNote")} busy={repair.busy}
    actions={!pending && <>
      {canRepair && <Button variant="primary" disabled={disabled}
        onClick={() => void repair.preview("repair")}>{t("doctor.repair")}</Button>}
      {repair.receipt?.canUndo && <Button variant="secondary" disabled={disabled}
        onClick={() => void repair.preview("undo")}>{t("doctor.undo")}</Button>}
    </>}>
    {repair.status && <p role="status">{repair.status}</p>}
    {repair.error && <p className="asb-warn-text" role="alert">{repair.error}</p>}
    {!pending && !disabled && !canRepair && !repair.receipt && !repair.error &&
      <p className="asb-empty">{t("doctor.repairUnavailable")}</p>}
    {repair.warnings.length > 0 && <ul className="asb-warnings">{repair.warnings.map((warning, index) =>
      <li key={index}>{localizedMessageText(warning, t)}</li>)}</ul>}
    {repair.receipt && <p className="asb-scope-note">{t("doctor.backup", { id: repair.receipt.outcome.backup.id })}{" "}{t("doctor.backupLocation")}</p>}
    {repair.receipt && !repair.receipt.canUndo && <p className="asb-scope-note">{t("doctor.catalogOnly")}</p>}
    {pending?.kind === "repair" && <PreviewInspector filePreview={pending.preview.file} userConfigModel={null} userConfigWarnings={[]} />}
    {pending?.kind === "undo" && <DiffView changes={pending.preview.changes} label={t("doctor.undo")} />}
  </SettingsGroup>;
}

export function ProviderRepairConfirmation({ repair, disabled }: {
  repair: ProviderRepairState; disabled: boolean;
}) {
  const { t } = useI18n();
  const pending = repair.pending;
  return pending && <>
    <Button variant="secondary" disabled={disabled} onClick={() => void repair.cancel()}>{t("doctor.cancelPreview")}</Button>
    <Button variant="primary" disabled={disabled} onClick={() => void repair.confirm()}>
      {t(pending.kind === "repair" ? "doctor.confirmRepair" : "doctor.confirmUndo")}</Button>
  </>;
}
