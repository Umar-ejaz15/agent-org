import crypto from "node:crypto";
import type { OpenRouterCompletionResult } from "@/server/ai/model-router";
import { searchVerifiedImages, type CompanyToolKeys, type VerifiedImage } from "@/server/tools/web-tools";
import type { Company } from "@/types/domain";

/**
 * Studio-grade website engineering pipeline:
 * 1. Consumes Research + Copywriting handoffs to plan structure & photography needs
 * 2. Sources & HTTP-verifies real photography (Google Images/Pexels/Unsplash/Openverse)
 * 3. Architects a strict ZERO-GRADIENT flat design system (solid surfaces, crisp borders, editorial type)
 * 4. Builds responsive sections in parallel with real <img> photography and verified copy
 * 5. Assembles & runs deterministic zero-gradient + image integrity sanitization before QA Engineering
 */

type Run = (
  task: string,
  maxTokens: number,
  sandbox: () => string,
  temperature?: number,
  extra?: { think?: boolean; deep?: boolean; images?: string[] }
) => Promise<OpenRouterCompletionResult>;

/** Visual directions — EVERY direction uses flat solid surfaces and ZERO gradients. */
export const SITE_DIRECTIONS = [
  {
    id: "editorial",
    name: "Editorial magazine",
    fonts: ["Fraunces", "Inter"],
    notes: "warm off-white paper canvas, crisp 1px rules, large high-contrast serif headlines, editorial photography framed cleanly in rectangles, asymmetric two-column grids, generous whitespace, zero gradients",
  },
  {
    id: "swiss",
    name: "Swiss grid",
    fonts: ["Inter Tight", "Inter"],
    notes: "strict 12-column grid, stark white and deep charcoal solid blocks, bold flush-left grotesque headlines, crisp photography with sharp 2px corners, big tabular numerals, zero gradients",
  },
  {
    id: "architectural-light",
    name: "Architectural light",
    fonts: ["Instrument Serif", "Inter"],
    notes: "clean white canvas alternating with solid warm stone (#f4f3ef) bands, crisp 1px borders, italic serif emphasis words, high-res photography in rounded 12px frames, solid high-contrast buttons, zero gradients",
  },
  {
    id: "dark-luxe",
    name: "Dark studio monochrome",
    fonts: ["Cormorant Garamond", "Manrope"],
    notes: "solid deep charcoal (#111113) background, solid elevated charcoal (#1a1a1e) cards, 1px subtle light borders, warm solid accent button, moody full-bleed photography, refined serif display, zero gradients or glows",
  },
  {
    id: "bold-brutal",
    name: "Bold modern print",
    fonts: ["Archivo Black", "Inter"],
    notes: "crisp solid cream ground, 2px solid black framing around photography and feature blocks, flat solid accent strips, heavy display type, high energy without any gradients",
  },
  {
    id: "organic",
    name: "Warm craft studio",
    fonts: ["DM Serif Display", "DM Sans"],
    notes: "earthy solid linen and forest/terracotta accents, full-width editorial photos with solid caption bars, generous vertical breathing room, warm human typography, zero gradients",
  },
  {
    id: "tech",
    name: "Precise engineering",
    fonts: ["Space Grotesk", "IBM Plex Sans"],
    notes: "crisp light grey (#f7f7f8) canvas, pure white bordered cards, monospaced section labels, structured data tables and framed product/team photography, sharp precision, zero gradients",
  },
  {
    id: "minimal-mono",
    name: "Minimal monochrome",
    fonts: ["Instrument Serif", "Inter"],
    notes: "restraint everywhere: pure white, deep ink, one solid brand accent reserved for primary actions, museum-like photography framing, wide margins, zero gradients",
  },
] as const;

const HERO_LAYOUTS = [
  "split-photo: crisp headline, subcopy and CTA on the left (55%), a tall high-resolution framed photograph on the right (45%)",
  "editorial-wide: bold headline and CTA block above, followed by a wide 16:9 architectural photograph spanning the full container",
  "asymmetric-grid: headline offset left with short intro, paired with a structured 2-photo visual grid on the right",
  "solid-band-split: clean top band with oversized headline and primary action, anchored by a crisp full-bleed framed photo below",
];

export interface SitePlan {
  understood?: string;
  siteType?: string;
  title?: string;
  description?: string;
  imageQueries?: string[];
  palette?: Record<string, string>;
  sections?: Array<{ id?: string; kind?: string; title?: string; purpose?: string; notes?: string; useImageIndex?: number }>;
  nav?: string[];
  primaryCta?: string;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30) || "part";

function pickDirection(seed: string, avoid: string[]) {
  const pool = SITE_DIRECTIONS.filter((d) => !avoid.includes(d.id));
  const list = pool.length ? pool : SITE_DIRECTIONS;
  const n = crypto.createHash("sha256").update(seed).digest().readUInt32BE(0);
  return { direction: list[n % list.length], hero: HERO_LAYOUTS[(n >> 8) % HERO_LAYOUTS.length] };
}

/** Deterministic zero-gradient enforcer for HTML & CSS. Returns sanitized output and number of gradients removed. */
export function stripCssGradients(code: string): { html: string; gradientsRemoved: number } {
  let count = 0;
  const gradientRe = /(?:repeating-)?(?:linear|radial|conic)-gradient\s*\((?:[^()]*|\([^()]*\))*\)/gi;

  // Replace gradient values inside background / background-image declarations cleanly with solid colors
  let out = code.replace(
    /(background(?:-image)?\s*:\s*)([^;}"']*?(?:repeating-)?(?:linear|radial|conic)-gradient\s*\((?:[^()]*|\([^()]*\))*\)[^;}"']*)/gi,
    (_m, prop: string, val: string) => {
      const matches = val.match(gradientRe);
      count += matches ? matches.length : 1;
      // Extract the first valid hex color inside the gradient if present, else use var(--surface)
      const hex = val.match(/#[0-9a-f]{3,8}\b/i)?.[0];
      if (prop.toLowerCase().startsWith("background-image")) {
        return `background-image: none; background-color: ${hex || "var(--surface, #f4f4f6)"}`;
      }
      return `background: ${hex || "var(--surface, #f4f4f6)"}`;
    }
  );

  // Catch any remaining gradient tokens (e.g. border-image or shorthand edge cases)
  out = out.replace(gradientRe, (m) => {
    count++;
    const hex = m.match(/#[0-9a-f]{3,8}\b/i)?.[0];
    return hex || "#f4f4f6";
  });

  return { html: out, gradientsRemoved: count };
}

const RULES = [
  `- STRICT ZERO-GRADIENT RULE: NEVER use linear-gradient, radial-gradient, conic-gradient, or glow shadows anywhere in CSS or inline styles. Use solid flat backgrounds, subtle alternating solid section bands, and crisp 1px solid borders.`,
  `- REAL PHOTOGRAPHY REQUIRED: Use ONLY the verified HTTPS image URLs listed in VERIFIED PHOTOGRAPHY below. Render them with real <img src="..." alt="..." class="photo"> tags using object-fit: cover and clean aspect ratios. NEVER invent image URLs and NEVER draw gradient placeholder boxes instead of real images.`,
  `- Never use em dashes or en dashes in the copy.`,
  `- Never invent testimonials, reviews, customer names, ratings, prices, discount figures, statistics, awards or press. Where the owner has not given them, use a clearly marked placeholder such as [price] or omit that section.`,
  `- Accessible: real semantic headings in order, meaningful alt text on every <img>, visible focus styles, contrast at least 4.5:1, responsive down to 360px.`,
].join("\n");

function grab(raw: string, tag: "css" | "html"): string {
  const fenced = raw.match(new RegExp("```" + tag + "\\s*([\\s\\S]*?)```", "i"));
  return (fenced ? fenced[1] : "").trim();
}

/** Builds a complete studio-grade website with verified real photography and strictly zero gradients. */
export async function buildWebsite(params: {
  run: Run;
  company: Company;
  objective: string;
  seed: string;
  avoidDirections: string[];
  hasReferences: boolean;
  toolKeys: CompanyToolKeys;
  report: (markdown: string) => void;
}): Promise<{
  html: string;
  direction: string;
  sections: string[];
  imagesUsed: Array<{ url: string; alt: string; source: string }>;
  gradientsStripped: number;
  completion: OpenRouterCompletionResult;
} | null> {
  const { run, company, objective, report, toolKeys } = params;
  const started = Date.now();
  const calls: OpenRouterCompletionResult[] = [];
  const { direction, hero } = pickDirection(params.seed, params.avoidDirections);
  const stages = [
    "Planning site architecture & photography queries",
    "Sourcing & verifying real high-res photography",
    "Creating flat zero-gradient design system, nav & footer",
    "Building every responsive section with real copy & images",
    "Assembling & sanitizing zero-gradient production HTML",
  ];
  let notes: string[] = [];
  const show = (at: number, extra?: string[]) => {
    if (extra) notes = extra;
    report(
      [
        `### Building your website`,
        ...stages.map((label, i) => `${i + 1}. ${label}${i < at ? " (done)" : i === at ? " (in progress)" : ""}`),
        ...(notes.length ? ["", ...notes] : []),
      ].join("\n")
    );
  };

  // 1. Plan architecture + real photography queries
  show(0, [`**Visual direction:** ${direction.name} (flat surfaces, zero gradients)`]);
  const planCall = await run(
    [
      `TASK: Plan a complete, agency-grade website using the Research and Copywriting handoffs above.`,
      `VISUAL DIRECTION: ${direction.name}. ${direction.notes}. Headline font "${direction.fonts[0]}", body font "${direction.fonts[1]}". Hero layout: ${hero}.`,
      `Choose 7 to 10 high-impact sections (e.g., hero, highlights/capabilities, problem-solution, products/services showcase, how-it-works process, about/craft story, FAQ, contact form, final CTA). Do NOT list the footer.`,
      `Also provide 3 to 4 clean English photography search queries ("imageQueries") to fetch REAL high-resolution photos matching ${company.name} (${company.industry}) and this request (for example: "specialty coffee pour over barista", "minimalist modern software office team").`,
      `Palette: solid flat hex colors ONLY (zero gradients) suited to the direction and brand (${company.brandColor}, ${company.accentColor}) with >= 4.5:1 contrast.`,
      params.hasReferences ? `The owner attached reference images: match their composition, spacing, and visual mood.` : "",
      `Return ONLY JSON: {"understood": "clear 1-sentence summary", "siteType": "", "title": "page title", "description": "meta description, max 155 chars", "imageQueries": ["query 1", "query 2", "query 3"], "palette": {"bg": "#", "surface": "#", "ink": "#", "muted": "#", "accent": "#", "accent2": "#", "line": "#"}, "nav": ["4 or 5 short labels"], "primaryCta": "button label", "sections": [{"id": "short-id", "kind": "hero", "title": "heading", "purpose": "visitor outcome", "notes": "copy & visual layout details", "useImageIndex": 0}]}`,
    ]
      .filter(Boolean)
      .join("\n"),
    2600,
    () => "{}",
    0.6,
    { think: true, deep: true }
  );
  calls.push(planCall);
  const plan = parseJson<SitePlan>(planCall.content) ?? {};
  const sections = (plan.sections ?? [])
    .filter((s) => s && (s.title || s.kind))
    .slice(0, 10)
    .map((s, i) => ({ ...s, id: `s-${slug(s.id || s.kind || `part-${i + 1}`)}`.slice(0, 32) }));
  const seen = new Set<string>();
  for (const s of sections) {
    while (seen.has(s.id)) s.id = `${s.id}-2`;
    seen.add(s.id);
  }
  if (sections.length < 4) return null;

  // 2. Source & HTTP-verify real photography
  show(1, [
    `**Visual direction:** ${direction.name}`,
    plan.understood ? `**Scope:** ${plan.understood}` : "",
    `Searching & verifying real photography for ${company.name}...`,
  ].filter(Boolean));

  const fallbackQueries = [
    `${company.industry} ${company.products[0] || company.name}`.replace(/[^\w\s]/g, " ").trim(),
    `${company.industry} modern workspace studio`.replace(/[^\w\s]/g, " ").trim(),
    `${objective.slice(0, 40)} photography`.replace(/[^\w\s]/g, " ").trim(),
  ];
  const queries = Array.isArray(plan.imageQueries) && plan.imageQueries.length ? plan.imageQueries : fallbackQueries;
  const verifiedImages: VerifiedImage[] = await searchVerifiedImages([...queries, ...fallbackQueries], toolKeys, 5);

  const photoManifest = verifiedImages.length
    ? [
        `VERIFIED PHOTOGRAPHY (100% HTTP-verified real HTTPS images — USE THESE EXACT URLs in <img> tags with object-fit: cover and descriptive alt text; NEVER invent other URLs):`,
        ...verifiedImages.map(
          (im, idx) =>
            `- Image [${idx}]: url="${im.url}" | alt="${im.alt}" | dimensions=${im.width}x${im.height} | source=${im.source}`
        ),
      ].join("\n")
    : `No external images returned for this query; use clean solid architectural typography, hairline dividers, and structured HTML data layouts (strictly zero gradients).`;

  const palette = plan.palette ?? {};
  show(2, [
    `**Visual direction:** ${direction.name} (zero gradients)`,
    `**Verified real photos found:** ${verifiedImages.length}`,
    `**Sections:** ${sections.map((s) => s.title || s.kind).join(", ")}`,
  ]);

  const brief = JSON.stringify({
    understood: plan.understood,
    siteType: plan.siteType,
    direction: `${direction.name}: ${direction.notes}`,
    fonts: { headline: direction.fonts[0], text: direction.fonts[1] },
    palette,
    nav: plan.nav,
    primaryCta: plan.primaryCta,
    sections: sections.map((s) => ({ id: s.id, kind: s.kind, title: s.title })),
  });

  // 3. Flat zero-gradient design system, nav & footer
  const foundationCall = await run(
    [
      `SITE BRIEF:\n${brief}`,
      photoManifest,
      `TASK: Write the flat, zero-gradient CSS design system and shared <header> and <footer>.`,
      `1. CSS: :root variables for the solid palette, fonts ("${direction.fonts[0]}" for headings, "${direction.fonts[1]}" for text, system fallbacks), fluid clamp() type scale, spacing scale, crisp 1px borders, clean reset, .container (max-width: 1180px; margin: 0 auto; padding: 0 24px), .section (generous vertical padding), .photo-frame (overflow: hidden; border: 1px solid var(--line); border-radius: 10px; background: var(--surface)), .photo (width: 100%; height: 100%; object-fit: cover; display: block), solid buttons (.btn, .btn-primary, .btn-secondary — NO gradients!), .card (solid background + 1px border), .grid helpers, form fields, visible focus styles, .reveal entrance, and responsive mobile nav (.nav-toggle, .nav[data-open]).`,
      `2. HTML for <header>: clean sticky navigation bar with solid background, brand mark "${company.name}", links to #${sections.map((s) => s.id).slice(1, 6).join(", #")}, primary CTA button, and .nav-toggle mobile button.`,
      `3. HTML for <footer>: solid background band, company name, 1-line mission, section links, contact line, copyright with [year].`,
      RULES,
      `Return exactly three fenced blocks in this order: \`\`\`css, \`\`\`html (header), \`\`\`html (footer).`,
    ].join("\n\n"),
    5200,
    () => "",
    0.45
  );
  calls.push(foundationCall);
  const blocks = [...foundationCall.content.matchAll(/```(css|html)\s*([\s\S]*?)```/gi)].map((m) => ({
    tag: m[1].toLowerCase(),
    body: m[2].trim(),
  }));
  const baseCss = blocks.find((b) => b.tag === "css")?.body ?? "";
  const htmlBlocks = blocks.filter((b) => b.tag === "html").map((b) => b.body);
  const header = htmlBlocks.find((h) => /<header|<nav/i.test(h)) ?? htmlBlocks[0] ?? "";
  const footer = htmlBlocks.find((h) => /<footer/i.test(h)) ?? htmlBlocks[1] ?? "";
  if (!baseCss || !header) return null;
  show(3);

  // 4. Build every section in parallel with real verified photography + copywriting handoff
  const builtSections = await Promise.all(
    sections.map(async (s, i) => {
      try {
        const assignedImg =
          verifiedImages.length > 0
            ? verifiedImages[
                typeof s.useImageIndex === "number" && s.useImageIndex >= 0 && s.useImageIndex < verifiedImages.length
                  ? s.useImageIndex
                  : i % verifiedImages.length
              ]
            : null;
        const shouldUsePhoto =
          assignedImg &&
          (i === 0 ||
            i === 2 ||
            i === 4 ||
            /hero|about|story|offer|product|service|showcase|gallery|craft|feature/i.test(`${s.kind} ${s.title}`));

        const call = await run(
          [
            `SITE BRIEF:\n${brief}`,
            `DESIGN SYSTEM CSS:\n\`\`\`css\n${baseCss.slice(0, 9000)}\n\`\`\``,
            photoManifest,
            `TASK: Build section ${i + 1} of ${sections.length}: ${JSON.stringify(s)}.`,
            `- Write <section id="${s.id}" data-part="${s.id}" class="section ..."> with .container inside. ${i === 0 ? `HERO SECTION (${hero}): use <h1> and prominently feature Image [0] (${verifiedImages[0]?.url || ""}) in a crisp framed .photo-frame with aspect-ratio and object-fit: cover!` : "Use <h2> for the heading."}`,
            shouldUsePhoto && i > 0
              ? `- VISUAL REQUIREMENT: Include real photography using Image url="${assignedImg.url}" (alt="${assignedImg.alt}") inside a crisp .photo-frame with clean aspect-ratio and object-fit: cover. Do NOT use an empty placeholder or gradient box.`
              : `- Vary layout cleanly (ruled feature list, 2-column split, crisp bordered grid, structured comparison, or bold editorial band) using ONLY solid backgrounds and 1px borders.`,
            `- Use the sharp, specific conversion copy from the Copywriting handoff for ${company.name}. Zero lorem ipsum, zero filler.`,
            `- Scope any section-specific CSS under #${s.id}. Responsive down to 360px.`,
            `- Add class="reveal" to major blocks.`,
            s.kind === "contact form" || /contact/i.test(`${s.kind} ${s.title}`)
              ? `- Include an accessible <form action="#" method="post"> with proper <label> elements and a solid submit button.`
              : "",
            RULES,
            `Return exactly two fenced blocks: \`\`\`html (the section) then \`\`\`css (scoped CSS, may be empty).`,
          ]
            .filter(Boolean)
            .join("\n\n"),
          3800,
          () => "",
          0.65
        );
        calls.push(call);
        const html = grab(call.content, "html");
        if (!/<section/i.test(html)) return null;
        return {
          id: s.id,
          title: s.title || s.kind || s.id,
          html: html.replace(/<section\b(?![^>]*data-part)/i, `<section data-part="${s.id}"`),
          css: grab(call.content, "css"),
        };
      } catch (error) {
        console.error("[website] section build failed:", error);
        return null;
      }
    })
  );
  const parts = builtSections.filter((p): p is NonNullable<typeof p> => Boolean(p));
  if (parts.length < 3) return null;
  show(4, [
    `**Visual direction:** ${direction.name}`,
    `${parts.length} of ${sections.length} sections built with ${verifiedImages.length} verified real photos. Running zero-gradient sanitization.`,
  ]);

  // 5. Assemble & strictly strip ANY CSS gradients
  const rawHtml = assemble({
    title: plan.title || company.name,
    description: plan.description || company.tagline,
    fonts: [...direction.fonts],
    baseCss,
    header,
    footer,
    sections: parts,
    direction: direction.id,
  });

  const { html: cleanHtml, gradientsRemoved } = stripCssGradients(rawHtml);

  const last = calls[calls.length - 1];
  return {
    html: cleanHtml,
    direction: direction.id,
    sections: parts.map((p) => p.title),
    imagesUsed: verifiedImages.map((im) => ({ url: im.url, alt: im.alt, source: im.source })),
    gradientsStripped: gradientsRemoved,
    completion: {
      ...last,
      tokensUsed: calls.reduce((n, c) => n + c.tokensUsed, 0),
      costUsd: calls.reduce((n, c) => n + c.costUsd, 0),
      durationMs: Date.now() - started,
      executionMode: calls.some((c) => c.executionMode === "live_openrouter") ? "live_openrouter" : last.executionMode,
    },
  };
}

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function assemble(p: {
  title: string;
  description: string;
  fonts: string[];
  baseCss: string;
  header: string;
  footer: string;
  sections: Array<{ id: string; html: string; css: string }>;
  direction: string;
}) {
  const families = [...new Set(p.fonts)]
    .map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400`)
    .join("&");
  const sectionCss = p.sections
    .map((s) => (s.css ? `/* ${s.id} */\n${s.css}` : ""))
    .filter(Boolean)
    .join("\n\n");
  return `<!DOCTYPE html>
<html lang="en" data-direction="${p.direction}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeAttr(p.title)}</title>
<meta name="description" content="${escapeAttr(p.description)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families}&display=swap">
<style>
${p.baseCss}

html { scroll-behavior: smooth; }
img, svg { max-width: 100%; height: auto; }
img.photo, .photo-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
.reveal { opacity: 0; transform: translateY(12px); transition: opacity .5s ease, transform .5s ease; }
.reveal.is-in { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } .reveal { opacity: 1; transform: none; transition: none; } }

${sectionCss}
</style>
</head>
<body>
${p.header}
<main>
${p.sections.map((s) => s.html).join("\n\n")}
</main>
${p.footer.replace(/\[year\]/g, String(new Date().getFullYear()))}
<script>
(function () {
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.querySelector('.nav') || document.querySelector('header nav');
  if (toggle && nav) {
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', function () {
      var open = nav.getAttribute('data-open') === 'true';
      nav.setAttribute('data-open', String(!open));
      toggle.setAttribute('aria-expanded', String(!open));
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { nav.setAttribute('data-open', 'false'); toggle.setAttribute('aria-expanded', 'false'); });
    });
  }
  var items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('is-in'); }); return; }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { threshold: 0.1 });
  items.forEach(function (el) { io.observe(el); });
  document.querySelectorAll('form[action="#"]').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); var b = f.querySelector('[type=submit]'); if (b) b.textContent = 'Thanks, we will be in touch'; });
  });
})();
</script>
</body>
</html>`;
}

/** Section-by-section website revision preserving flat zero-gradient rule. */
export async function reviseWebsite(params: {
  html: string;
  call: (prompt: string, maxTokens: number, sandbox: () => string) => Promise<OpenRouterCompletionResult>;
}): Promise<{ html: string; completion: OpenRouterCompletionResult } | null> {
  const { html, call } = params;
  const ids = [...html.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]);
  if (!ids.length) return null;
  const r = await call(
    [
      `Here is the current website. Its sections have data-part ids: ${ids.join(", ")}. Header and footer are "header" and "footer".`,
      `\`\`\`html\n${html.slice(0, 90000)}\n\`\`\``,
      `TASK: Apply the owner's feedback. Return ONLY the changed parts:`,
      `<<<PART id>>>`,
      `(complete new HTML for that section, header or footer)`,
      `<<<END>>>`,
      `To add CSS, add <<<CSS>>> ... <<<END>>> scoped to the section id.`,
      `STRICT RULES: ZERO CSS gradients (no linear-gradient, radial-gradient, conic-gradient). Preserve existing real <img> tags unless asked to replace them. Never use em dashes. Never invent reviews, prices, or statistics.`,
    ].join("\n"),
    9000,
    () => ""
  );
  let out = html;
  let changed = 0;
  for (const m of r.content.matchAll(/<<<PART\s+([\w-]+)(?:\s+after=([\w-]+))?>>>\s*([\s\S]*?)<<<END>>>/g)) {
    const [, id, after, body] = m;
    const part = body.replace(/^```html\s*|```\s*$/g, "").trim();
    if (!part) continue;
    if (id === "header" || id === "footer") {
      const re = id === "header" ? /<header[\s\S]*?<\/header>/i : /<footer[\s\S]*?<\/footer>/i;
      if (re.test(out)) {
        out = out.replace(re, part);
        changed++;
      }
      continue;
    }
    const re = new RegExp(`<section[^>]*data-part="${id}"[\\s\\S]*?<\\/section>`, "i");
    if (re.test(out)) {
      out = out.replace(re, part);
      changed++;
    } else {
      const anchor = after ? new RegExp(`(<section[^>]*data-part="${after}"[\\s\\S]*?<\\/section>)`, "i") : null;
      out = anchor && anchor.test(out) ? out.replace(anchor, `$1\n\n${part}`) : out.replace(/<\/main>/i, `${part}\n</main>`);
      changed++;
    }
  }
  for (const m of r.content.matchAll(/<<<CSS>>>\s*([\s\S]*?)<<<END>>>/g)) {
    out = out.replace(/<\/style>/i, `\n/* changes */\n${m[1].replace(/^```css\s*|```\s*$/g, "").trim()}\n</style>`);
    changed++;
  }
  if (!changed) return null;
  const sanitized = stripCssGradients(out);
  return { html: sanitized.html, completion: r };
}

function parseJson<T>(raw: string): T | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const text = fenced ? fenced[1] : raw;
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a === -1 || b <= a) return null;
  try {
    return JSON.parse(text.slice(a, b + 1)) as T;
  } catch {
    return null;
  }
}
