import snapshot from "./provider-catalog.generated.json" with { type: "json" };
import type { AppKind, CodexReasoningLevel, UpstreamProtocol } from "../api/client";

export interface CatalogModel {
  id: string;
  name: string;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  reasoning: boolean;
  reasoningLevels: CodexReasoningLevel[];
  functionTools: boolean;
  images: boolean;
}

export interface ProviderPreset {
  id: string;
  name: string;
  endpoint: string;
  protocol: UpstreamProtocol;
  website: string | null;
  models: CatalogModel[];
}

export interface CatalogTokenRates {
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
  reasoning?: number;
  inputAudio?: number;
  outputAudio?: number;
}

interface CatalogModelPrice {
  rates: CatalogTokenRates;
  tiers?: readonly { contextFrom: number; rates: CatalogTokenRates }[];
}

interface CatalogPriceRoute {
  providerId: string;
  endpoint: string;
  protocol: UpstreamProtocol;
  models: Record<string, CatalogModelPrice>;
}

export interface CatalogPriceOffer {
  provider: ProviderPreset;
  price: CatalogModelPrice;
}

// The generator emits a different model-ID dictionary for each route.
export const providerCatalog = snapshot as unknown as {
  source: string;
  sourceSha256: string;
  generatedAt: string;
  providers: ProviderPreset[];
  pricing: { source: string; sourceSha256: string; generatedAt: string; routes: CatalogPriceRoute[] };
};
export const providerPresets = (app: AppKind) => providerCatalog.providers
  .filter((preset) => app === "claude" || preset.protocol !== "geminiGenerateContent");

/** Matching includes the entire API root: different plans under one host never share limits. */
function endpointKey(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.search || url.hash || url.username || url.password) return null;
    return `${url.protocol}//${url.host.toLowerCase()}${url.pathname.replace(/\/+$/, "")}`;
  } catch { return null; }
}

const presetsByEndpoint = new Map<string, ProviderPreset[]>();
for (const preset of providerCatalog.providers) {
  const key = endpointKey(preset.endpoint);
  if (!key) continue;
  const presets = presetsByEndpoint.get(key);
  if (presets) presets.push(preset);
  else presetsByEndpoint.set(key, [preset]);
}

export function providerPreset(endpoint: string | null | undefined, protocol?: UpstreamProtocol): ProviderPreset | undefined {
  const key = endpointKey(endpoint ?? "");
  return key ? presetsByEndpoint.get(key)?.find((preset) => !protocol || preset.protocol === protocol) : undefined;
}

export function catalogModel(endpoint: string, protocol: UpstreamProtocol, id: string): CatalogModel | undefined {
  const key = endpointKey(endpoint);
  const presets = key ? presetsByEndpoint.get(key) : undefined;
  let match: CatalogModel | undefined;
  for (const preset of presets ?? []) {
    if (preset.protocol !== protocol) continue;
    const model = preset.models.find((item) => item.id === id);
    if (!model) continue;
    // Some subscription plans publish the same API root with different limits.
    if (match && JSON.stringify(match) !== JSON.stringify(model)) return undefined;
    match = model;
  }
  return match;
}

const presetsById = new Map(providerCatalog.providers.map((preset) => [preset.id, preset]));
const priceRoutesByEndpoint = new Map<string, CatalogPriceRoute[]>();
for (const route of providerCatalog.pricing.routes) {
  const key = endpointKey(route.endpoint);
  if (!key) continue;
  const routes = priceRoutesByEndpoint.get(key);
  if (routes) routes.push(route);
  else priceRoutesByEndpoint.set(key, [route]);
}

function priceRoutes(endpoint: string, protocol: UpstreamProtocol): CatalogPriceRoute[] {
  return (priceRoutesByEndpoint.get(endpointKey(endpoint) ?? "") ?? []).filter((route) => route.protocol === protocol);
}

export function catalogPriceOffers(
  endpoint: string, protocol: UpstreamProtocol, model: string, alternateProviders: readonly string[],
): CatalogPriceOffer[] {
  const alternateRoutes = alternateProviders.flatMap((id) => {
    const preset = presetsById.get(id);
    return preset ? priceRoutes(preset.endpoint, preset.protocol).filter((route) => route.providerId === id) : [];
  });
  const offers = new Map<string, CatalogPriceOffer>();
  for (const route of [...priceRoutes(endpoint, protocol), ...alternateRoutes]) {
    const provider = presetsById.get(route.providerId);
    if (!provider || offers.has(provider.id) || !Object.hasOwn(route.models, model)) continue;
    offers.set(provider.id, { provider, price: route.models[model] });
  }
  return [...offers.values()];
}
