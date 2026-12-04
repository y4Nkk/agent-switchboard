import { useId } from "react";
import { CUSTOM_PROBE_QUESTION_ID, type CodexProbeQuestion } from "../api/client";
import butterfly from "../assets/probe/butterfly.svg";
import calculator from "../assets/probe/calculator.svg";
import candy from "../assets/probe/candy.svg";
import count from "../assets/probe/count.svg";
import custom from "../assets/probe/custom.svg";
import pelican from "../assets/probe/pelican.svg";
import roundTable from "../assets/probe/round-table.svg";
import travel from "../assets/probe/travel.svg";
import { useI18n } from "../i18n";
import { CheckIcon } from "./icons";

const QUESTION_ART = new Map<string, { src: string; theme: string }>([
  ["pelican-riding-bicycle", { src: pelican, theme: "pelican" }],
  ["divisible-or-contains-3", { src: count, theme: "count" }],
  ["mountain-round-trip", { src: travel, theme: "travel" }],
  ["round-table-neighbours", { src: roundTable, theme: "round-table" }],
  ["restricted-calculator", { src: calculator, theme: "calculator" }],
  ["fixed-shape-candy-draw", { src: candy, theme: "candy" }],
  ["butterfly-specimen-box", { src: butterfly, theme: "butterfly" }],
  [CUSTOM_PROBE_QUESTION_ID, { src: custom, theme: "custom" }],
]);

export function ProbeQuestionCards({ questions, selectedId, disabled, onSelect }: {
  questions: CodexProbeQuestion[] | null;
  selectedId: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  const { t } = useI18n();
  const name = useId();
  const options = [
    ...(questions ?? []),
    { id: CUSTOM_PROBE_QUESTION_ID, label: t("usage.radar.customQuestion") },
  ];

  return <div className="asb-probe-questions" role="radiogroup" aria-label={t("usage.radar.questionAria")}>
    {options.map(({ id, label }) => {
      const art = QUESTION_ART.get(id);
      const selected = id === selectedId;
      return <label key={id} className="asb-probe-question-card" data-art={art?.theme}>
        <input type="radio" name={name} checked={selected} disabled={disabled} onChange={() => onSelect(id)} />
        {art && <img className="asb-probe-question-art" src={art.src} width={160} height={100} alt="" draggable={false} />}
        <span className="asb-probe-question-title">{label}</span>
        {selected && <span className="asb-probe-question-check" aria-hidden="true"><CheckIcon size={12} /></span>}
      </label>;
    })}
  </div>;
}
