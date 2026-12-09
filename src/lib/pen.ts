/**
 * Pen marks for the interface: slightly uneven strokes generated from a seed, so a mark always
 * draws the same way on the server and in the browser. Used sparingly, like a person with a red pen.
 */
export function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
}

const jit = (r: () => number, a: number) => (r() - 0.5) * 2 * a;

export function penPath(points: Array<[number, number]>, seed: string, amp = 1.5) {
  const r = rng(seed);
  const p = points.map(([x, y]) => [x + jit(r, amp), y + jit(r, amp)] as [number, number]);
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1];
    const [x1, y1] = p[i];
    d += ` Q${((x0 + x1) / 2 + jit(r, amp)).toFixed(1)} ${((y0 + y1) / 2 + jit(r, amp * 1.3)).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

/** A loop drawn in one go that overshoots its start a little. */
export function penLoop(w: number, h: number, seed: string) {
  const r = rng(seed + ":loop");
  const cx = w / 2;
  const cy = h / 2;
  const pts: Array<[number, number]> = [];
  const start = -0.5 + jit(r, 0.2);
  for (let i = 0; i <= 14; i++) {
    const a = start + (i / 13) * Math.PI * 2.1;
    pts.push([cx + Math.cos(a) * (w / 2 - 3) * (1 + jit(r, 0.02)), cy + Math.sin(a) * (h / 2 - 3) * (1 + jit(r, 0.05))]);
  }
  return penPath(pts, seed, 1.2);
}

/** A curved arrow from one point to another, with a two stroke head. */
export function penArrow(x0: number, y0: number, x1: number, y1: number, seed: string) {
  const mx = (x0 + x1) / 2 + (y1 - y0) * 0.22;
  const my = (y0 + y1) / 2 - (x1 - x0) * 0.22;
  const ang = Math.atan2(y1 - my, x1 - mx);
  const head = (da: number) => {
    const a = ang + Math.PI + da;
    return penPath([[x1, y1], [x1 + Math.cos(a) * 12, y1 + Math.sin(a) * 12]], seed + da, 0.6);
  };
  return [penPath([[x0, y0], [mx, my], [x1, y1]], seed, 1.2), head(0.5), head(-0.5)];
}
