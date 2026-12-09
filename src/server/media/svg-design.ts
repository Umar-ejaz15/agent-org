import path from "node:path";
import fs from "node:fs";

/**
 * Designs composed by the Design team itself. The team writes a complete SVG for every option
 * (strictly flat zero-gradient editorial/Swiss/modern layout, optional embedded base64 photography),
 * and this module sanitizes and renders that SVG to a crisp PNG using shipped fonts.
 */

export const DESIGN_SIZES = {
  square: { width: 1080, height: 1080 },
  poster: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  banner: { width: 1500, height: 500 },
} as const;
export type DesignFormat = keyof typeof DESIGN_SIZES;

/** The typefaces the team can use, with a rough average character width (in em) so it can wrap lines itself. */
export const DESIGN_FONTS: Array<{ family: string; weights: string; role: string; charWidth: number }> = [
  { family: "Lora", weights: "400, 400 italic, 600, 700", role: "warm editorial book serif for refined headlines and body", charWidth: 0.5 },
  { family: "Playfair Display", weights: "400, 400 italic, 700", role: "high contrast luxury display serif", charWidth: 0.5 },
  { family: "DM Serif Display", weights: "400", role: "strong editorial display serif for primary headlines", charWidth: 0.48 },
  { family: "Inter", weights: "400, 600", role: "clean architectural sans for labels, body copy, and CTAs", charWidth: 0.53 },
  { family: "Bricolage Grotesque", weights: "400, 800", role: "bold modern studio grotesque", charWidth: 0.52 },
  { family: "Oswald", weights: "500, 700", role: "condensed tall sans for high-impact posters", charWidth: 0.42 },
  { family: "Archivo Black", weights: "400 (heavy)", role: "loud geometric display sans for Swiss statements", charWidth: 0.66 },
  { family: "Caveat", weights: "500, 700", role: "handwriting, only for brief editorial margin annotations", charWidth: 0.38 },
];

const FONT_DIR = path.join(process.cwd(), "src", "server", "media", "fonts");

function fontFiles(): string[] {
  try {
    return fs
      .readdirSync(FONT_DIR)
      .filter((f) => f.endsWith(".ttf"))
      .map((f) => path.join(FONT_DIR, f));
  } catch {
    return [];
  }
}

/** Pulls the SVG out of a model reply and strictly enforces ZERO gradients, zero scripts, and safe sizing. */
export function cleanSvg(raw: string, format: DesignFormat): string | null {
  const match = raw.match(/<svg[\s\S]*<\/svg>/i);
  if (!match) return null;
  const { width, height } = DESIGN_SIZES[format];
  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    // STRICT ZERO-GRADIENT & ZERO-GLOW ENFORCEMENT
    .replace(/<linearGradient[\s\S]*?<\/linearGradient>/gi, "")
    .replace(/<radialGradient[\s\S]*?<\/radialGradient>/gi, "")
    .replace(/<filter[\s\S]*?<\/filter>/gi, "")
    .replace(/\bfilter\s*=\s*["'][^"']*["']/gi, "")
    .replace(/\bfill\s*=\s*["']url\(#[^"']*grad[^"']*\)["']/gi, 'fill="#18181b"')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    // Only embedded base64 data images; no external unverified URLs fetched at render time
    .replace(/<image\b[^>]*(?:xlink:)?href\s*=\s*["'](?!data:image\/)[^"']*["'][^>]*\/?>/gi, "")
    .replace(/(?:xlink:)?href\s*=\s*["']https?:[^"']*["']/gi, "")
    .replace(/@import[^;]*;/gi, "");

  // Normalize root SVG canvas dimensions to the exact target format.
  svg = svg.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    const kept = String(attrs)
      .replace(/\s(width|height|viewBox|xmlns|xmlns:xlink)\s*=\s*("[^"]*"|'[^']*')/gi, "")
      .trim();
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"${kept ? ` ${kept}` : ""}>`;
  });
  // Allow larger SVG length when an embedded base64 photo data URI is present (up to 650 KB)
  return svg.length > 200 && svg.length < 650_000 ? svg : null;
}

/** SVG to PNG. Throws if the drawing cannot be rendered, so callers can fall back. */
export async function renderSvg(svg: string): Promise<Buffer> {
  const { Resvg } = await import("@resvg/resvg-js");
  const resvg = new Resvg(svg, {
    font: { fontFiles: fontFiles(), loadSystemFonts: false, defaultFontFamily: "Inter" },
    background: "#ffffff",
  });
  const png = resvg.render().asPng();
  return Buffer.from(png);
}
