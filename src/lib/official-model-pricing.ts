import type { CatalogTokenRates } from "./provider-catalog";

export interface OfficialTokenRates extends CatalogTokenRates {
  implicitCacheRead?: number;
  explicitCacheWrite?: number;
  explicitCacheRead?: number;
}

interface OfficialPrice {
  rates: OfficialTokenRates;
  sourceUrl: string;
}

export interface OfficialPriceOffer extends OfficialPrice {
  currency: "CNY" | "USD";
  scope: "providerSetup.pricing.bailianBeijing" | "providerSetup.pricing.zhipuStandard" | "providerSetup.pricing.zaiStandard";
  cacheStoragePromotion?: boolean;
}

export const OFFICIAL_PRICES_CHECKED_ON = "2026-12-04";

const bailianPrices = new Map<string, OfficialPrice>([
  ["qwen3.8-flash", {
    rates: { input: 0.8, output: 2.7, implicitCacheRead: 0.1, explicitCacheWrite: 1.25, explicitCacheRead: 0.1 },
    sourceUrl: "https://help.aliyun.com/zh/model-studio/qwen3-8-flash",
  }],
  ["qwen3.8-max", {
    rates: { input: 12, output: 36, implicitCacheRead: 1.5, explicitCacheWrite: 15, explicitCacheRead: 1 },
    sourceUrl: "https://help.aliyun.com/zh/model-studio/qwen3-8-max",
  }],
]);

type GlmRates = [input: number, output: number, cacheRead?: number];

const zhipuRates = new Map<string, GlmRates>([
  ["glm-5.4", [8, 28, 2]],
  ["glm-5.3", [8, 28, 2]],
  ["glm-5.3-flash", [0.8, 2.8, 0.23]],
  ["glm-5.3-flashx", [2, 7, 0.57]],
  ["glm-5.3-flashx-legal", [2, 7, 0.57]],
  ["glm-5.2", [8, 28, 2]],
  ["glm-4.7-flashx", [0.5, 3, 0.1]],
  ["glm-4.7-flash", [0, 0, 0]],
  ["glm-4.6v-flash", [0, 0, 0]],
]);

const zaiRates = new Map<string, GlmRates>([
  ["glm-5.4", [1.4, 4.4, 0.26]],
  ["glm-5.3", [1.4, 4.4, 0.26]],
  ["glm-5.3-flash", [0.15, 0.5, 0.03]],
  ["glm-5.3-flashx", [0.37, 1.25, 0.075]],
  ["glm-5.3-flashx-legal", [0.37, 1.25, 0.075]],
  ["glm-5.2", [1.4, 4.4, 0.26]],
  ["glm-5.1", [1.4, 4.4, 0.26]],
  ["glm-5", [1, 3.2, 0.2]],
  ["glm-4.7", [0.6, 2.2, 0.11]],
  ["glm-4.7-flashx", [0.07, 0.4, 0.01]],
  ["glm-4.7-flash", [0, 0, 0]],
  ["glm-4.6", [0.6, 2.2, 0.11]],
  ["glm-4.6v", [0.3, 0.9, 0.05]],
  ["glm-4.6v-flash", [0, 0, 0]],
  ["glm-4.5", [0.6, 2.2, 0.11]],
  ["glm-4.5-air", [0.2, 1.1, 0.03]],
  ["glm-4.5v", [0.6, 1.8, 0.11]],
  ["glm-4.5-flash", [0, 0, 0]],
  ["glm-4-32b-0414-128k", [0.1, 0.1]],
]);

export function officialModelPrice(providerId: string | undefined, model: string): OfficialPriceOffer | undefined {
  if (providerId === "alibaba-cn") {
    const price = bailianPrices.get(model);
    return price && { ...price, currency: "CNY", scope: "providerSetup.pricing.bailianBeijing" };
  }
  if (providerId !== "zhipuai" && providerId !== "zai") return undefined;
  const china = providerId === "zhipuai";
  const rates = (china ? zhipuRates : zaiRates).get(model);
  if (!rates) return undefined;
  const [input, output, cacheRead] = rates;
  return {
    rates: { input, output, cacheRead },
    currency: china ? "CNY" : "USD",
    scope: china ? "providerSetup.pricing.zhipuStandard" : "providerSetup.pricing.zaiStandard",
    cacheStoragePromotion: cacheRead !== undefined && (china || cacheRead > 0),
    sourceUrl: china ? "https://docs.bigmodel.cn/cn/guide/start/pricing" : "https://docs.z.ai/guides/overview/pricing",
  };
}
