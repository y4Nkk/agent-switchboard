import { useEffect, useState } from "react";
import type { GatewayStatus, GatewayStatusKind } from "../api/client";
import { useI18n, type MessageKey } from "../i18n";
import { Button } from "./Button";
import { ConfirmGatewayRecoveryDiscard, CopyGatewayAddressButton } from "./GatewayPagePrimitives";
import { FactList } from "./FactList";

const STATUS_KEYS: Record<GatewayStatusKind, MessageKey> = {
  standby: "gateway.status.standby",
  running: "gateway.status.running",
  portConflict: "gateway.status.portConflict",
  bindRejected: "gateway.status.bindRejected",
  needsRepair: "gateway.status.needsRepair",
  recoveryBlocked: "gateway.status.recoveryBlocked",
};

export function GatewayHubStatus({ status, failed, refreshedAt }: {
  status: GatewayStatus;
  failed: boolean;
  refreshedAt: number | null;
}) {
  const { t } = useI18n();
  return (
    <div className={`asb-gateway-hub${failed ? " is-failure" : ""}`}>
      <div className="asb-gateway-hub-identity">
        <p className="asb-gateway-hub-state" role="status">
          <span className={`asb-gateway-lamp${failed ? " is-failure" : status.status === "running" ? " is-running" : ""}`} aria-hidden="true" />
          {t(STATUS_KEYS[status.status])}
        </p>
        <GatewayUpdatedAgo at={refreshedAt} />
      </div>
      {status.failure && (
        <div className="asb-gateway-hub-failure" role="alert">
          {status.status === "portConflict" && <p className="asb-gateway-hub-message">{t("gateway.portConflictHelp")}</p>}
          {status.status === "bindRejected" && <p className="asb-gateway-hub-message">{t("gateway.bindRejectedHelp")}</p>}
          <p className="asb-gateway-hub-detail">{t("gateway.failureDetail", { reason: status.failure.message })}</p>
        </div>
      )}
    </div>
  );
}

export function GatewayPortFacts({ status, retrying, onRetry, onChangePort }: {
  status: GatewayStatus;
  retrying: boolean;
  onRetry: () => void;
  onChangePort: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="asb-gateway-facts">
      <FactList inline rows={[
        { label: t("gateway.loopbackKicker"), value: <div className="asb-gateway-fact-value">
          {status.baseUrl ? <>
            <code>{status.baseUrl}</code>
            <CopyGatewayAddressButton value={status.baseUrl} />
          </> : <span className="asb-field-help">{t("gateway.addressNotListening")}</span>}
        </div> },
        { label: t("gateway.configuredPort"), value: <div className="asb-gateway-fact-value">
          <span className="asb-gateway-port-value asb-num">{status.configuredPort}</span>
          <Button variant="secondary" size="compact" disabled={retrying || status.status === "recoveryBlocked"}
            onClick={onChangePort}>{t("gateway.changePort")}</Button>
        </div> },
        { label: t("gateway.actualPort"), value: <div className="asb-gateway-fact-value is-listening">
          {status.listeningPort === null
            ? <span className="asb-field-help">{t("gateway.portNotListening")}</span>
            : <span className="asb-gateway-port-value asb-num">{status.listeningPort}</span>}
          {status.failure && (
            <Button variant="secondary" size="compact" disabled={retrying} onClick={onRetry}>{t("gateway.retryListen")}</Button>
          )}
        </div> },
      ]} />
    </div>
  );
}

export function GatewayGuidance({ status, onDiscardRecovery, busy }: {
  status: GatewayStatus;
  onDiscardRecovery: () => Promise<void>;
  busy: boolean;
}) {
  const { t } = useI18n();
  if (status.status !== "needsRepair" && !status.blockedRecovery) return null;
  return (
    <div className="asb-gateway-guidance">
      {status.status === "needsRepair" && (
        <div className="asb-gateway-guidance-item" role="alert">
          <p className="asb-gateway-guidance-title">{t("gateway.repairTitle")}</p>
          {status.listeningPort === null && <p className="asb-gateway-guidance-copy">{t("gateway.repairRetryCopy")}</p>}
          <p className="asb-gateway-guidance-copy">{t("gateway.repairReapplyCopy")}</p>
          {status.repairReason && (
            <p className="asb-gateway-guidance-copy">{t("gateway.failureDetail", { reason: status.repairReason })}</p>
          )}
        </div>
      )}
      {status.blockedRecovery && (
        <div className="asb-gateway-guidance-item" role="alert">
          <p className="asb-gateway-guidance-title">{t("gateway.recoveryBlockedTitle", {
            from: status.blockedRecovery.fromPort, to: status.blockedRecovery.toPort,
          })}</p>
          <p className="asb-gateway-guidance-copy">{t("gateway.recoveryBlockedCopy")}</p>
          <p className="asb-gateway-guidance-copy">{t("gateway.failureDetail", { reason: status.blockedRecovery.reason })}</p>
          <ConfirmGatewayRecoveryDiscard onConfirm={onDiscardRecovery} busy={busy} />
        </div>
      )}
    </div>
  );
}

/** Only the timestamp rerenders each second; the topology follows snapshots. */
function GatewayUpdatedAgo({ at }: { at: number | null }) {
  const { t } = useI18n();
  const [, setTick] = useState(0);
  useEffect(() => {
    if (at === null) return;
    const timer = window.setInterval(() => setTick((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [at]);
  if (at === null) return null;
  const seconds = Math.max(0, Math.round((Date.now() - at) / 1000));
  const text = seconds < 5
    ? t("gateway.updatedJustNow")
    : seconds < 60
      ? t("gateway.updatedSecondsAgo", { seconds })
      : t("gateway.updatedMinutesAgo", { minutes: Math.floor(seconds / 60) });
  return <p className="asb-gateway-hub-updated">{text}</p>;
}
