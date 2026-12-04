import { useId, useState } from "react";
import type { AppKind } from "../../api/client";
import { conversionTargetApp, type ConversionSource } from "../../app/provider-conversion-batch";
import { useI18n } from "../../i18n";
import { clientName } from "../../lib/client-name";
import { AppDialog } from "../AppDialog";
import { Button } from "../Button";
import { Checkbox } from "../Checkbox";
import { ClientLabel } from "../ClientLogo";
import { ProviderEndpoint } from "../ProviderRowControls";
import { SettingsGroup, SettingsRow } from "../SettingsLayout";
import "../../styles/base/provider-conversion.css";

export function ProviderConversionPicker({ app, sources, busy, onStart, onClose }: {
  app: AppKind; sources: ConversionSource[]; busy: boolean;
  onStart: (ids: string[]) => void; onClose: () => void;
}) {
  const { t } = useI18n();
  const selectionId = useId();
  const [selected, setSelected] = useState<string[]>([]);
  const chosen = sources.filter(({ id }) => selected.includes(id));
  const source = clientName(app);
  const target = clientName(conversionTargetApp(app));
  return <AppDialog title={t("providers.conversion.pickTitle", { source, target })} busy={busy} onClose={onClose}
    footer={<>
      <Button variant="secondary" disabled={busy} onClick={onClose}>{t("confirm.cancel")}</Button>
      <Button variant="primary" disabled={busy || !chosen.length} onClick={() => onStart(chosen.map(({ id }) => id))}>
        {t("providers.conversion.start", { count: chosen.length })}
      </Button>
    </>}>
    <SettingsGroup title={<ClientLabel app={app} label={t("providers.conversion.sourceList", { source })} />}
      description={t("providers.conversion.pickHelp")}
      actions={sources.length > 0 && <Checkbox label={t("providers.conversion.selectAll")} checked={chosen.length === sources.length}
        indeterminate={chosen.length > 0 && chosen.length < sources.length} disabled={busy}
        onChange={(checked) => setSelected(checked ? sources.map(({ id }) => id) : [])} />}>
      {sources.length ? <ul className="asb-conversion-choices" aria-label={t("providers.conversion.sourceList", { source })}>
        {sources.map((item) => {
          const inputId = `${selectionId}-${item.id}`;
          return <li key={item.id} data-conversion-source-id={item.id}>
            <SettingsRow label={<label htmlFor={inputId}>{item.name}</label>} description={<span className="asb-conversion-source-detail">
              <span>{item.model ?? t("providers.label.defaultModel")}</span>
              {item.endpoint && <ProviderEndpoint url={item.endpoint} />}
            </span>}>
              <Checkbox inputId={inputId} label="" ariaLabel={item.name} checked={selected.includes(item.id)} disabled={busy}
                onChange={(checked) => setSelected((current) => checked ? [...current, item.id] : current.filter((id) => id !== item.id))} />
            </SettingsRow>
          </li>;
        })}
      </ul> : <p role="status">{t("providers.conversion.empty", { source })}</p>}
    </SettingsGroup>
  </AppDialog>;
}
