import { Server } from "lucide-react";
import { useMemo, useState } from "react";
import type { AppKind, GatewayRouteStatus, GatewaySample, GatewayStatus } from "../api/client";
import { useI18n } from "../i18n";
import { clientFullName } from "../lib/client-name";
import { NATIVE_PROTOCOL, isProtocolTranslation, protocolLabel } from "../lib/protocol";
import { Button } from "./Button";
import type { ClientFilterValue } from "./ClientFilter";
import { ClientLogo } from "./ClientLogo";
import { GatewayHubStatus } from "./GatewayHub";
import { GatewayTopologyWires } from "./GatewayTopologyWires";
import { GatewayArtwork } from "./model-routing/GatewayArtwork";

const APP_ORDER: AppKind[] = ["codex", "claude"];
const TRAFFIC_WINDOW_MS = 3_600_000;
const FLOW_WINDOW_MS = 10_000;

interface Props {
  status: GatewayStatus;
  failed: boolean;
  refreshedAt: number | null;
  snapshotCurrent: boolean;
  profileNames: Map<string, string>;
  focus: ClientFilterValue;
  onFocusChange: (value: ClientFilterValue) => void;
}

export function GatewayTopology({ status, failed, refreshedAt, snapshotCurrent, profileNames, focus, onFocusChange }: Props) {
  const { t } = useI18n();
  const [scene, setScene] = useState<HTMLDivElement | null>(null);
  const { routes: activeRoutes } = status;
  const routes = useMemo(() => APP_ORDER.flatMap((app) =>
    activeRoutes.filter((route) => route.app === app)), [activeRoutes]);
  const connectedApps = APP_ORDER.filter((app) => routes.some((route) => route.app === app));
  const canShowFlow = snapshotCurrent && status.status === "running" && status.listeningPort !== null;
  const traffic = useTrafficCounts(status.metrics.samples, routes, canShowFlow);
  const toggleFocus = (app: AppKind) => onFocusChange(focus === app ? "all" : app);
  return (
    <div ref={setScene} className={`asb-gateway-map-canvas${failed ? " is-failure" : ""}`}
      role="group" aria-label={t("gateway.mapAriaLabel")}>
      {routes.length > 0 && (
        <GatewayTopologyWires scene={scene} routes={routes} focus={focus} failed={failed}
          flowByApp={traffic.flowByApp} flowByRoute={traffic.flowByRoute} />
      )}
      <div className="asb-gateway-map-side">
        <h4 className="asb-group-title">{t("gateway.appsTitle")}</h4>
        <div className="asb-gateway-map-nodes">
          <GatewayClientNodes routes={routes} counts={traffic.byApp} focus={focus} onFocus={toggleFocus} />
        </div>
      </div>
      <div data-gateway-node="hub" className="asb-gateway-map-hub">
        <div className="asb-gateway-artwork"><GatewayArtwork active={canShowFlow} apps={connectedApps} /></div>
        <p className="asb-gateway-hub-label">{t("gateway.title")}</p>
        <GatewayHubStatus status={status} failed={failed} refreshedAt={refreshedAt} />
      </div>
      <div className="asb-gateway-map-side">
        <h4 className="asb-group-title">{t("gateway.servicesTitle")}</h4>
        {routes.length > 0 ? <div className="asb-gateway-map-nodes">
          <GatewayProviderNodes routes={routes} profileNames={profileNames} counts={traffic.byRoute}
            focus={focus} onFocus={toggleFocus} />
        </div> : (
          <div className="asb-gateway-empty" role="status">
            <strong>{t("gateway.emptyRoutesTitle")}</strong>
            <p>{t("gateway.emptyRoutesCopy")}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function routeKey(route: Pick<GatewayRouteStatus, "app" | "profileId">): string {
  return `${route.app}:${route.profileId}`;
}

function useTrafficCounts(samples: GatewaySample[], routes: GatewayRouteStatus[], canShowFlow: boolean) {
  return useMemo(() => {
    const now = Date.now();
    const sinceMs = now - TRAFFIC_WINDOW_MS;
    const currentRoutes = new Map(routes.map((route) => [routeKey(route), route.upstreamProtocol]));
    const byRoute = new Map<string, number>();
    const byApp = new Map<AppKind, number>();
    const flowByRoute = new Map<string, number>();
    const flowByApp = new Map<AppKind, number>();
    for (const sample of samples) {
      if (sample.atMs < sinceMs || sample.profileId === null) continue;
      const key = routeKey({ app: sample.app, profileId: sample.profileId });
      const protocol = currentRoutes.get(key);
      if (protocol === undefined) continue;
      byRoute.set(key, (byRoute.get(key) ?? 0) + 1);
      byApp.set(sample.app, (byApp.get(sample.app) ?? 0) + 1);
      if (canShowFlow && sample.upstreamProtocol === protocol
        && sample.atMs >= now - FLOW_WINDOW_MS && sample.atMs <= now) {
        flowByRoute.set(key, Math.max(sample.atMs, flowByRoute.get(key) ?? 0));
        flowByApp.set(sample.app, Math.max(sample.atMs, flowByApp.get(sample.app) ?? 0));
      }
    }
    return { byRoute, byApp, flowByRoute, flowByApp };
  }, [samples, routes, canShowFlow]);
}

interface FocusProps {
  focus: ClientFilterValue;
  onFocus: (app: AppKind) => void;
}

function GatewayClientNodes({ routes, counts, focus, onFocus }: FocusProps & {
  routes: GatewayRouteStatus[];
  counts: Map<AppKind, number>;
}) {
  const { t } = useI18n();
  return APP_ORDER.map((app) => {
    const routeCount = routes.filter((route) => route.app === app).length;
    return (
      <Button key={app} variant="unstyled"
        className={`asb-gateway-node is-client${focus !== "all" && focus !== app ? " is-muted" : ""}`}
        aria-pressed={focus === app} data-client={app} data-gateway-node={`client:${app}`}
        aria-label={t("gateway.focusClient", { app: clientFullName(app) })} onClick={() => onFocus(app)}>
        <span className="asb-gateway-node-icon"><ClientLogo app={app} /></span>
        <strong>{clientFullName(app)}</strong>
        <span className="asb-gateway-route-protocol">{protocolLabel(t, NATIVE_PROTOCOL[app])}</span>
        <span className="asb-gateway-node-footer">
          <span className="asb-gateway-node-connection">
            {routeCount > 0 ? t("gateway.clientRoutes", { count: routeCount }) : t("gateway.clientDisconnected")}
          </span>
          <GatewayTraffic count={counts.get(app) ?? 0} />
        </span>
        {routeCount > 0 && <span className="asb-gateway-node-jack" data-gateway-port="output" aria-hidden="true" />}
      </Button>
    );
  });
}

function GatewayProviderNodes({ routes, profileNames, counts, focus, onFocus }: FocusProps & {
  routes: GatewayRouteStatus[];
  profileNames: Map<string, string>;
  counts: Map<string, number>;
}) {
  const { t } = useI18n();
  return routes.map((route) => {
    const translated = isProtocolTranslation(NATIVE_PROTOCOL[route.app], route.upstreamProtocol);
    const key = routeKey(route);
    const name = profileNames.get(route.profileId) ?? t("gateway.deletedProvider");
    return (
      <Button key={key} variant="unstyled"
        className={`asb-gateway-node is-provider${focus !== "all" && focus !== route.app ? " is-muted" : ""}`}
        aria-pressed={focus === route.app} data-gateway-node={key}
        aria-label={t("gateway.focusProvider", { name, app: clientFullName(route.app) })}
        onClick={() => onFocus(route.app)}>
        <span className="asb-gateway-node-icon" aria-hidden="true"><Server /></span>
        <strong>{name}</strong>
        <span className="asb-gateway-route-protocol">{protocolLabel(t, route.upstreamProtocol)}</span>
        <span className="asb-gateway-node-footer">
          <span className={`asb-gateway-mode${translated ? " is-translation" : ""}`}>
            <span className="asb-gateway-provider-app">{clientFullName(route.app)} · </span>
            {t(translated ? "gateway.modeTranslation" : "gateway.modeRelay")}
          </span>
          <GatewayTraffic count={counts.get(key) ?? 0} />
        </span>
        <span className={`asb-gateway-node-jack${translated ? " is-translation" : ""}`}
          data-gateway-port="input" aria-hidden="true" />
      </Button>
    );
  });
}

function GatewayTraffic({ count }: { count: number }) {
  const { t } = useI18n();
  if (count === 0) return null;
  return <span className="asb-gateway-traffic" aria-label={t("gateway.trafficBadge", { count })}>
    {t("gateway.trafficCount", { count })}
  </span>;
}
