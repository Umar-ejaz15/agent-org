import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { Company, DesignPalette, DesignVariant } from "@/types/domain";

/**
 * The design team's renderer. Every option is drawn like a page from a good print publication:
 * flat paper, ink plus one accent, a serif headline, generous space, and marks that look made with a pen.
 * No gradients, glows, shadows, pill badges, icon circles or card grids.
 */

export const DESIGN_SIZE: Record<DesignVariant["format"], { width: number; height: number; label: string }> = {
  square: { width: 1080, height: 1080, label: "Square post, 1080 by 1080" },
  story: { width: 1080, height: 1920, label: "Story, 1080 by 1920" },
  banner: { width: 1500, height: 500, label: "Banner, 1500 by 500" },
  poster: { width: 1080, height: 1350, label: "Portrait post, 1080 by 1350" },
};

type Pal = { bg: string; ink: string; muted: string; accent: string; accentText: string; rule: string };

export const PALETTES: Record<Exclude<DesignPalette, "brand">, Pal> = {
  "paper-red": { bg: "#f3eee3", ink: "#1c1a16", muted: "#6b6458", accent: "#c0392b", accentText: "#b03224", rule: "#1c1a16" },
  "white-blue": { bg: "#fafaf7", ink: "#14171c", muted: "#5d6470", accent: "#1f4fd8", accentText: "#1f4fd8", rule: "#14171c" },
  "sage-orange": { bg: "#e3e8de", ink: "#18201a", muted: "#566055", accent: "#d9622b", accentText: "#b84f1f", rule: "#18201a" },
  "offwhite-green": { bg: "#f5f3ee", ink: "#151a16", muted: "#5f665f", accent: "#1e5b3c", accentText: "#1e5b3c", rule: "#151a16" },
  "grey-yellow": { bg: "#e8e8e5", ink: "#141414", muted: "#5e5e5a", accent: "#f0b81c", accentText: "#141414", rule: "#141414" },
  "slate-black": { bg: "#b9c3c9", ink: "#0f1112", muted: "#3d4549", accent: "#0f1112", accentText: "#0f1112", rule: "#0f1112" },
};
export const PALETTE_NAMES = [...Object.keys(PALETTES), "brand"] as DesignPalette[];

function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    })
    .reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
}

/** Resolves a variant to its palette. "brand" uses the company colour as the pen colour on light paper. */
export function paletteFor(v: DesignVariant, company: Company): Pal {
  if (v.palette && v.palette !== "brand" && PALETTES[v.palette]) return PALETTES[v.palette];
  if (v.palette === "brand" || !v.palette) {
    const brand = /^#[0-9a-f]{6}$/i.test(company.brandColor) ? company.brandColor : "#c0392b";
    // A brand colour that is too light to read on paper is used for marks only.
    const readable = luminance(brand) < 0.32;
    if (v.palette === "brand") {
      return { bg: "#f6f4ef", ink: "#18171a", muted: "#625f66", accent: brand, accentText: readable ? brand : "#18171a", rule: "#18171a" };
    }
  }
  // Saved work from before the print styles: keep its own colours, on its own ground.
  const dark = luminance(v.background) < 0.2;
  return {
    bg: v.background,
    ink: v.foreground,
    muted: dark ? "rgba(255,255,255,0.72)" : "#5e5e5a",
    accent: v.accent,
    accentText: luminance(v.accent) < 0.35 !== dark ? v.accent : v.foreground,
    rule: v.foreground,
  };
}

// ---------- Fonts ----------
let fonts: ConstructorParameters<typeof ImageResponse>[1] extends infer O ? (O extends { fonts?: infer F } ? F : never) : never;
function loadPrintFonts() {
  if (fonts) return fonts;
  const dir = path.join(process.cwd(), "src/app/fonts");
  const f = (file: string) => fs.readFileSync(path.join(dir, file));
  fonts = [
    { name: "Lora", data: f("lora-latin-400-normal.woff"), weight: 400, style: "normal" },
    { name: "Lora", data: f("lora-latin-600-normal.woff"), weight: 600, style: "normal" },
    { name: "Lora", data: f("lora-latin-700-normal.woff"), weight: 700, style: "normal" },
    { name: "Lora", data: f("lora-latin-400-italic.woff"), weight: 400, style: "italic" },
    { name: "Inter", data: f("inter-latin-400-normal.woff"), weight: 400, style: "normal" },
    { name: "Inter", data: f("inter-latin-600-normal.woff"), weight: 600, style: "normal" },
  ];
  return fonts;
}

// ---------- Pen marks: seeded jitter so the same design always draws the same way ----------
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
}
const j = (r: () => number, amp: number) => (r() - 0.5) * 2 * amp;

/** A slightly uneven stroke through the given points, joined with quadratic curves. */
function penPath(points: Array<[number, number]>, r: () => number, amp = 1.6) {
  const p = points.map(([x, y]) => [x + j(r, amp), y + j(r, amp)] as [number, number]);
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1];
    const [x1, y1] = p[i];
    const cx = (x0 + x1) / 2 + j(r, amp);
    const cy = (y0 + y1) / 2 + j(r, amp * 1.4);
    d += ` Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

/** Underline drawn like a marker stroke that overshoots a little, as an SVG data URI. */
function underlineSvg(color: string, seed: string, w = 400, h = 24) {
  const r = rng(seed);
  const steps = 6;
  const pts: Array<[number, number]> = Array.from({ length: steps + 1 }, (_, i) => [4 + ((w - 8) * i) / steps, h * 0.55 + (i / steps) * -3]);
  const d1 = penPath(pts, r, 2.2);
  const d2 = penPath(pts.map(([x, y]) => [x + 14, y + 6] as [number, number]).slice(0, steps - 1), r, 2.4);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d1}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/><path d="${d2}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" opacity="0.8"/></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

function ellipseD(cx: number, cy: number, rx: number, ry: number, r: () => number) {
  // A loop that does not quite close, like a circle drawn in one go.
  const pts: Array<[number, number]> = [];
  const start = -0.4 + j(r, 0.2);
  for (let i = 0; i <= 26; i++) {
    const a = start + (i / 24) * Math.PI * 2.08;
    pts.push([cx + Math.cos(a) * rx * (1 + j(r, 0.012)), cy + Math.sin(a) * ry * (1 + j(r, 0.018))]);
  }
  return penPath(pts, r, 0.8);
}

function arrowD(x0: number, y0: number, x1: number, y1: number, r: () => number) {
  const mx = (x0 + x1) / 2 + (y1 - y0) * 0.25;
  const my = (y0 + y1) / 2 - (x1 - x0) * 0.25;
  const body = penPath([[x0, y0], [mx, my], [x1, y1]], r, 2);
  const ang = Math.atan2(y1 - my, x1 - mx);
  const head = (da: number) => {
    const a = ang + Math.PI + da;
    return penPath([[x1, y1], [x1 + Math.cos(a) * 22, y1 + Math.sin(a) * 22]], r, 1);
  };
  return [body, head(0.45), head(-0.45)];
}

// ---------- Text helpers ----------
const clean = (t: string) => (t || "").replace(/[–—]/g, ",").replace(/(\w)-(\w)/g, "$1 $2").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim();

function headlineSize(text: string, width: number, base: number) {
  const chars = Math.max(1, Math.floor(width / (base * 0.5)));
  const lines = Math.ceil(text.length / chars);
  return lines <= 2 ? base : lines === 3 ? base * 0.84 : base * 0.7;
}

/** Headline as wrapped words, with the emphasis phrase kept together and underlined by hand. */
function Headline({ text, emphasis, size, color, pen, seed, width }: { text: string; emphasis?: string; size: number; color: string; pen: string; seed: string; width: number }) {
  const t = clean(text);
  const e = clean(emphasis ?? "");
  const at = e ? t.toLowerCase().indexOf(e.toLowerCase()) : -1;
  const pieces: Array<{ text: string; mark: boolean }> = [];
  if (at >= 0) {
    t.slice(0, at).split(" ").filter(Boolean).forEach((w) => pieces.push({ text: w, mark: false }));
    pieces.push({ text: t.slice(at, at + e.length), mark: true });
    t.slice(at + e.length).split(" ").filter(Boolean).forEach((w) => pieces.push({ text: w, mark: false }));
  } else {
    t.split(" ").forEach((w) => pieces.push({ text: w, mark: false }));
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", width, fontFamily: "Lora", fontWeight: 600, fontSize: size, lineHeight: 1.08, letterSpacing: -0.018 * size, color }}>
      {pieces.map((p, i) => {
        if (!p.mark) {
          return (
            <span key={i} style={{ display: "flex", marginRight: size * 0.24 }}>
              {p.text}
            </span>
          );
        }
        // Lora semibold runs at about 0.5 em per character; the pen overshoots a little either way.
        const w = Math.round(p.text.length * size * 0.5 + size * 0.1);
        const h = Math.round(size * 0.24);
        const r = rng(`${seed}:u${i}`);
        const pts: Array<[number, number]> = Array.from({ length: 7 }, (_, k) => [4 + ((w - 8) * k) / 6, h * 0.55 - (k / 6) * 3]);
        return (
          <span key={i} style={{ display: "flex", flexDirection: "column", marginRight: size * 0.24 }}>
            <span style={{ display: "flex", whiteSpace: "nowrap" }}>{p.text}</span>
            <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ marginTop: -size * 0.06, marginLeft: -size * 0.04 }}>
              <path d={penPath(pts, r, 2)} fill="none" stroke={pen} strokeWidth={Math.max(4, size * 0.055)} strokeLinecap="round" />
            </svg>
          </span>
        );
      })}
    </div>
  );
}

/** Older saved layouts are drawn with the closest print layout. */
function normalise(v: DesignVariant): DesignVariant {
  const map: Record<string, DesignVariant["layout"]> = { split: "ledger", frame: "annotated", stack: "editorial" };
  return { ...v, layout: map[v.layout] ?? v.layout };
}

export function renderDesign(input: DesignVariant, company: Company, seedKey = "") {
  const v = normalise(input);
  const pal = paletteFor(input, company);
  const { width, height } = DESIGN_SIZE[v.format];
  const wide = width / height > 2;
  const tall = height / width > 1.5;
  const m = wide ? 56 : 84; // outer margin
  const inner = width - m * 2;
  const seed = `${seedKey}:${v.headline}:${v.format}`;
  const r = rng(seed);
  const small = wide ? 22 : 24;
  const kicker = clean(v.badge).toLowerCase() === company.name.toLowerCase() ? "" : clean(v.badge);
  const dek = clean(v.subheadline);
  const note = clean(v.note ?? "");
  const cta = clean(v.cta);
  const stat = clean(v.statValue ?? "");
  const statLabel = clean(v.statLabel ?? "");
  const points = (v.points ?? []).map(clean).filter(Boolean).slice(0, 3);

  const Byline = ({ bottom = false }: { bottom?: boolean }) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline",
        borderTop: bottom ? `1.5px solid ${pal.rule}` : "none",
        borderBottom: bottom ? "none" : `1.5px solid ${pal.rule}`,
        paddingTop: bottom ? 14 : 0,
        paddingBottom: bottom ? 0 : 14,
        fontFamily: "Inter",
        fontSize: small,
        color: pal.ink,
      }}
    >
      <span style={{ fontWeight: 600 }}>{company.name}</span>
      <span style={{ color: pal.muted }}>{kicker}</span>
    </div>
  );

  const Dek = ({ w = inner }: { w?: number }) =>
    dek ? (
      <div style={{ display: "flex", width: w, marginTop: wide ? 14 : 26, fontFamily: "Lora", fontStyle: "italic", fontSize: wide ? 26 : tall ? 40 : 32, lineHeight: 1.35, color: pal.muted }}>
        {dek}
      </div>
    ) : null;

  /** The call to action written as a line of text with a drawn arrow, never a button. */
  const Cta = () => {
    const rr = rng(`${seed}:cta`);
    const [b, h1, h2] = arrowD(4, 26, 70, 22, rr);
    return cta ? (
      <div style={{ display: "flex", alignItems: "center", fontFamily: "Inter", fontWeight: 600, fontSize: wide ? 24 : 28, color: pal.ink }}>
        <svg width="84" height="44" viewBox="0 0 84 44" style={{ marginRight: 14 }}>
          {[b, h1, h2].map((d, i) => (
            <path key={i} d={d} fill="none" stroke={pal.accent} strokeWidth="3.5" strokeLinecap="round" />
          ))}
        </svg>
        {cta}
      </div>
    ) : null;
  };

  const Note = ({ w }: { w: number }) =>
    note ? (
      <div style={{ display: "flex", width: w, fontFamily: "Lora", fontStyle: "italic", fontSize: wide ? 24 : 28, lineHeight: 1.3, color: pal.accentText }}>{note}</div>
    ) : null;

  let body: React.ReactElement;

  if (v.layout === "statement" && stat) {
    // One big sourced number, circled by hand, then the headline.
    const numSize = wide ? 150 : tall ? 300 : 230;
    const numW = Math.min(inner * (wide ? 0.42 : 0.9), stat.length * numSize * 0.56 + 40);
    const circle = ellipseD(numW / 2, numSize * 0.62, numW / 2 + 18, numSize * 0.58, r);
    body = (
      <div style={{ display: "flex", flexDirection: "column", width, height, padding: m, background: pal.bg, justifyContent: "space-between" }}>
        <Byline />
        <div style={{ display: "flex", flexDirection: wide ? "row" : "column", alignItems: wide ? "center" : "flex-start" }}>
          <div style={{ display: "flex", flexDirection: "column", position: "relative", marginRight: wide ? 60 : 0 }}>
            <div style={{ display: "flex", fontFamily: "Lora", fontWeight: 700, fontSize: numSize, lineHeight: 1.1, color: pal.accentText, letterSpacing: -0.03 * numSize }}>{stat}</div>
            <svg width={numW + 60} height={numSize * 1.3} viewBox={`-30 0 ${numW + 60} ${numSize * 1.3}`} style={{ position: "absolute", left: -30, top: -numSize * 0.02 }}>
              <path d={circle} fill="none" stroke={pal.accent} strokeWidth="4" strokeLinecap="round" opacity="0.9" />
            </svg>
            {statLabel && <div style={{ display: "flex", marginTop: 18, fontFamily: "Inter", fontSize: small + 4, color: pal.muted, width: wide ? 420 : inner }}>{statLabel}</div>}
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: wide ? 0 : 70, width: wide ? inner * 0.52 : inner }}>
            <Headline text={v.headline} emphasis={v.emphasis} size={headlineSize(clean(v.headline), wide ? inner * 0.52 : inner, wide ? 50 : 74)} color={pal.ink} pen={pal.accent} seed={seed} width={wide ? inner * 0.52 : inner} />
            <Dek w={wide ? inner * 0.52 : inner} />
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <Cta />
          <Note w={wide ? 420 : inner * 0.45} />
        </div>
      </div>
    );
  } else if (v.layout === "annotated") {
    // A line drawing of the offer on a page, with the call to action circled and a note written beside it.
    const figW = wide ? inner * 0.4 : inner * 0.62;
    const figH = wide ? height - m * 2 - 20 : tall ? 760 : 380;
    const rr = rng(`${seed}:fig`);
    const frame = penPath([[0, 0], [figW, 0], [figW, figH], [0, figH], [0, 0]], rr, 1.4);
    const bars = [0.18, 0.28, 0.36].map((y, i) => penPath([[28, figH * y], [figW * (i === 0 ? 0.78 : i === 1 ? 0.6 : 0.68), figH * y]], rr, 1));
    const btnY = figH * 0.68;
    const bh = tall ? 72 : 56;
    const btnFont = tall ? 30 : 24;
    // The drawn button grows with its label (Inter semibold is about 0.6 em per character) and never leaves the figure.
    const btnR = Math.min(figW - 16, Math.max(figW * 0.56, 44 + (cta || "Order now").length * btnFont * 0.6 + 24));
    const btn = penPath([[28, btnY], [btnR, btnY], [btnR, btnY + bh], [28, btnY + bh], [28, btnY]], rr, 1.2);
    const ring = ellipseD(28 + (btnR - 28) / 2, btnY + bh / 2, (btnR - 28) / 2 + 30, bh * 0.95, rr);
    const [ab, ah1, ah2] = arrowD(figW + 120, btnY - 70, figW * 0.5 + 40, btnY + 10, rr);
    const figure = (
      <div style={{ display: "flex", position: "relative", width: figW + 200, height: figH + 20 }}>
        <svg width={figW + 200} height={figH + 20} viewBox={`-10 -10 ${figW + 200} ${figH + 20}`}>
          <path d={frame} fill="none" stroke={pal.ink} strokeWidth="2.4" strokeLinecap="round" />
          {bars.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={pal.muted} strokeWidth={i === 0 ? 14 : 9} strokeLinecap="round" opacity={i === 0 ? 0.55 : 0.35} />
          ))}
          <path d={btn} fill="none" stroke={pal.ink} strokeWidth="2.4" strokeLinecap="round" />
          <path d={ring} fill="none" stroke={pal.accent} strokeWidth="4" strokeLinecap="round" />
          {[ab, ah1, ah2].map((d, i) => (
            <path key={i} d={d} fill="none" stroke={pal.accent} strokeWidth="3.5" strokeLinecap="round" />
          ))}
        </svg>
        <div style={{ position: "absolute", left: 44, top: btnY + (bh - btnFont * 1.2) / 2, display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: btnFont, lineHeight: 1.2, color: pal.ink }}>{cta || "Order now"}</div>
        <div style={{ position: "absolute", left: figW + 40, top: Math.max(0, btnY - 190), display: "flex", width: wide ? 160 : 190 }}>
          <Note w={wide ? 160 : 190} />
        </div>
      </div>
    );
    body = (
      <div style={{ display: "flex", flexDirection: "column", width, height, padding: m, background: pal.bg }}>
        <Byline />
        <div style={{ display: "flex", flexDirection: wide ? "row" : "column", flex: 1, marginTop: wide ? 20 : 54, justifyContent: wide ? "space-between" : "flex-start" }}>
          <div style={{ display: "flex", flexDirection: "column", width: wide ? inner * 0.48 : inner }}>
            <Headline text={v.headline} emphasis={v.emphasis} size={headlineSize(clean(v.headline), wide ? inner * 0.48 : inner, wide ? 52 : tall ? 108 : 76)} color={pal.ink} pen={pal.accent} seed={seed} width={wide ? inner * 0.48 : inner} />
            <Dek w={wide ? inner * 0.48 : inner * 0.85} />
          </div>
          <div style={{ display: "flex", marginTop: wide ? 0 : tall ? 150 : 46 }}>{figure}</div>
        </div>
      </div>
    );
  } else if (v.layout === "ledger") {
    // A ruled list, like an annotated table, with one row ticked by hand.
    const listW = wide ? inner * 0.46 : inner;
    const rows = points.length ? points : [dek || cta].filter(Boolean);
    body = (
      <div style={{ display: "flex", flexDirection: "column", width, height, padding: m, background: pal.bg, justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: wide ? "row" : "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", width: wide ? inner * 0.48 : inner }}>
            <div style={{ display: "flex", fontFamily: "Inter", fontWeight: 600, fontSize: small, color: pal.ink, marginBottom: wide ? 16 : 36 }}>
              {company.name}
              <span style={{ color: pal.muted, fontWeight: 400, marginLeft: 16 }}>{kicker}</span>
            </div>
            <Headline text={v.headline} emphasis={v.emphasis} size={headlineSize(clean(v.headline), wide ? inner * 0.48 : inner, wide ? 50 : tall ? 92 : 76)} color={pal.ink} pen={pal.accent} seed={seed} width={wide ? inner * 0.48 : inner} />
            {points.length > 0 && <Dek w={wide ? inner * 0.48 : inner} />}
          </div>
          <div style={{ display: "flex", flexDirection: "column", width: listW, marginTop: wide ? 0 : tall ? 110 : 56, borderTop: `2px solid ${pal.rule}` }}>
            {rows.map((p, i) => {
              const tick = penPath([[0, 14], [9, 24], [30, 0]], rng(`${seed}:t${i}`), 1.2);
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${pal.rule}`, padding: `${wide ? 14 : 24}px 0` }}>
                  <span style={{ display: "flex", fontFamily: "Lora", fontSize: wide ? 28 : tall ? 42 : 36, color: pal.ink }}>{p}</span>
                  {i === 0 && (
                    <svg width="44" height="34" viewBox="-6 -6 44 34">
                      <path d={tick} fill="none" stroke={pal.accent} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <Cta />
          <Note w={wide ? 400 : inner * 0.42} />
        </div>
      </div>
    );
  } else {
    // editorial, and statement without a number: byline, a big headline, a dek, room to breathe.
    const hw = wide ? inner * 0.66 : inner;
    body = (
      <div style={{ display: "flex", flexDirection: "column", width, height, padding: m, background: pal.bg, justifyContent: "space-between" }}>
        <Byline />
        <div style={{ display: "flex", flexDirection: "column", marginTop: wide ? 10 : 0 }}>
          <Headline
            text={v.headline}
            emphasis={v.emphasis}
            size={headlineSize(clean(v.headline), hw, wide ? 60 : tall ? 118 : v.layout === "statement" ? 104 : 92)}
            color={pal.ink}
            pen={pal.accent}
            seed={seed}
            width={hw}
          />
          <Dek w={wide ? hw : inner * 0.86} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <Cta />
          <Note w={wide ? 420 : inner * 0.44} />
        </div>
      </div>
    );
  }

  return new ImageResponse(body, { width, height, fonts: loadPrintFonts() });
}
