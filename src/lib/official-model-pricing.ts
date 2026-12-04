import type { UpstreamProtocol } from "../api/client";

export interface BailianBeijingModelPrice {
  input: number;
  output: number;
  cacheHit: number;
  explicitCacheCreate: number;
  explicitCacheHit: number;
  sourceUrl: string;
}

export const BAILIAN_PRICES_CHECKED_ON = "2026-12-04";

const prices = new Map<string, BailianBeijingModelPrice>([
  ["qwen3.8-flash", {
    input: 0.8, output: 2.7, cacheHit: 0.1, explicitCacheCreate: 1.25, explicitCacheHit: 0.1,
    sourceUrl: "https://help.aliyun.com/zh/model-studio/qwen3-8-flash",
  }],
  ["qwen3.8-max", {
    input: 12, output: 36, cacheHit: 1.5, explicitCacheCreate: 15, explicitCacheHit: 1,
    sourceUrl: "https://help.aliyun.com/zh/model-studio/qwen3-8-max",
  }],
]);

const paths: Partial<Record<UpstreamProtocol, { base: string; request: string }>> = {
  responses: { base: "/compatible-mode/v1", request: "/compatible-mode/v1/responses" },
  chatCompletions: { base: "/compatible-mode/v1", request: "/compatible-mode/v1/chat/completions" },
  anthropicMessages: { base: "/apps/anthropic", request: "/apps/anthropic/v1/messages" },
};

/** A workspace host identifies Beijing pay-as-you-go pricing, including for
 * Claude and Codex using different API roots on that workspace. */
export function bailianBeijingModelPrice(
  endpoint: string | null, protocol: UpstreamProtocol | null, isFullUrl: boolean, model: string,
): BailianBeijingModelPrice | undefined {
  const price = prices.get(model);
  const expected = protocol ? paths[protocol] : undefined;
  if (!price || !expected || !endpoint) return undefined;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.port || url.username || url.password
      || url.href !== url.origin + url.pathname) return undefined;
    if (url.hostname !== "dashscope.aliyuncs.com"
      && !/^llm-[a-z0-9]+\.cn-beijing\.maas\.aliyuncs\.com$/.test(url.hostname)) return undefined;
    const path = isFullUrl ? url.pathname : url.pathname.replace(/\/+$/, "");
    return path === (isFullUrl ? expected.request : expected.base) ? price : undefined;
  } catch {
    return undefined;
  }
}
