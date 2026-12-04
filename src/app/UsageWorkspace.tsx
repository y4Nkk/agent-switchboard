import { useEffect, useId, useState, type ReactNode } from "react";
import { PageErrorBoundary } from "../components/PageErrorBoundary";
import { CUSTOM_PROBE_QUESTION_ID, type CodexProbeGradingVersion, type CodexProbeQuestionSnapshot,
  type ModelUsageRange } from "../api/client";
import { CodexOfficialResetPanel } from "../components/CodexOfficialResetPanel";
import { CodexProbeHistory } from "../components/CodexProbeHistory";
import { CodexProbePanel } from "../components/CodexProbePanel";
import type { CodexProbeFormState } from "../components/CodexProbeSetup";
import { CodexResetPanel } from "../components/CodexResetPanel";
import { useCodexOfficialReset, useCodexResetSignal } from "../components/quota-reads";
import type { useCodexProbe } from "./useCodexProbe";
import { useI18n } from "../i18n";
import { useWorkspaceVisibility } from "../hooks/use-workspace-visibility";
import { UsagePage } from "../pages/UsagePage";
import { RequestUsagePanel } from "../components/request-usage/RequestUsagePanel";
import { ResourceUsagePage } from "../pages/ResourceUsagePage";
import { useResourceUsage } from "../pages/use-resource-usage";
import { useModelUsageReport } from "../pages/use-model-usage-report";
import { useRequestUsage } from "../pages/use-request-usage";
import { OpenAIServiceStatusPage } from "../pages/OpenAIServiceStatusPage";
import { useOpenAIServiceStatus } from "../pages/use-openai-service-status";
import { UsageWorkspaceHeader } from "./UsageWorkspaceHeader";
import { useOnReturnToRoot } from "./PageRoot";
import { usePanelSlideTransition } from "./usePanelSlideTransition";
import { useUsageOpenTiming } from "./usage-open-timing";
import { USAGE_SECTIONS, type UsageSection } from "./navigation";

const USAGE_ORDER = USAGE_SECTIONS.map(({ value }) => value);

function UsagePanels({ id, section, active, transition, children }: {
  id: string; section: UsageSection; active: boolean;
  transition: ReturnType<typeof usePanelSlideTransition<UsageSection, MonitoringStats>>;
  children: Record<UsageSection, ReactNode>;
}) {
  return <div className="asb-slide-stage" ref={transition.stageRef}>
    {USAGE_ORDER.map((value) => <div key={value} id={`${id}-${value}-panel`} role="tabpanel"
      aria-labelledby={`${id}-${value}-tab`} {...transition.panelProps(value)}>
      <PageErrorBoundary active={active && section === value}>{children[value]}</PageErrorBoundary>
    </div>)}
  </div>;
}

function useMonitoringStats(visible: boolean, section: UsageSection, range: ModelUsageRange) {
  const consumptionActive = visible && section === "consumption";
  const resourcesActive = visible && section === "resources";
  const quotaActive = visible && section === "quota";
  const usage = useModelUsageReport(consumptionActive, range);
  const performance = useRequestUsage(visible && section === "requestPerformance");
  const resources = useResourceUsage(resourcesActive);
  const officialReset = useCodexOfficialReset(quotaActive);
  const resetSignal = useCodexResetSignal(quotaActive);
  const serviceStatus = useOpenAIServiceStatus(visible && section === "serviceStatus");
  return { usage, performance, resources, officialReset, resetSignal, serviceStatus, consumptionActive, resourcesActive, quotaActive };
}

type MonitoringStats = ReturnType<typeof useMonitoringStats>;

function useProbeForm(probe: ReturnType<typeof useCodexProbe>, closeHistory: () => void) {
  const [questionId, setQuestionId] = useState<string | null>(null);
  const [runCount, setRunCount] = useState(3);
  const [customQuestion, setCustomQuestion] = useState("");
  const [customAnswer, setCustomAnswer] = useState("");
  const [customGradingVersion, setCustomGradingVersion] = useState<CodexProbeGradingVersion>("1");
  useEffect(() => {
    if (questionId === null && probe.questions && probe.questions.length > 0) {
      setQuestionId(probe.questions[0].id);
    }
  }, [questionId, probe.questions]);
  const form: CodexProbeFormState = { questionId, customQuestion, customAnswer, customGradingVersion,
    onCustomQuestionChange: setCustomQuestion, onCustomAnswerChange: setCustomAnswer,
    onCustomGradingChange: setCustomGradingVersion };
  const reuseQuestion = (question: CodexProbeQuestionSnapshot,
    plannedRuns: number, gradingVersion: CodexProbeGradingVersion) => {
    setQuestionId(CUSTOM_PROBE_QUESTION_ID);
    setCustomQuestion(question.text);
    setCustomAnswer(question.expectedAnswer);
    setCustomGradingVersion(gradingVersion);
    setRunCount(plannedRuns);
    closeHistory();
  };
  return { form, runCount, setRunCount, setQuestionId, reuseQuestion };
}

export function UsageWorkspace({ active, section, onSectionChange, probe }: {
  active: boolean;
  section: UsageSection;
  onSectionChange: (section: UsageSection) => void;
  probe: ReturnType<typeof useCodexProbe>;
}) {
  const { t } = useI18n();
  const id = useId();
  const visibility = useWorkspaceVisibility(active);
  const { visible } = visibility;
  const [radarOpened, setRadarOpened] = useState(section === "radar");
  const [historyOpened, setHistoryOpened] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const showHistory = section === "radar" && historyOpen;
  useOnReturnToRoot(active && showHistory, () => setHistoryOpen(false));
  const [range, setRange] = useState<ModelUsageRange>("last7Days");
  useEffect(() => { if (section === "radar") setRadarOpened(true); }, [section]);
  const stats = useMonitoringStats(visible, section, range);
  const { usage, performance, resources, officialReset, resetSignal, serviceStatus, consumptionActive, resourcesActive } = stats;
  const transition = usePanelSlideTransition({ value: section, order: USAGE_ORDER, active: visible && !showHistory,
    onChange: onSectionChange, capture: () => stats });
  const display = (panel: UsageSection) => transition.isLeaving(panel) ? transition.snapshotFor(panel) ?? stats : stats;
  const radarActive = visible && section === "radar";
  const { form, runCount, setRunCount, setQuestionId, reuseQuestion } = useProbeForm(probe, () => setHistoryOpen(false));
  const hasData: Record<UsageSection, boolean> = {
    consumption: usage.read !== null,
    requestPerformance: performance.report !== null,
    quota: !officialReset.cacheLoading || !resetSignal.runway.cacheLoading || !resetSignal.hub.cacheLoading,
    serviceStatus: serviceStatus.summary.snapshot !== null,
    resources: resources.read !== null,
    radar: probe.questions !== null && probe.synchronized,
  };
  useUsageOpenTiming(visible ? section : null, hasData[section]);
  const consumption = display("consumption");
  const requests = display("requestPerformance").performance;
  const quota = display("quota");
  const panels = {
    consumption: consumption.consumptionActive && <UsagePage usage={consumption.usage}
      range={range} onRangeChange={setRange} active={consumptionActive} leaving={transition.isLeaving("consumption")} />,
    requestPerformance: requests.active && <RequestUsagePanel performance={{ ...requests, active: performance.active }} />,
    quota: quota.quotaActive && <div className="asb-usage-stack">
      <CodexResetPanel read={quota.resetSignal} active={quota.quotaActive} />
      <CodexOfficialResetPanel read={quota.officialReset} />
    </div>,
    serviceStatus: ((visible && section === "serviceStatus") || transition.isLeaving("serviceStatus")) &&
      <OpenAIServiceStatusPage status={display("serviceStatus").serviceStatus} />,
    radar: (section === "radar" || radarOpened) && <CodexProbePanel probe={probe} form={form}
      active={radarActive && !showHistory} leaving={transition.isLeaving("radar")} runCount={runCount}
      onRunCountChange={setRunCount} onQuestionChange={setQuestionId} />,
    resources: (section === "resources" || resources.read !== null || resources.error !== null || transition.isLeaving("resources")) &&
      <ResourceUsagePage resources={display("resources").resources} active={resourcesActive} visibility={visibility} />,
  };
  return (
    <section className="asb-page-stack" aria-label={t("usage.workspace.aria")}>
      <div hidden={showHistory}>
        <UsageWorkspaceHeader id={id} section={section} onSectionChange={transition.select}
          usage={usage} consumptionActive={consumptionActive} serviceStatus={serviceStatus}
          onOpenHistory={() => { setHistoryOpened(true); setHistoryOpen(true); }} />
        <UsagePanels id={id} section={section} active={active && !showHistory} transition={transition}>{panels}</UsagePanels>
      </div>
      {historyOpened && (
        <div className="asb-subpage-route" hidden={!showHistory}>
          <PageErrorBoundary active={active && showHistory}>
            <CodexProbeHistory open={showHistory} active={radarActive && showHistory} probe={probe} onClose={() => setHistoryOpen(false)}
              onReuseQuestion={reuseQuestion} onChanged={probe.refresh} />
          </PageErrorBoundary>
        </div>
      )}
    </section>
  );
}
