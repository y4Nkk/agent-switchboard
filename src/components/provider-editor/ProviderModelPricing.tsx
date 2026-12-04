import { openUrl } from "@tauri-apps/plugin-opener";
import { useState } from "react";
import { Dialog, DialogTrigger, Heading, Popover, Pressable } from "react-aria-components";
import type { CodexModelRoute, ProviderConnectionOptions, UpstreamProtocol } from "../../api/client";
import { useI18n, type ResolvedLanguage } from "../../i18n";
import { errorText } from "../../i18n/errors";
import { modelPricing, type ModelPriceOffer } from "../../lib/model-pricing";
import { OFFICIAL_PRICES_CHECKED_ON, type OfficialPriceOffer, type OfficialTokenRates } from "../../lib/official-model-pricing";
import { providerCatalog, type CatalogPriceOffer } from "../../lib/provider-catalog";
import { DialogFieldPopupContext, useDialogFieldPopup, useDialogFieldScope } from "../AppDialog";
import { Button } from "../Button";
import { FactList } from "../FactList";
import { CloseIcon } from "../icons";
import { Select } from "../Select";
import { TooltipPortalContext } from "../Tooltip";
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

function priceFormatter(language: ResolvedLanguage, currency: "CNY" | "USD") {
  return new Intl.NumberFormat(language, {
    style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 12,
  });
}

function PriceSource({ url, label, dateLabel }: { url: string; label: string; dateLabel: string }) {
  const { t } = useI18n();
  return <div className="asb-model-price-source">
    <a href={url} onClick={(event) => {
      event.preventDefault();
      void openUrl(url).catch((error: unknown) => toast({
        kind: "error", title: toastMessage("providerSetup.pricing.openFailed"), description: errorText(error, t),
      }));
    }}>{label}</a>
    <span>{dateLabel}</span>
  </div>;
}

function OfficialPriceDetails({ price }: { price: OfficialPriceOffer }) {
  const { language, t } = useI18n();
  return <>
    <h4>{t(price.scope)}</h4>
    <p className="asb-model-price-meta">{t("providerSetup.pricing.officialScope", { currency: price.currency })}</p>
    <PriceRates rates={price.rates} currency={priceFormatter(language, price.currency)} />
    {price.cacheStoragePromotion && <p className="asb-model-price-meta">{t("providerSetup.pricing.cacheStoragePromotion")}</p>}
    <PriceSource url={price.sourceUrl} label={t("providerSetup.pricing.officialSource")}
      dateLabel={t("providerSetup.pricing.checked", { date: OFFICIAL_PRICES_CHECKED_ON })} />
  </>;
}

const rateLabels = [
  ["input", "providerSetup.pricing.input"], ["output", "providerSetup.pricing.output"],
  ["cacheRead", "providerSetup.pricing.cacheRead"], ["cacheWrite", "providerSetup.pricing.cacheWrite"],
  ["implicitCacheRead", "providerSetup.pricing.implicitCacheHit"], ["explicitCacheWrite", "providerSetup.pricing.cacheCreate"],
  ["explicitCacheRead", "providerSetup.pricing.explicitCacheHit"],
  ["reasoning", "providerSetup.pricing.reasoning"], ["inputAudio", "providerSetup.pricing.inputAudio"],
  ["outputAudio", "providerSetup.pricing.outputAudio"],
] as const;

function PriceRates({ rates, currency }: { rates: OfficialTokenRates; currency: Intl.NumberFormat }) {
  const { t } = useI18n();
  return <FactList rows={rateLabels.flatMap(([field, label]) => {
    const amount = rates[field];
    return amount === undefined ? [] : [{ label: t(label), value: currency.format(amount), format: "number" as const }];
  })} />;
}

function CatalogPriceDetails({ provider, price }: CatalogPriceOffer) {
  const { language, t } = useI18n();
  const currency = priceFormatter(language, "USD");
  const tokens = new Intl.NumberFormat(language);
  const { source, generatedAt } = providerCatalog.pricing;
  return <>
    <h4>{provider.name}</h4>
    <p className="asb-model-price-meta">{t("providerSetup.pricing.referenceScope", { source })}</p>
    {!!price.tiers?.length && <p className="asb-model-price-meta">{t("providerSetup.pricing.baseRate")}</p>}
    <PriceRates rates={price.rates} currency={currency} />
    {price.tiers?.map(({ contextFrom, rates }) => <div className="asb-model-price-tier" key={contextFrom}>
      <p className="asb-model-price-meta">{t("providerSetup.pricing.contextTier", { tokens: tokens.format(contextFrom) })}</p>
      <PriceRates rates={rates} currency={currency} />
    </div>)}
    {/(?:coding|token)-plan(?:-|$)/.test(provider.id) && price.rates.input === 0 && price.rates.output === 0
      && <p className="asb-model-price-meta">{t("providerSetup.pricing.planRate")}</p>}
    <PriceSource url={"https://models.dev/providers/" + encodeURIComponent(provider.id) + "/"}
      label={t("providerSetup.pricing.referenceSource", { source })}
      dateLabel={t("providerSetup.pricing.snapshotDate", { date: generatedAt })} />
  </>;
}

function PriceDetails({ offers }: { offers: readonly ModelPriceOffer[] }) {
  const { t } = useI18n();
  if (!offers.length) return <p className="asb-model-price-meta">{t("providerSetup.pricing.unavailable")}</p>;
  return <>
    {offers.length > 1 && <p className="asb-model-price-meta">{t("providerSetup.pricing.sharedEndpoint")}</p>}
    {offers.map((offer) => <section className="asb-model-price-offer" key={offer.kind === "official" ? offer.price.scope : offer.provider.id}>
      {offer.kind === "official" ? <OfficialPriceDetails price={offer.price} /> : <CatalogPriceDetails {...offer} />}
    </section>)}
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
  const offers = connection?.claudeNative
    ? [] : modelPricing(endpoint, protocol, connection?.isFullUrl === true, upstream);
  return <>
    {models.length > 1 ? <div className="asb-model-price-model">
      <span>{t("providers.label.model")}</span>
      <Select value={model} options={models.map((id) => ({ value: id, label: id }))}
        ariaLabel={t("providers.label.model")} onChange={setSelection} />
    </div> : <code className="asb-code">{model}</code>}
    {upstream && upstream !== model && <div className="asb-model-price-meta">
      {t("providerSetup.upstreamModel")} <code className="asb-code">{upstream}</code>
    </div>}
    <PriceDetails offers={offers} />
  </>;
}

export function ProviderModelPricing({ disabled, ...pricing }: Props) {
  const { t } = useI18n();
  const popup = useDialogFieldPopup(disabled);
  const { scope, dismissalLocked } = useDialogFieldScope(popup.disabled);
  return <DialogTrigger isOpen={popup.open} onOpenChange={popup.onOpenChange}>
    <Pressable isDisabled={popup.disabled}>
      <Button variant="secondary" disabled={popup.disabled}>{t("providerSetup.pricing.view")}</Button>
    </Pressable>
    <Popover placement="bottom end" offset={4} className="asb-action-menu asb-model-price-popover"
      isKeyboardDismissDisabled={dismissalLocked} shouldCloseOnInteractOutside={() => !dismissalLocked}
      UNSTABLE_portalContainer={popup.container}>
      <Dialog className="asb-model-price-dialog" ref={scope.surface}>
        {({ close }) => <DialogFieldPopupContext.Provider value={scope}>
          <TooltipPortalContext.Provider value={scope.surface}>
            <header className="asb-model-price-heading">
              <Heading slot="title" className="asb-section-title">{t("providerSetup.pricing.title")}</Heading>
              <Button variant="icon" size="compact" disabled={dismissalLocked}
                aria-label={t("window.close")} onClick={close}><CloseIcon /></Button>
            </header>
            <div className="asb-model-price-content"><PricingSelection {...pricing} /></div>
          </TooltipPortalContext.Provider>
        </DialogFieldPopupContext.Provider>}
      </Dialog>
    </Popover>
  </DialogTrigger>;
}
