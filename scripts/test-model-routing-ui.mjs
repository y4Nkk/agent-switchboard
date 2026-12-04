import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";
import http from "node:http";
import react from "@vitejs/plugin-react";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(root, ".tmp", "model-routing-ui");
const dist = path.join(output, "dist");
await fs.mkdir(output, { recursive: true });
const { chromium } = await import(process.env.ASB_PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.ASB_PLAYWRIGHT_MODULE).href : "playwright-core");
await build({ root, configFile: false, mode: "test", plugins: [react()], logLevel: "error",
  resolve: { alias: { "@": path.join(root, "src") } },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: { lib: { entry: path.join(root, "scripts/model-routing-ui.fixture.tsx"), formats: ["es"], fileName: "fixture" },
    outDir: dist, emptyOutDir: false, minify: false } });
const css = (await fs.readdir(dist)).find((name) => name.endsWith(".css"));
assert.ok(css, "The isolated build must produce its stylesheet");
const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/${css}"></head><body><div id="root"></div><script type="module" src="/fixture.js"></script></body></html>`;
const mime = { ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".webp": "image/webp",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

const server = http.createServer(async (request, response) => {
  let name;
  try { name = decodeURIComponent(new URL(request.url, "http://localhost").pathname).slice(1); }
  catch { response.writeHead(400).end(); return; }
  if (name === "favicon.ico") { response.writeHead(204).end(); return; }
  if (!name || name === "index.html") { response.setHeader("Content-Type", "text/html; charset=utf-8"); response.end(html); return; }
  const target = path.resolve(dist, name);
  const relative = path.relative(dist, target);
  const contentType = mime[path.extname(target)];
  if (!relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative) || !contentType) {
    response.writeHead(404).end(); return;
  }
  try {
    const content = await fs.readFile(target);
    response.setHeader("Content-Type", contentType);
    response.end(content);
  } catch { response.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browserProfile = await fs.mkdtemp(path.join(os.tmpdir(), "asb-routing-ui-"));
const errors = [];
const blockedRequests = [];
let context;
let page;
let assertions = 0;
const check = (value, message) => { assert.ok(value, message); assertions++; };

async function openGateway() {
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  const runtime = page.getByRole("region", { name: "Gateway runtime and connections", exact: true });
  await runtime.getByRole("group", { name: "Connections between apps and model services", exact: true }).waitFor();
}

async function noWrites() {
  check((await page.evaluate(() => window.routeTest.unexpectedCalls)).length === 0, "The gateway view must issue only its status and visibility reads");
  check(await page.getByRole("textbox").count() === 0, "The gateway view must not expose provider editing fields");
}

async function gatewayFocus() {
  await openGateway();
  const latest = page.getByRole("list", { name: "Request records", exact: true });
  await latest.getByRole("button", { name: /Claude Code/ }).first().waitFor();
  const totals = page.getByRole("figure", { name: "Request results", exact: true });
  const allTotals = await totals.innerText();
  await page.getByRole("radiogroup", { name: "Choose an app to view" }).getByText("Codex", { exact: true }).click();
  const clientTitle = "Request records · Codex";
  const records = page.getByRole("list", { name: clientTitle, exact: true });
  await records.waitFor();
  check(await records.getByRole("listitem").count() === 20, "The first page contains twenty requests");
  check(await records.getByRole("button", { name: /Codex/ }).count() === 20, "Client focus scopes the request list");
  check((await totals.innerText()) === allTotals, "Statistics retain the gateway totals when a client is selected");
  const pagination = page.getByRole("navigation", { name: clientTitle, exact: true });
  await pagination.getByRole("button", { name: "Next page", exact: true }).click();
  await pagination.getByText("Page 2 of 2", { exact: true }).waitFor();
  check(await records.getByRole("listitem").count() === 3, "The remaining filtered records are reachable");
  await noWrites();
}

async function displayEvidence() {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await openGateway();
  await page.getByRole("list", { name: "Request records", exact: true }).waitFor();
  const artwork = page.locator("svg.asb-gateway-art");
  check(await artwork.isVisible() && await artwork.getAttribute("aria-hidden") === "true", "The inline artwork is visible and decorative");
  for (const { language, width } of [{ language: "en-US", width: 1440 }, { language: "zh-CN", width: 640 }]) {
    await page.setViewportSize({ width, height: 1050 });
    await page.evaluate((language) => window.routeTest.setLanguage(language), language);
    await page.waitForFunction((language) => document.documentElement.lang === language, language);
    await page.locator("main > .asb-workspace-header").getByRole("heading", {
      name: language === "zh-CN" ? "本机网关" : "Local gateway", exact: true,
    }).waitFor();
    const panels = page.locator("main > section");
    check(await panels.count() === 2, "The page must have two sibling panels");
    assert.deepEqual(await panels.locator(":scope > .asb-module-header h3").allTextContents(), language === "zh-CN"
      ? ["网关运行与连接", "请求监控"] : ["Gateway runtime and connections", "Request monitoring"]);
    assertions++;
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => { document.documentElement.dataset.theme = theme; }, theme);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${language}/${theme}/${width} must fit`);
      await page.screenshot({ path: path.join(output, `gateway-${language}-${theme}-${width}.png`), fullPage: true });
    }
  }
  await page.setViewportSize({ width: 360, height: 1050 });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Small windows must reflow");
  check(await artwork.isVisible(), "Artwork stays visible when the page reflows");
  await noWrites();
}

try {
  context = await chromium.launchPersistentContext(browserProfile, {
    headless: true, args: ["--no-proxy-server", "--disable-gpu", "--no-sandbox"], timeout: 30000,
    viewport: { width: 1440, height: 1050 }, executablePath: process.env.ASB_BROWSER_EXECUTABLE });
  await context.route("**/*", async (route) => {
    if (new URL(route.request().url()).origin === origin) await route.continue();
    else { blockedRequests.push(route.request().url()); await route.abort(); }
  });
  page = context.pages()[0] ?? await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await gatewayFocus();
  await displayEvidence();
  assert.deepEqual(errors, []); assertions++;
  assert.deepEqual(blockedRequests, []); assertions++;
  const result = { assertions, passed: true, errors, blockedRequests, evidence: output,
    coverage: ["gateway uses read-only IPC in the fixture", "two sibling panels in reading order",
      "request history pagination follows client focus", "decorative inline SVG",
      "English-wide and Chinese-narrow light/dark", "360px reflow"] };
  await fs.writeFile(path.join(output, "evidence.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally {
  await context?.close();
  await new Promise((resolve) => server.close(resolve));
  const resolvedProfile = path.resolve(browserProfile);
  if (path.dirname(resolvedProfile) === path.resolve(os.tmpdir()) && path.basename(resolvedProfile).startsWith("asb-routing-ui-")) {
    await fs.rm(resolvedProfile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
