import { useId, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { AppKind, RouteState } from "../api/client";
import type { TFunction } from "../i18n";
import { useI18n } from "../i18n";
import { clientName } from "../lib/client-name";
import { currentProviderName, currentProviderProfile, type ActiveProfileRef } from "../lib/current-provider-name";
import { Button } from "./Button";
import { FactList } from "./FactList";
import { ProviderEndpoint } from "./ProviderRowControls";
import { RouteCardEngraving } from "./RouteCardEngraving";
import { Tooltip } from "./Tooltip";
import type { RouteCardContent, RouteNotice } from "./useRouteCardNotices";
import "../styles/base/route-cards.css";

interface RouteCardProps {
  app: AppKind;
  card: RouteCardContent;
  profiles: readonly ActiveProfileRef[];
  markRead: (notices: readonly RouteNotice[]) => void;
}

function accessLabel(route: RouteState | null, t: TFunction): string {
  if (!route) return t("providers.label.notRead");
  return route.routeMode === "official" ? t("providers.label.officialLogin") : t("providers.route.access.custom");
}

/** Swapping client tabs or views remounts these cards, which would restart
 * the stylesheet's color flow at its canned phase and visibly jump the
 * gradient. Re-anchoring the animation delay to the page clock puts each
 * mount back where the flow would have been; duration and the per-app phase
 * offset stay owned by route-cards.css and are read from computed style. */
function useContinuousFlowPhase() {
  const cardRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const styles = getComputedStyle(card);
    // Reduced motion disables the animation, which reads as a 0s duration.
    const durationMs = parseFloat(styles.animationDuration) * 1000;
    if (durationMs <= 0) return;
    const baseDelayMs = parseFloat(styles.animationDelay) * 1000;
    card.style.animationDelay = `${baseDelayMs - (performance.now() % durationMs)}ms`;
  }, []);
  return cardRef;
}

/** Summarizes observed configuration facts without treating valid syntax as health. */
function RouteCard({ app, card, profiles, markRead }: RouteCardProps) {
  const { t } = useI18n();
  const cardRef = useContinuousFlowPhase();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { status, route, information, warnings } = card;
  const activeProfile = currentProviderProfile(status, profiles);
  const modelValue = route ? route.model ?? t("providers.label.clientDefault") : t("providers.label.notRead");
  const serviceValue = serviceAddress(route, t);

  function dismiss(notices: readonly RouteNotice[]) {
    headingRef.current?.focus({ preventScroll: true });
    markRead(notices);
  }

  return (
    <section ref={cardRef} className={`asb-route-card${route ? " is-on" : ""}`} data-app={app} aria-label={t("providers.route.cardAria", { client: clientName(app) })}>
      <RouteCardEngraving app={app} />
      <div className="asb-route-card-body">
        <div>
          <span className="asb-route-client">{clientName(app)}</span>
          <h3 ref={headingRef} tabIndex={-1} className="asb-route-provider">
            {route ? currentProviderName(status, profiles) : t("providers.label.notRead")}
          </h3>
        </div>
        <div className="asb-route-values">
          <FactList inline rows={[
            { label: t("providers.label.model"), value: <Tooltip asChild label={modelValue}>
              <span className="asb-route-value">{modelValue}</span>
            </Tooltip> },
            { label: t("providers.label.serviceAddress"), value: <Tooltip asChild label={serviceValue}>
              <span className="asb-route-value">{serviceValue}</span>
            </Tooltip> },
            { label: t("providers.label.accessMode"), value: <span className="asb-route-value">{accessLabel(route, t)}</span> },
            { label: t("providers.label.website"), value: <span className="asb-route-value">
              {websiteValue(route, activeProfile?.websiteUrl ?? null, t)}
            </span> },
          ]} />
        </div>
        {information && (
          <RouteNoticeBar onRead={() => dismiss([information])}>
            <p className="asb-route-info" role="status">{information.text}</p>
          </RouteNoticeBar>
        )}
        {warnings.length > 0 && (
          <RouteNoticeBar onRead={() => dismiss(warnings)}>
            <ul className="asb-route-notes" role="list">
              {warnings.map((warning, index) => <li key={`${warning.id}-${index}`}>{warning.text}</li>)}
            </ul>
          </RouteNoticeBar>
        )}
      </div>
    </section>
  );
}

function RouteNoticeBar({ children, onRead }: { children: ReactNode; onRead: () => void }) {
  const { t } = useI18n();
  const descriptionId = useId();
  return (
    <div className="asb-route-notice">
      <div id={descriptionId}>{children}</div>
      <Button variant="ghost" size="compact" aria-describedby={descriptionId} onClick={onRead}>
        {t("providers.route.markRead")}
      </Button>
    </div>
  );
}

function serviceAddress(route: RouteState | null, t: TFunction): string {
  if (!route) return t("providers.label.notRead");
  if (!route.baseUrl) return route.routeMode === "official" ? t("providers.route.officialService") : t("providers.label.notSet");
  try { return new URL(route.baseUrl).host; } catch { return t("providers.route.unresolvable"); }
}

/** The active profile's homepage as a system-browser link; the route card
 * only states facts read from the real configuration. */
function websiteValue(route: RouteState | null, profileUrl: string | null, t: TFunction): ReactNode {
  if (!route) return t("providers.label.notRead");
  if (!profileUrl) return t("providers.label.notSet");
  return <ProviderEndpoint url={profileUrl} link />;
}

interface DualRelayProps {
  cards: Record<AppKind, RouteCardContent>;
  profiles: readonly ActiveProfileRef[];
  markRead: RouteCardProps["markRead"];
}

/** Both cards describe observed client files, independently of list selection. */
export function DualRelay({ cards, profiles, markRead }: DualRelayProps) {
  return (
    <>
      <RouteCard app="codex" card={cards.codex} profiles={profiles} markRead={markRead} />
      <RouteCard app="claude" card={cards.claude} profiles={profiles} markRead={markRead} />
    </>
  );
}
