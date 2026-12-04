import { conversionTargetApp, type ConversionBatch } from "../../app/provider-conversion-batch";
import { useI18n } from "../../i18n";
import { errorDiagnosticText, errorText, localizedMessageText } from "../../i18n/errors";
import { clientName } from "../../lib/client-name";
import { AppDialog } from "../AppDialog";
import { Button } from "../Button";
import { SettingsGroup } from "../SettingsLayout";
import "../../styles/base/provider-conversion.css";

export function ProviderConversionBatchView({ batch, busy, onSkip, onRetry, onEnd }: {
  batch: ConversionBatch; busy: boolean; onSkip: () => void; onRetry: () => void; onEnd: () => void;
}) {
  const { t } = useI18n();
  const source = clientName(batch.sourceApp);
  const target = clientName(conversionTargetApp(batch.sourceApp));
  const complete = batch.phase === "complete";
  const waiting = batch.phase === "ready" || batch.phase === "preparing" || batch.phase === "refreshing";
  const locked = busy || waiting || batch.phase === "saving";
  const title = complete ? t("providers.conversion.complete") : t("providers.conversion.progress", {
    source, target, current: batch.index + 1, total: batch.sources.length,
  });
  const actions = <>
    {!complete && <Button variant="secondary" disabled={locked} onClick={onSkip}>{t("providers.conversion.skip")}</Button>}
    {batch.phase === "error" && <Button variant="primary" disabled={busy} onClick={onRetry}>{t("providers.conversion.retry")}</Button>}
    <Button variant={complete ? "primary" : "secondary"} disabled={locked} onClick={onEnd}>
      {t(complete ? "providers.conversion.done" : "providers.conversion.end")}
    </Button>
  </>;
  if (batch.phase === "editing" || batch.phase === "saving") return <SettingsGroup className="asb-conversion-progress"
    title={<span aria-live="polite">{title}</span>} actions={actions} />;
  const diagnostic = batch.phase === "error" ? errorDiagnosticText(batch.error, t) : null;
  return <AppDialog title={title} busy={busy || waiting} onClose={onEnd}>
    <SettingsGroup title={complete ? t("providers.conversion.summary") : batch.sources[batch.index].name}
      description={complete ? <span role="status">{t("providers.conversion.result", { saved: batch.saved, skipped: batch.skipped })}</span>
        : t("providers.conversion.endHelp")} actions={actions}>
      {waiting && <p role="status">{t("providers.conversion.preparing")}</p>}
      {batch.phase === "blocked" && <div>
        <p>{t("providers.conversion.unavailable")}</p><p>{localizedMessageText(batch.reason, t)}</p>
      </div>}
      {batch.phase === "error" && <div role="alert">
        <p>{errorText(batch.error, t)}</p>{diagnostic && <p className="asb-field-help">{diagnostic}</p>}
      </div>}
    </SettingsGroup>
  </AppDialog>;
}
