import type { UpstreamProtocol } from "../api/client";
import { officialModelPrice, type OfficialPriceOffer } from "./official-model-pricing";
import { catalogPriceOffers, type CatalogPriceOffer } from "./provider-catalog";

export type ModelPriceOffer =
  | { kind: "official"; price: OfficialPriceOffer }
  | ({ kind: "catalog" } & CatalogPriceOffer);

const requestPaths = {
  responses: "/responses",
  chatCompletions: "/chat/completions",
  anthropicMessages: "/v1/messages",
} as const;

function serviceRoot(endpoint: string, protocol: UpstreamProtocol, fullUrl: boolean): URL | undefined {
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password) return undefined;
    const gemini = protocol === "geminiGenerateContent";
    if (gemini && fullUrl && url.search === "?alt=sse") url.search = "";
    if (url.href !== url.origin + url.pathname) return undefined;
    const path = url.pathname.replace(/\/+$/, "");
    if (fullUrl) {
      const operation = gemini
        ? path.match(/\/models\/[^/]+:(?:generateContent|streamGenerateContent)$/)?.[0] : requestPaths[protocol];
      if (!operation || !path.endsWith(operation)) return undefined;
      url.pathname = path.slice(0, -operation.length);
    } else {
      url.pathname = gemini && !/\/v1(?:beta|alpha)?$/.test(path) ? path + "/v1beta" : path;
    }
    return url;
  } catch {
    return undefined;
  }
}

function isBailianBeijing(root: URL, protocol: UpstreamProtocol): boolean {
  if (root.port || (root.hostname !== "dashscope.aliyuncs.com"
    && !/^llm-[a-z0-9]+\.cn-beijing\.maas\.aliyuncs\.com$/.test(root.hostname))) return false;
  return protocol === "anthropicMessages" ? root.pathname === "/apps/anthropic"
    : (protocol === "responses" || protocol === "chatCompletions") && root.pathname === "/compatible-mode/v1";
}

function pricingProviders(root: URL, protocol: UpstreamProtocol): readonly string[] {
  if (isBailianBeijing(root, protocol)) return ["alibaba-cn"];
  if (root.port) return [];
  const standardChat = protocol === "chatCompletions" && root.pathname === "/api/paas/v4";
  const codingClient = (protocol === "responses" && root.pathname === "/api/v1")
    || (protocol === "anthropicMessages" && root.pathname === "/api/anthropic");
  // These two China endpoints serve both standard API and Coding Plan keys.
  if (root.hostname === "open.bigmodel.cn") {
    if (standardChat) return ["zhipuai"];
    if (codingClient) return ["zhipuai", "zhipuai-coding-plan"];
  }
  if (root.hostname === "api.z.ai") {
    if (standardChat) return ["zai"];
    if (codingClient) return ["zai-coding-plan"];
  }
  return [];
}

export function modelPricing(
  endpoint: string | null, protocol: UpstreamProtocol | null, fullUrl: boolean, model: string,
): ModelPriceOffer[] {
  if (!endpoint || !protocol || !model) return [];
  const root = serviceRoot(endpoint, protocol, fullUrl);
  if (!root) return [];
  const upstream = protocol === "geminiGenerateContent" ? model.replace(/^models\//, "") : model;
  const providers = pricingProviders(root, protocol);
  const [standardProvider] = providers;
  const official = officialModelPrice(standardProvider, upstream);
  const offers: ModelPriceOffer[] = official ? [{ kind: "official", price: official }] : [];
  for (const offer of catalogPriceOffers(root.href, protocol, upstream, providers)) {
    if (!official || offer.provider.id !== standardProvider) offers.push({ kind: "catalog", ...offer });
  }
  return offers;
}
