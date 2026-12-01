import type { StatusTone } from "./StatusDot";

const circle = "M0 -42a42 42 0 1 1 0 84a42 42 0 1 1 0 -84Z";
const icons: Record<StatusTone, { outline: string; mark: string }> = {
  success: { outline: circle, mark: "M-16 1l10 10 22-23" },
  warning: {
    outline: "M-8 -37q8 -14 16 0l35 59q8 14 -8 14h-70q-16 0 -8-14Z",
    mark: "M0 -15V6m0 12h.01",
  },
  danger: {
    outline: "M-15 -42h30q5 0 9 4l14 14q4 4 4 9v30q0 5 -4 9L24 38q-4 4 -9 4h-30q-5 0 -9-4L-38 24q-4-4-4-9v-30q0-5 4-9l14-14q4-4 9-4Z",
    mark: "M-12 -12l24 24m0-24l-24 24",
  },
  neutral: { outline: circle, mark: "M-12 0H12" },
};

export function OpenAIServiceStatusArt({ tone }: { tone: StatusTone }) {
  const { outline, mark } = icons[tone];
  return <svg className="asb-service-status-art" viewBox="0 0 176 140" preserveAspectRatio="xMinYMax meet"
    aria-hidden="true" focusable="false">
    <g transform="translate(98 87) rotate(-10)">
      <path className="asb-service-status-art-layer" data-depth="rear" d={outline} transform="translate(-24 14)" />
      <path className="asb-service-status-art-layer" data-depth="middle" d={outline} transform="translate(-12 7)" />
      <path className="asb-service-status-art-layer" data-depth="front" d={outline} />
      <path d={mark} fill="none" stroke="currentColor" strokeOpacity=".58" strokeWidth="5"
        strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </svg>;
}
