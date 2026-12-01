import { useState } from "react";
import { useI18n } from "../../i18n";
import { Button } from "../Button";
import { SettingsGroup } from "../SettingsLayout";
import { ProviderDiagnosticsDialog } from "./ProviderDiagnosticsDialog";

export function ProviderDiagnosticsEntry({ profileId, name, active, disabled }: {
  profileId: string; name: string; active: boolean; disabled: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return <>
    <SettingsGroup title={t("doctor.title")} description={t("doctor.savedOnly")}
      actions={<Button variant="secondary" disabled={disabled} onClick={() => setOpen(true)}>{t("doctor.open")}</Button>} />
    {open && active && <ProviderDiagnosticsDialog profileId={profileId} name={name} onClose={() => setOpen(false)} />}
  </>;
}
