import path from "node:path";
import fs from "node:fs";

/**
 * Designs composed by the Design team itself. The team writes a complete SVG for every option
 * (its own layout, type, drawing and colour), and this file turns that SVG into a PNG.
 * Nothing here is a template: it only renders what the team drew, safely, with the fonts we ship.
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
  { family: "Lora", weights: "400, 400 italic, 600, 700", role: "warm book serif for headlines and body", charWidth: 0.5 },
  { family: "Playfair Display", weights: "400, 400 italic, 700", role: "high contrast display serif, elegant", charWidth: 0.5 },
  { family: "DM Serif Display", weights: "400", role: "heavy display serif for big headlines", charWidth: 0.48 },
  { family: "Inter", weights: "400, 600", role: "clean sans for small text, labels and buttons", charWidth: 0.53 },
  { family: "Bricolage Grotesque", weights: "400, 800", role: "characterful grotesque, bold and modern", charWidth: 0.52 },
  { family: "Oswald", weights: "500, 700", role: "condensed sans for tall, punchy headlines", charWidth: 0.42 },
  { family: "Archivo Black", weights: "400 (looks black)", role: "very heavy wide sans for loud statements", charWidth: 0.66 },
  { family: "Caveat", weights: "500, 700", role: "handwriting, only for short pen notes beside the drawing", charWidth: 0.38 },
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

/** Pulls the SVG out of a model reply and removes anything that is not drawing. */
export function cleanSvg(raw: string, format: DesignFormat): string | null {
  const match = raw.match(/<svg[\s\S]*<\/svg>/i);
  if (!match) return null;
  const { width, height } = DESIGN_SIZES[format];
  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    // Only embedded data images; nothing is fetched from the internet.
    .replace(/<image\b[^>]*(?:xlink:)?href\s*=\s*["'](?!data:)[^"']*["'][^>]*\/?>/gi, "")
    .replace(/(?:xlink:)?href\s*=\s*["']https?:[^"']*["']/gi, "")
    .replace(/@import[^;]*;/gi, "");
  // The canvas size is fixed by the format, whatever the model wrote.
  svg = svg.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    const kept = String(attrs)
      .replace(/\s(width|height|viewBox|xmlns|xmlns:xlink)\s*=\s*("[^"]*"|'[^']*')/gi, "")
      .trim();
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"${kept ? ` ${kept}` : ""}>`;
  });
  return svg.length > 200 && svg.length < 120_000 ? svg : null;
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
