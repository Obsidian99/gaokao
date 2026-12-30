import React from 'react';

interface SeriesPoint {
  score: number;
  countAtScore: number;
  cumulativeRank: number;
}

export function ScoreRankChart({
  series,
  highlightScore,
}: {
  series: SeriesPoint[];
  highlightScore?: number | null;
}) {
  if (!series || series.length === 0) return null;

  const sorted = [...series].sort((a, b) => a.score - b.score);
  const minS = sorted[0].score;
  const maxS = sorted[sorted.length - 1].score;
  const maxCount = Math.max(...sorted.map((p) => p.countAtScore), 1);

  const W = 760;
  const H = 220;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xOf = (s: number) => padL + ((s - minS) / Math.max(maxS - minS, 1)) * innerW;
  const yOf = (c: number) => padT + innerH - (c / maxCount) * innerH;

  const linePath = sorted
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xOf(p.score).toFixed(1)},${yOf(p.countAtScore).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${xOf(maxS).toFixed(1)},${(padT + innerH).toFixed(1)} L${xOf(minS).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const xTicks = 6;
  const tickScores = Array.from({ length: xTicks + 1 }, (_, i) =>
    Math.round(minS + ((maxS - minS) * i) / xTicks)
  );

  const hlPoint = highlightScore !== undefined && highlightScore !== null
    ? sorted.find((p) => p.score === highlightScore) ?? sorted.reduce((prev, curr) =>
        Math.abs(curr.score - highlightScore) < Math.abs(prev.score - highlightScore) ? curr : prev
      )
    : null;

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxHeight: 240, display: 'block' }}>
        <defs>
          <linearGradient id="srAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1a365d" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#1a365d" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padT + innerH * (1 - ratio);
          return (
            <g key={ratio}>
              <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="#e3e7ed" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#768399">
                {Math.round(maxCount * ratio)}
              </text>
            </g>
          );
        })}
        <path d={areaPath} fill="url(#srAreaGrad)" />
        <path d={linePath} fill="none" stroke="#1a365d" strokeWidth="2.2" />
        {tickScores.map((s) => (
          <text key={s} x={xOf(s)} y={H - 10} textAnchor="middle" fontSize="11" fill="#4a576d">
            {s}
          </text>
        ))}
        {hlPoint && (
          <g>
            <line
              x1={xOf(hlPoint.score)}
              x2={xOf(hlPoint.score)}
              y1={padT}
              y2={padT + innerH}
              stroke="#b91c1c"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <circle cx={xOf(hlPoint.score)} cy={yOf(hlPoint.countAtScore)} r="5" fill="#b91c1c" stroke="#fff" strokeWidth="2" />
            <text
              x={xOf(hlPoint.score) > W - 170 ? xOf(hlPoint.score) - 8 : xOf(hlPoint.score) + 8}
              y={Math.max(yOf(hlPoint.countAtScore) - 10, 14)}
              textAnchor={xOf(hlPoint.score) > W - 170 ? 'end' : 'start'}
              fontSize="12"
              fontWeight="600"
              fill="#b91c1c"
            >
              {hlPoint.score}分 · 位次 {hlPoint.cumulativeRank.toLocaleString()}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
