import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const preferred = ["openai", "anthropic", "deepseek", "moonshotai", "moonshotai-cn", "zhipuai", "zai",
  "siliconflow", "siliconflow-cn", "openrouter", "google"];
const knownRoots = {
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com",
  google: "https://generativelanguage.googleapis.com/v1beta",
};
const protocols = new Map([
  ["@ai-sdk/openai", "responses"], ["@ai-sdk/anthropic", "anthropicMessages"],
  ["@ai-sdk/openai-compatible", "chatCompletions"], ["@openrouter/ai-sdk-provider", "chatCompletions"],
  ["@ai-sdk/google", "geminiGenerateContent"],
]);
const levels = new Set(["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"]);
const positive = (value) => Number.isSafeInteger(value) && value > 0 ? value : null;
const rateFields = {
  input: "input", output: "output", cache_read: "cacheRead", cache_write: "cacheWrite",
  reasoning: "reasoning", input_audio: "inputAudio", output_audio: "outputAudio",
};
const catalogUrl = new URL("../src/lib/provider-catalog.generated.json", import.meta.url);

function catalogConnection(endpoint, protocol) {
  if (typeof endpoint !== "string" || !protocol || endpoint.includes("${") || !URL.canParse(endpoint)) return null;
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || url.href !== url.origin + url.pathname || url.username || url.password) return null;
  const base = protocol === "anthropicMessages" ? endpoint.replace(/\/v1\/?$/, "") : endpoint;
  return { endpoint: base, protocol };
}

function catalogModel(model) {
  return {
    id: model.id, name: model.name,
    contextWindow: positive(model.limit?.context), maxOutputTokens: positive(model.limit?.output),
    reasoning: model.reasoning === true,
    reasoningLevels: [...new Set((model.reasoning_options ?? []).filter((option) => option.type === "effort")
      .flatMap((option) => option.values ?? []).filter((level) => levels.has(level)))],
    functionTools: model.tool_call === true, images: model.modalities?.input?.includes("image") === true,
  };
}

function catalogProvider(id, provider) {
  if (!provider || typeof provider !== "object") throw new Error(`Invalid provider ${id}`);
  const connection = catalogConnection(knownRoots[id] ?? provider.api, protocols.get(provider.npm));
  if (!connection) return null;
  if (!provider.models || typeof provider.models !== "object" || Array.isArray(provider.models)) {
    throw new Error(`Invalid model catalog for ${id}`);
  }
  const models = Object.values(provider.models)
    .filter((model) => model.modalities?.output?.includes("text") && model.status !== "deprecated")
    .map(catalogModel);
  if (!models.length) return null;
  if (!provider.name || models.some((model) => typeof model.id !== "string" || !model.id
    || typeof model.name !== "string" || !model.name)) throw new Error(`Invalid models in ${id}`);
  return { id, name: provider.name, ...connection, website: provider.doc ?? null, models };
}

function catalogRates(cost) {
  return Object.fromEntries(Object.entries(rateFields).flatMap(([source, field]) => {
    const value = cost?.[source];
    return Number.isFinite(value) && value >= 0 ? [[field, value]] : [];
  }));
}

function catalogPrice(cost) {
  const rates = catalogRates(cost);
  if (!Object.keys(rates).length) return null;
  const tiers = (Array.isArray(cost?.tiers) ? cost.tiers : []).flatMap((tier) => {
    const contextFrom = tier?.tier?.type === "context" ? positive(tier.tier.size) : null;
    const tierRates = catalogRates(tier);
    return contextFrom && Object.keys(tierRates).length ? [{ contextFrom, rates: tierRates }] : [];
  }).sort((left, right) => left.contextFrom - right.contextFrom);
  return tiers.length ? { rates, tiers } : { rates };
}

function connectionKey({ endpoint, protocol }) {
  return protocol + " " + new URL(endpoint).href.replace(/\/+$/, "");
}

function providerPricing(preset, provider) {
  if (!provider?.models) return [];
  const base = catalogConnection(knownRoots[preset.id] ?? provider.api, protocols.get(provider.npm));
  if (!base || connectionKey(base) !== connectionKey(preset)) return [];
  const sourceModels = new Map(Object.values(provider.models).map((model) => [model.id, model]));
  const routes = new Map();
  for (const { id } of preset.models) {
    const model = sourceModels.get(id);
    const price = catalogPrice(model?.cost);
    if (!price) continue;
    const sdk = model.provider?.npm;
    const protocol = sdk === "@ai-sdk/mistral" ? "chatCompletions" : sdk ? protocols.get(sdk) : base.protocol;
    const connection = catalogConnection(model.provider?.api ?? base.endpoint, protocol);
    if (!connection) continue;
    const key = connectionKey(connection);
    const route = routes.get(key) ?? { providerId: preset.id, ...connection, models: new Map() };
    route.models.set(id, price);
    routes.set(key, route);
  }
  return [...routes.values()].map((route) => ({ ...route, models: Object.fromEntries(route.models) }));
}

const [inputPath, source, mode] = process.argv.slice(2);
if (!inputPath || !source?.trim() || (mode !== undefined && mode !== "--prices-only")) {
  throw new Error("Usage: node scripts/update-provider-catalog.mjs <local-models.dev.json> <source> [--prices-only]");
}
const raw = await readFile(inputPath);
const data = JSON.parse(raw.toString("utf8"));
if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid models.dev snapshot");
const sourceSha256 = createHash("sha256").update(raw).digest("hex");
const metadata = { source: source.trim(), sourceSha256, generatedAt: new Date().toISOString().slice(0, 10) };
const snapshot = mode === "--prices-only" ? JSON.parse(await readFile(catalogUrl, "utf8")) : { ...metadata, providers: [] };
if (mode !== "--prices-only") {
  const ids = [...new Set([...preferred, ...Object.keys(data).sort()])];
  snapshot.providers = ids.map((id) => catalogProvider(id, data[id])).filter(Boolean);
  if (!preferred.every((id) => snapshot.providers.some((provider) => provider.id === id))) throw new Error("Missing preferred provider");
}
const routes = snapshot.providers.flatMap((preset) => providerPricing(preset, data[preset.id]));
snapshot.pricing = { ...metadata, routes };
await writeFile(catalogUrl, JSON.stringify(snapshot) + "\n");
const modelCount = snapshot.providers.reduce((count, provider) => count + provider.models.length, 0);
const quoteCount = routes.reduce((count, route) => count + Object.keys(route.models).length, 0);
console.log("Provider catalog: %d providers, %d models, %d price entries", snapshot.providers.length, modelCount, quoteCount);
