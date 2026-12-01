import { useMessageState } from "../i18n/use-message-state";
import { useEffect, useRef, useState } from "react";
import { probeEndpoint, type ProbeResult } from "../api/client";
import { useI18n } from "../i18n";
import { TRANSPORT_CLASS_KEYS } from "../i18n/errors";
import { Time } from "./Time";

interface FeedbackProps {
  result: ProbeResult | null;
  error: string | null;
}

/** Pending feedback belongs to the active test and address. */
export function useEndpointProbe(url: string | null, active: boolean) {
  const [result, setResult] = useState<ProbeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useMessageState();
  const requestVersion = useRef(0);

  useEffect(() => {
    if (!active) return;
    requestVersion.current += 1;
    setResult(null);
    setError(null);
    setBusy(false);
    return () => { requestVersion.current += 1; };
  }, [active, url]);

  const run = async () => {
    if (!active || !url || busy) return;
    const version = requestVersion.current;
    setBusy(true);
    setError(null);
    try {
      const nextResult = await probeEndpoint(url);
      if (requestVersion.current === version) setResult(nextResult);
    } catch (caught) {
      if (requestVersion.current === version) {
        setError(caught);
      }
    } finally {
      if (requestVersion.current === version) setBusy(false);
    }
  };

  return { result, busy, error, run };
}

/** One result presentation for editor and supplier-card probe controls. */
export function ProbeFeedback({ result, error }: FeedbackProps) {
  const { t } = useI18n();
  if (!result && !error) return null;

  return (
    <div className="asb-probe-feedback" aria-live="polite">
      {result && (
        <span
          className={`asb-kv-label ${
            result.grade === "ok"
              ? "asb-ok-text"
              : result.grade === "slow"
                ? "asb-warn-text"
                : "asb-fail-text"
          }`}
        >
          {result.grade === "unreachable"
            ? t("providers.probe.unreachable", { detail: result.errorClass ? t(TRANSPORT_CLASS_KEYS[result.errorClass]) : t("providers.probe.networkFailed") })
            : t("providers.probe.result", {
              grade: result.grade === "ok" ? t("providers.probe.ok") : t("providers.probe.slow"),
              status: result.status ?? "?",
              latency: result.latencyMs ?? "?",
            })}
          {" · "}
          <Time iso={result.at} />
        </span>
      )}
      {error ? (
        <p className="asb-warn-text" role="alert">{error}</p>
      ) : (
        result && (
          <p className="asb-scope-note">
            {t("providers.probe.note")}
          </p>
        )
      )}
    </div>
  );
}
