import { mockIPC } from "@tauri-apps/api/mocks";
import { createRoot } from "react-dom/client";
import type { GatewayStatus } from "../src/api/client";
import { applyLanguagePreference } from "../src/i18n";
import { GatewayPage } from "../src/pages/GatewayPage";
import "../src/styles/tokens.css";
import "../src/styles/base.css";

const codex = { id: "11111111-1111-4111-8111-111111111111", name: "Codex A" };
const claude = { id: "33333333-3333-4333-8333-333333333333", name: "Claude A" };
const unexpectedCalls: { command: string; args: unknown }[] = [];

const routes: GatewayStatus["routes"] = [
  { app: "codex", profileId: codex.id, upstreamProtocol: "responses" },
  { app: "claude", profileId: claude.id, upstreamProtocol: "anthropicMessages" },
];
const observedAt = Date.now();
const completed: GatewayStatus["metrics"]["samples"] = Array.from({ length: 46 }, (_, index) => {
  const route = routes[index % routes.length];
  return {
    ...route, atMs: observedAt - (45 - index) * 900, routeRevision: "fixture",
    clientProtocol: route.upstreamProtocol, status: index % 11 === 0 ? 502 : 200,
    durationMs: 100 + index * 45, requestBytes: 64, responseBytes: 128,
  };
});
const gatewayStatus: GatewayStatus = {
  status: "running", baseUrl: "http://127.0.0.1:47821", configuredPort: 47821, listeningPort: 47821,
  failure: null, repairReason: null, blockedRecovery: null, routes,
  metrics: {
    startedAtMs: observedAt - 60_000, totalRequests: completed.length,
    failedRequests: completed.filter(({ status }) => status === 502).length, samples: completed,
  },
};

mockIPC((command, args) => {
  if (command === "workspace_visible") return true;
  if (command === "gateway_status") return gatewayStatus;
  unexpectedCalls.push({ command, args });
  throw new Error(`Unexpected gateway fixture command: ${command}`);
}, { shouldMockEvents: true });
applyLanguagePreference("en-US");
Object.assign(window, { routeTest: { unexpectedCalls, setLanguage: applyLanguagePreference } });

createRoot(document.getElementById("root")!).render(
  <main className="asb-page-stack" style={{ padding: 24 }}>
    <GatewayPage active busy={false} profiles={[codex, claude]} />
  </main>,
);
