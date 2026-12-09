// Block-pixel icons (approved style "A" from docs/superpowers/specs/2026-12-02-icon-style-draft.html):
// vector shapes are sampled onto a 20x20 grid and get a 1-cell dark outline. No emoji anywhere.

const NS = 'http://www.w3.org/2000/svg';
const OUT = '#1f2a33';
const N = 20;

function starPts(cx, cy, R, r, n = 5) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 ? r : R;
    p.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return p.join(' ');
}

function gearPts() {
  const p = [];
  const teeth = 8;
  const d = Math.PI / teeth;
  for (let k = 0; k < teeth; k++) {
    const a = k * 2 * d;
    for (const [o, r] of [[-0.55, 20], [-0.33, 28], [0.33, 28], [0.55, 20]]) {
      p.push(`${(32 + r * Math.cos(a + o * d)).toFixed(1)},${(32 + r * Math.sin(a + o * d)).toFixed(1)}`);
    }
  }
  return p.join(' ');
}

const ICONS = {
  gear: [
    { t: 'polygon', a: { points: gearPts() }, fill: '#b0bec5' },
    { t: 'circle', a: { cx: 32, cy: 32, r: 13 }, fill: '#7f939e' },
    { t: 'rect', a: { x: 25.6, y: 25.6, width: 12.8, height: 12.8 }, fill: '#2f3d45' },
  ],
  star: [
    { t: 'polygon', a: { points: starPts(32, 34, 29, 13) }, fill: '#ffb300' },
    { t: 'polygon', a: { points: starPts(32, 34, 16, 7) }, fill: '#ffe082' },
  ],
  bomb: [
    { t: 'path', a: { d: 'M40 21 C42 12 47 12 50 9' }, stroke: '#6d4c41', w: 6 },
    { t: 'polygon', a: { points: starPts(52, 8, 8, 3.5, 6) }, fill: '#ff9800' },
    { t: 'polygon', a: { points: starPts(52, 8, 4, 2, 6) }, fill: '#fff59d' },
    { t: 'rect', a: { x: 13, y: 26, width: 38, height: 30, rx: 3 }, fill: '#d32f2f' },
    { t: 'rect', a: { x: 28, y: 26, width: 8, height: 30 }, fill: '#ffd54f' },
    { t: 'rect', a: { x: 13, y: 37, width: 38, height: 7 }, fill: '#ffd54f' },
    { t: 'ellipse', a: { cx: 25, cy: 21, rx: 8, ry: 5 }, fill: '#ffca28' },
    { t: 'ellipse', a: { cx: 39, cy: 21, rx: 8, ry: 5 }, fill: '#ffca28' },
    { t: 'circle', a: { cx: 32, cy: 23, r: 4 }, fill: '#ffa000' },
  ],
  rudolph: [
    { t: 'path', a: { d: 'M23 22 L17 7 M19 13 L10 10 M42 22 L47 7 M45 13 L54 10' }, stroke: '#e0c79a', w: 4.5 },
    { t: 'ellipse', a: { cx: 14, cy: 29, rx: 6, ry: 4 }, fill: '#6d4220' },
    { t: 'ellipse', a: { cx: 50, cy: 29, rx: 6, ry: 4 }, fill: '#6d4220' },
    { t: 'ellipse', a: { cx: 32, cy: 35, rx: 16, ry: 16 }, fill: '#8d5524' },
    { t: 'ellipse', a: { cx: 32, cy: 46, rx: 11, ry: 7.5 }, fill: '#d7b98e' },
    { t: 'circle', a: { cx: 25.5, cy: 31, r: 2.8 }, fill: '#111111' },
    { t: 'circle', a: { cx: 38.5, cy: 31, r: 2.8 }, fill: '#111111' },
    { t: 'circle', a: { cx: 32, cy: 42, r: 6 }, fill: '#ff1a1a' },
    { t: 'circle', a: { cx: 30, cy: 40, r: 1.8 }, fill: '#ffffff' },
  ],
  machine: [
    { t: 'rect', a: { x: 40, y: 6, width: 8, height: 14 }, fill: '#607d8b' },
    { t: 'rect', a: { x: 12, y: 22, width: 40, height: 32 }, fill: '#90a4ae' },
    { t: 'rect', a: { x: 9, y: 17, width: 46, height: 7, rx: 1 }, fill: '#c62828' },
    { t: 'circle', a: { cx: 24, cy: 36, r: 7 }, fill: '#eceff1' },
    { t: 'path', a: { d: 'M24 36 L28 32' }, stroke: '#c62828', w: 2.5 },
    { t: 'rect', a: { x: 35, y: 31, width: 11, height: 6 }, fill: '#ffd54f' },
    { t: 'rect', a: { x: 9, y: 52, width: 46, height: 6 }, fill: '#37474f' },
  ],
  laser: [
    { t: 'rect', a: { x: 20, y: 35, width: 42, height: 10 }, fill: '#ff5252' },
    { t: 'rect', a: { x: 20, y: 38, width: 42, height: 4 }, fill: '#ffcdd2' },
    { t: 'circle', a: { cx: 16, cy: 40, r: 9 }, fill: '#ff1a1a' },
  ],
  cane: [
    { t: 'path', a: { d: 'M38 58 L38 22 C38 6 16 6 16 22' }, stroke: '#f5f5f5', w: 9 },
    { t: 'path', a: { d: 'M38 52 L38 46 M38 36 L38 30 M20 12 L26 9' }, stroke: '#d32f2f', w: 9 },
  ],
  ornament: [
    { t: 'path', a: { d: 'M32 12 C32 4 40 4 40 10' }, stroke: '#b0bec5', w: 3 },
    { t: 'circle', a: { cx: 32, cy: 38, r: 20 }, fill: '#c62828' },
    { t: 'rect', a: { x: 12, y: 34, width: 40, height: 7 }, fill: '#ffd54f' },
    { t: 'rect', a: { x: 26, y: 12, width: 12, height: 8 }, fill: '#b0bec5' },
    { t: 'circle', a: { cx: 24, cy: 30, r: 4 }, fill: '#ef9a9a' },
  ],
  trophy: [
    { t: 'circle', a: { cx: 16, cy: 18, r: 7 }, fill: '#ffa000' },
    { t: 'circle', a: { cx: 48, cy: 18, r: 7 }, fill: '#ffa000' },
    { t: 'rect', a: { x: 18, y: 10, width: 28, height: 22, rx: 4 }, fill: '#ffca28' },
    { t: 'rect', a: { x: 28, y: 32, width: 8, height: 12 }, fill: '#ffa000' },
    { t: 'rect', a: { x: 18, y: 44, width: 28, height: 9 }, fill: '#8d6e63' },
  ],
  pause: [
    { t: 'rect', a: { x: 16, y: 12, width: 12, height: 40 }, fill: '#eceff1' },
    { t: 'rect', a: { x: 36, y: 12, width: 12, height: 40 }, fill: '#eceff1' },
  ],
  crack: [
    { t: 'rect', a: { x: 8, y: 8, width: 42, height: 42, rx: 3 }, fill: '#90a4ae' },
    { t: 'rect', a: { x: 8, y: 8, width: 42, height: 8, rx: 3 }, fill: '#b0bec5' },
    { t: 'path', a: { d: 'M30 8 L26 21 L34 27 L27 38 L31 50' }, stroke: '#263238', w: 3 },
    { t: 'rect', a: { x: 49, y: 46, width: 8, height: 8 }, fill: '#90a4ae' },
    { t: 'rect', a: { x: 54, y: 36, width: 6, height: 6 }, fill: '#7f939e' },
  ],
};

let sampler = null;
const cache = new Map();

function shapeEl(s) {
  const e = document.createElementNS(NS, s.t);
  for (const k in s.a) e.setAttribute(k, s.a[k]);
  if (s.stroke) {
    e.setAttribute('fill', 'none');
    e.setAttribute('stroke', s.stroke);
    e.setAttribute('stroke-width', s.w);
    e.setAttribute('stroke-linecap', 'round');
    e.setAttribute('stroke-linejoin', 'round');
  } else {
    e.setAttribute('fill', s.fill);
  }
  return e;
}

function sampleGrid(shapes) {
  if (!sampler) {
    sampler = document.createElementNS(NS, 'svg');
    sampler.setAttribute('viewBox', '0 0 64 64');
    sampler.setAttribute('width', '64');
    sampler.setAttribute('height', '64');
    sampler.style.cssText = 'position:absolute;left:-9999px;top:0;opacity:0;pointer-events:none';
    document.body.appendChild(sampler);
  }
  sampler.innerHTML = '';
  const els = shapes.map((s) => {
    const e = shapeEl(s);
    sampler.appendChild(e);
    return [e, s];
  });
  const cell = 64 / N;
  const grid = [];
  for (let y = 0; y < N; y++) {
    grid.push([]);
    for (let x = 0; x < N; x++) {
      const counts = {};
      let hits = 0;
      for (let sy = 0; sy < 3; sy++) {
        for (let sx = 0; sx < 3; sx++) {
          const pt = new DOMPoint((x + (sx + 0.5) / 3) * cell, (y + (sy + 0.5) / 3) * cell);
          for (let i = els.length - 1; i >= 0; i--) {
            const [e, s] = els[i];
            if (s.stroke ? e.isPointInStroke(pt) : e.isPointInFill(pt)) {
              const c = s.stroke || s.fill;
              counts[c] = (counts[c] || 0) + 1;
              hits++;
              break;
            }
          }
        }
      }
      grid[y][x] = hits >= 3 ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] : null;
    }
  }
  return grid;
}

function gridToSvg(grid) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `-1 -1 ${N + 2} ${N + 2}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  const filled = (x, y) => x >= 0 && y >= 0 && x < N && y < N && grid[y][x];
  for (let y = -1; y <= N; y++) {
    for (let x = -1; x <= N; x++) {
      let c = filled(x, y);
      if (!c && (filled(x + 1, y) || filled(x - 1, y) || filled(x, y + 1) || filled(x, y - 1))) c = OUT;
      if (!c) continue;
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', x);
      r.setAttribute('y', y);
      r.setAttribute('width', 1.02);
      r.setAttribute('height', 1.02);
      r.setAttribute('fill', c);
      svg.appendChild(r);
    }
  }
  return svg;
}

/** @param {'gear'|'star'|'bomb'|'rudolph'|'machine'|'crack'|'laser'|'cane'|'ornament'|'trophy'|'pause'} key @param {number} sizePx */
export function drawIcon(key, sizePx = 24) {
  if (!cache.has(key)) cache.set(key, gridToSvg(sampleGrid(ICONS[key])));
  const svg = /** @type {SVGElement} */ (cache.get(key).cloneNode(true));
  svg.setAttribute('width', sizePx);
  svg.setAttribute('height', sizePx);
  svg.classList.add('icon');
  return svg;
}

/** Render every icon once up front so the first HUD paint doesn't stall. */
export function warmIcons() {
  for (const key of Object.keys(ICONS)) drawIcon(key);
}
