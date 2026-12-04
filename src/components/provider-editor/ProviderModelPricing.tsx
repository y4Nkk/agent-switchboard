import { openUrl } from "@tauri-apps/plugin-opener";
import { useState } from "react";
import { Dialog, DialogTrigger, Heading, Popover, Pressable } from "react-aria-components";
import type { CodexModelRoute, ProviderConnectionOptions, UpstreamProtocol } from "../../api/client";
import { useI18n } from "../../i18n";
import { errorText } from "../../i18n/errors";
import { BAILIAN_PRICES_CHECKED_ON, bailianBeijingModelPrice, type BailianBeijingModelPrice } from "../../lib/official-model-pricing";
import { useDialogFieldPopup } from "../AppDialog";
import { Button } from "../Button";
import { FactList } from "../FactList";
import { CloseIcon } from "../icons";
import { toast, toastMessage } from "../use-toast";

interface Props {
  endpoint: string | null;
  protocol: UpstreamProtocol | null;
  connection?: ProviderConnectionOptions | null;
  models: readonly string[];
  primary: string | null;
  modelRoutes?: readonly CodexModelRoute[];
  disabled: boolean;
}

function OfficialPriceDetails({ price }: { price: BailianBeijingModelPrice }) {
  const { language, t } = useI18n();
  const currency = new Intl.NumberFormat(language, {
    style: "currency", currency: "CNY", currencyDisplay: "narrowSymbol",
  });
  return <>
    <p className="asb-model-price-meta">{t("providerSetup.pricing.scope")}</p>
    <FactList rows={[
      { label: t("providerSetup.pricing.input"), value: currency.format(price.input), format: "number" },
      { label: t("providerSetup.pricing.output"), value: currency.format(price.output), format: "number" },
      { label: t("providerSetup.pricing.cacheHit"), value: currency.format(price.cacheHit), format: "number" },
      { label: t("providerSetup.pricing.cacheCreate"), value: currency.format(price.explicitCacheCreate), format: "number" },
      { label: t("providerSetup.pricing.explicitCacheHit"), value: currency.format(price.explicitCacheHit), format: "number" },
    ]} />
    <div className="asb-model-price-source">
      <a href={price.sourceUrl} onClick={(event) => {
        event.preventDefault();
        void openUrl(price.sourceUrl).catch((error: unknown) => toast({
          kind: "error", title: toastMessage("providerSetup.pricing.openFailed"), description: errorText(error, t),
        }));
      }}>{t("providerSetup.pricing.source")}</a>
      <span>{t("providerSetup.pricing.checked", { date: BAILIAN_PRICES_CHECKED_ON })}</span>
    </div>
  </>;
}

function PricingSelection({ endpoint, protocol, connection, models, primary, modelRoutes }: Omit<Props, "disabled">) {
  const { t } = useI18n();
  const [selection, setSelection] = useState("");
  const model = models.includes(selection) ? selection : models.find((id) => id === primary) ?? models[0];
  if (!model) return <p className="asb-model-price-meta">{t("providerSetup.pricing.noModel")}</p>;

  const mapped = modelRoutes?.find(({ clientModel }) => clientModel === model)?.upstreamModel ?? model;
  const override = connection?.localProxyRequestOverrides?.body?.model;
  const configuredUpstream = override === undefined ? mapped : override;
  const upstream = typeof configuredUpstream === "string" ? configuredUpstream : "";
  const price = upstream && !connection?.claudeNative
    ? bailianBeijingModelPrice(endpoint, protocol, connection?.isFullUrl === true, upstream) : undefined;
  return <>
    {models.length > 1 ? <label className="asb-model-price-model">
      <span>{t("providers.label.model")}</span>
      <select className="asb-input asb-code" value={model} onChange={(event) => setSelection(event.target.value)}>
        {models.map((id) => <option key={id} value={id}>{id}</option>)}
      </select>
    </label> : <code className="asb-code">{model}</code>}
    {upstream && upstream !== model && <div className="asb-model-price-meta">
      {t("providerSetup.upstreamModel")} <code className="asb-code">{upstream}</code>
    </div>}
    {price ? <OfficialPriceDetails price={price} />
      : <p className="asb-model-price-meta">{t("providerSetup.pricing.unavailable")}</p>}
  </>;
}

export function ProviderModelPricing({ disabled, ...pricing }: Props) {
  const { t } = useI18n();
  const popup = useDialogFieldPopup(disabled);
  return <DialogTrigger isOpen={popup.open} onOpenChange={popup.onOpenChange}>
    <Pressable isDisabled={popup.disabled}>
      <Button variant="secondary" disabled={popup.disabled}>{t("providerSetup.pricing.view")}</Button>
    </Pressable>
    <Popover placement="bottom end" offset={4} className="asb-action-menu asb-model-price-popover"
      UNSTABLE_portalContainer={popup.container}>
      <Dialog className="asb-model-price-dialog">
        {({ close }) => <>
          <header className="asb-model-price-heading">
            <Heading slot="title" className="asb-section-title">{t("providerSetup.pricing.title")}</Heading>
            <Button variant="icon" size="compact" aria-label={t("window.close")} onClick={close}><CloseIcon /></Button>
          </header>
          <PricingSelection {...pricing} />
        </>}
      </Dialog>
    </Popover>
  </DialogTrigger>;
}
