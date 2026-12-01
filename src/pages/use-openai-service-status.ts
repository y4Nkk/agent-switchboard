import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readOpenAIServiceHistory, readOpenAIServiceIncidents, readOpenAIServiceSummary, type ServiceStatusRead } from "../api/client";
import { useMessageState } from "../i18n/use-message-state";
import { localDayStart, serviceHistoryPeriod } from "../lib/openai-service-status";

type Reader<T> = () => Promise<ServiceStatusRead<T>>;

function useStatusRead<T>(read: Reader<T>, active: boolean) {
  const [state, setState] = useState<{ reader: Reader<T>; snapshot: ServiceStatusRead<T> | null; loading: boolean } | null>(null);
  const [error, setError] = useMessageState();
  const pending = useRef<{ reader: Reader<T> } | null>(null);

  const refresh = useCallback(async () => {
    if (!active || pending.current?.reader === read) return;
    const request = { reader: read };
    pending.current = request;
    setState((previous) => ({ reader: read, snapshot: previous?.reader === read ? previous.snapshot : null, loading: true }));
    setError(null);
    try {
      const snapshot = await read();
      if (pending.current === request) setState({ reader: read, snapshot, loading: false });
    } catch (reason) {
      if (pending.current === request) {
        setError(reason);
        setState((previous) => previous?.reader === read ? { ...previous, loading: false } : previous);
      }
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }, [active, read, setError]);

  useEffect(() => { void refresh(); }, [refresh]);

  const current = state?.reader === read ? state : null;
  return { snapshot: current?.snapshot ?? null, error: current ? error : null, loading: current?.loading ?? false, refresh };
}

export function useOpenAIServiceStatus(active: boolean) {
  const [periodsBack, setPeriodsBack] = useState(0);
  const today = localDayStart(Date.now());
  const period = useMemo(() => serviceHistoryPeriod(today, periodsBack), [today, periodsBack]);
  const readHistory = useCallback(() => readOpenAIServiceHistory(
    new Date(period.start).toISOString(),
    new Date(period.end).toISOString(),
  ), [period]);
  const summary = useStatusRead(readOpenAIServiceSummary, active);
  const history = useStatusRead(readHistory, active);
  const incidents = useStatusRead(readOpenAIServiceIncidents, active);
  const since = summary.snapshot?.data.historyAvailableSince;
  const canGoEarlier = since != null && period.start > localDayStart(Date.parse(since));
  const refresh = () => {
    void summary.refresh();
    if (today === localDayStart(Date.now())) void history.refresh();
    void incidents.refresh();
  };

  return { summary, history, incidents, period, refresh, loading: summary.loading || history.loading || incidents.loading,
    canGoEarlier, canGoLater: periodsBack > 0,
    onEarlier: () => { if (canGoEarlier) setPeriodsBack(periodsBack + 1); },
    onLater: () => { if (periodsBack > 0) setPeriodsBack(periodsBack - 1); } };
}
