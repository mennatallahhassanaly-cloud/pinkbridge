// Small severity-over-time chart for one symptom (server component, SVG).
// Neutral single colour; the 0-10 axis has no "danger" zone because no
// clinician-approved thresholds exist.
export default function TrendChart({ points, label, width = 220, height = 56 }) {
  const pad = { x: 6, top: 6, bottom: 6 };
  const n = points.length;
  const xs = (i) => (n === 1 ? width / 2 : pad.x + (i * (width - 2 * pad.x)) / (n - 1));
  const ys = (v) => pad.top + ((10 - v) * (height - pad.top - pad.bottom)) / 10;
  const path = points.map((p, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${ys(p.severity).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-label={label} className="block max-w-[260px]">
      <line x1={pad.x} x2={width - pad.x} y1={ys(0)} y2={ys(0)} stroke="#cbd5e1" strokeWidth="1" />
      <line x1={pad.x} x2={width - pad.x} y1={ys(10)} y2={ys(10)} stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
      {n > 1 && <path d={path} fill="none" stroke="#475569" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
      {points.map((p, i) => (
        <circle key={`${p.checkinId}-${i}`} cx={xs(i)} cy={ys(p.severity)} r="3" fill="#334155" />
      ))}
    </svg>
  );
}
