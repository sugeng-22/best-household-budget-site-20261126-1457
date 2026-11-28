// charts.js — the pictures the numbers deserve, drawn as plain SVG.
//
// No chart library: three small renderers cover what a household budget
// needs to see — where the money went (a doughnut), how months compare
// (grouped bars) and how a month unfolds day by day (a cumulative line).
// Each returns an SVG string the views drop into the page.

function polar(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcPath(cx, cy, rOuter, rInner, startAngle, endAngle) {
  const [sx, sy] = polar(cx, cy, rOuter, startAngle);
  const [ex, ey] = polar(cx, cy, rOuter, endAngle);
  const [ix, iy] = polar(cx, cy, rInner, endAngle);
  const [jx, jy] = polar(cx, cy, rInner, startAngle);
  const large = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${sx.toFixed(2)} ${sy.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`,
    `L ${ix.toFixed(2)} ${iy.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${jx.toFixed(2)} ${jy.toFixed(2)}`,
    'Z',
  ].join(' ');
}

// A doughnut of category shares. `slices` is [{label, value, colour}].
// The centre names the total; slices under 2% are folded into the ring
// without a callout so the picture stays readable.
export function donutChart(slices, centreLabel, centreValue) {
  const total = slices.reduce((acc, s) => acc + s.value, 0);
  const size = 240;
  const cx = size / 2;
  const cy = size / 2;
  if (total <= 0) {
    return `<svg viewBox="0 0 ${size} ${size}" class="chart" role="img" aria-label="No spending recorded">
      <circle cx="${cx}" cy="${cy}" r="86" fill="none" stroke="#e5e0d5" stroke-width="30"/>
      <text x="${cx}" y="${cy}" text-anchor="middle" class="chart-centre-small">nothing yet</text></svg>`;
  }
  let angle = 0;
  const parts = slices
    .filter((s) => s.value > 0)
    .map((s) => {
      const sweep = (s.value / total) * 360;
      const path = arcPath(cx, cy, 100, 68, angle + 0.6, angle + sweep - 0.6);
      angle += sweep;
      return `<path d="${path}" fill="${s.colour}"><title>${s.label}: ${((s.value / total) * 100).toFixed(1)}%</title></path>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${size} ${size}" class="chart" role="img" aria-label="Spending by category">
    ${parts}
    <text x="${cx}" y="${cy - 8}" text-anchor="middle" class="chart-centre-label">${centreLabel}</text>
    <text x="${cx}" y="${cy + 20}" text-anchor="middle" class="chart-centre-value">${centreValue}</text>
  </svg>`;
}

// Grouped vertical bars: one group per month, income beside spending.
// `rows` is [{label, income, expenses}]; labels are shortened to the
// month's first three letters under each group.
export function monthlyBars(rows, fmtVal) {
  const width = 560;
  const height = 260;
  const padL = 8;
  const padB = 26;
  const padT = 18;
  const max = Math.max(...rows.flatMap((r) => [r.income, r.expenses]), 1);
  const plotH = height - padB - padT;
  const groupW = (width - padL * 2) / rows.length;
  const barW = Math.min(30, groupW / 3.4);
  const parts = [];
  rows.forEach((r, i) => {
    const gx = padL + i * groupW + groupW / 2;
    const ih = (r.income / max) * plotH;
    const eh = (r.expenses / max) * plotH;
    const base = height - padB;
    parts.push(
      `<rect x="${(gx - barW - 3).toFixed(1)}" y="${(base - ih).toFixed(1)}" width="${barW}" height="${ih.toFixed(1)}" rx="4" fill="#2f6f4e"><title>Income ${r.label}: ${fmtVal(r.income)}</title></rect>`,
      `<rect x="${(gx + 3).toFixed(1)}" y="${(base - eh).toFixed(1)}" width="${barW}" height="${eh.toFixed(1)}" rx="4" fill="#e07a5f"><title>Spending ${r.label}: ${fmtVal(r.expenses)}</title></rect>`,
      `<text x="${gx}" y="${height - 8}" text-anchor="middle" class="chart-axis">${r.label.slice(0, 3)}</text>`,
    );
  });
  parts.push(
    `<line x1="${padL}" y1="${height - padB}" x2="${width - padL}" y2="${height - padB}" stroke="#d8d2c4" stroke-width="1"/>`,
    `<circle cx="${padL + 6}" cy="10" r="5" fill="#2f6f4e"/><text x="${padL + 16}" y="14" class="chart-axis">Income</text>`,
    `<circle cx="${padL + 76}" cy="10" r="5" fill="#e07a5f"/><text x="${padL + 86}" y="14" class="chart-axis">Spending</text>`,
  );
  return `<svg viewBox="0 0 ${width} ${height}" class="chart chart-wide" role="img" aria-label="Income and spending by month">${parts.join('')}</svg>`;
}

// A cumulative line: spending day by day across one month, so a household
// can see whether the month ran away early or stayed steady. `points` is
// [{day, total}] with one entry per day of the month.
export function cumulativeLine(points, budgetLine, fmtVal) {
  const width = 560;
  const height = 220;
  const padL = 8;
  const padR = 8;
  const padT = 16;
  const padB = 24;
  const max = Math.max(budgetLine ?? 0, ...points.map((p) => p.total), 1) * 1.08;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const x = (day) => padL + ((day - 1) / Math.max(points.length - 1, 1)) * plotW;
  const y = (v) => padT + plotH - (v / max) * plotH;
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(p.day).toFixed(1)} ${y(p.total).toFixed(1)}`).join(' ');
  const area = `${line} L ${x(points.length).toFixed(1)} ${y(0).toFixed(1)} L ${x(1).toFixed(1)} ${y(0).toFixed(1)} Z`;
  const parts = [
    `<path d="${area}" fill="#7fb069" opacity="0.18"/>`,
    `<path d="${line}" fill="none" stroke="#2f6f4e" stroke-width="2.5" stroke-linejoin="round"/>`,
  ];
  if (budgetLine) {
    parts.push(
      `<line x1="${padL}" y1="${y(budgetLine).toFixed(1)}" x2="${width - padR}" y2="${y(budgetLine).toFixed(1)}" stroke="#bc6c25" stroke-width="1.5" stroke-dasharray="6 5"/>`,
      `<text x="${width - padR}" y="${(y(budgetLine) - 6).toFixed(1)}" text-anchor="end" class="chart-axis">monthly budget ${fmtVal(budgetLine)}</text>`,
    );
  }
  const last = points[points.length - 1];
  if (last) {
    parts.push(`<circle cx="${x(last.day).toFixed(1)}" cy="${y(last.total).toFixed(1)}" r="4.5" fill="#2f6f4e"><title>Spent so far: ${fmtVal(last.total)}</title></circle>`);
  }
  parts.push(
    `<line x1="${padL}" y1="${y(0)}" x2="${width - padR}" y2="${y(0)}" stroke="#d8d2c4"/>`,
    `<text x="${padL}" y="${height - 6}" class="chart-axis">day 1</text>`,
    `<text x="${width - padR}" y="${height - 6}" text-anchor="end" class="chart-axis">day ${points.length}</text>`,
  );
  return `<svg viewBox="0 0 ${width} ${height}" class="chart chart-wide" role="img" aria-label="Cumulative spending through the month">${parts.join('')}</svg>`;
}

// A slim progress ring for a savings goal.
export function progressRing(fraction, colour) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const filled = Math.min(Math.max(fraction, 0), 1) * c;
  return `<svg viewBox="0 0 84 84" class="ring" role="img" aria-label="${Math.round(fraction * 100)} percent saved">
    <circle cx="42" cy="42" r="${r}" fill="none" stroke="#e5e0d5" stroke-width="9"/>
    <circle cx="42" cy="42" r="${r}" fill="none" stroke="${colour}" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${filled.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 42 42)"/>
    <text x="42" y="47" text-anchor="middle" class="ring-text">${Math.round(fraction * 100)}%</text>
  </svg>`;
}
