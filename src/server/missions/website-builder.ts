import crypto from "node:crypto";
import type { OpenRouterCompletionResult } from "@/server/ai/model-router";
import type { Company } from "@/types/domain";

/**
 * The Engineering team's website process. A full site is built like a studio would:
 * plan the site and its sections, set up a design system, build every section in parallel on that
 * system, then assemble one self contained page. A different visual direction is chosen for every site,
 * never the one this company's last site used.
 */

type Run = (
  task: string,
  maxTokens: number,
  sandbox: () => string,
  temperature?: number,
  extra?: { think?: boolean; deep?: boolean; images?: string[] }
) => Promise<OpenRouterCompletionResult>;

/** Visual directions. Each is distinct enough that two sites never feel like the same template. */
export const SITE_DIRECTIONS = [
  { id: "editorial", name: "Editorial magazine", fonts: ["Fraunces", "Inter"], notes: "large high contrast serif headlines, narrow reading columns, thin rules between sections, asymmetric grid, plenty of white space, small caps never; a magazine feature, not an app" },
  { id: "swiss", name: "Swiss grid", fonts: ["Inter Tight", "Inter"], notes: "strict 12 column grid, very large tight sans headlines, flush left, numbers and data set big, black and white with one strong colour block, sharp corners" },
  { id: "soft-saas", name: "Soft and friendly", fonts: ["Plus Jakarta Sans", "Plus Jakarta Sans"], notes: "rounded 20px cards, soft pastel section backgrounds, pill buttons, gentle illustrations drawn in inline SVG, airy and approachable" },
  { id: "dark-luxe", name: "Dark premium", fonts: ["Cormorant Garamond", "Manrope"], notes: "deep near black background, warm metallic accent, elegant serif display, thin borders, slow and quiet, product shown like a jewel" },
  { id: "bold-brutal", name: "Bold and loud", fonts: ["Archivo Black", "Archivo"], notes: "huge heavy type, thick black borders, flat bright colour blocks, offset hard shadows allowed here, raw and confident, sticker like labels" },
  { id: "organic", name: "Warm and organic", fonts: ["DM Serif Display", "DM Sans"], notes: "earthy palette, curved section dividers drawn with SVG, hand drawn underlines, generous photography style colour fields, warm and human" },
  { id: "tech", name: "Precise tech", fonts: ["Space Grotesk", "IBM Plex Sans"], notes: "light grey canvas, crisp hairline borders, a subtle dot or line grid pattern, monospaced numbers, diagrams drawn in SVG, precise and calm" },
  { id: "playful", name: "Playful colour", fonts: ["Bricolage Grotesque", "Nunito Sans"], notes: "two bright complementary colours, rotated cards, wavy SVG shapes, big emoji free illustrations, energetic but readable" },
  { id: "minimal-mono", name: "Minimal monochrome", fonts: ["Instrument Serif", "Geist"], notes: "almost no colour, one accent used once per screen, huge margins, italic serif accents in headlines, product focus, restraint everywhere" },
  { id: "sky-light", name: "Light and airy", fonts: ["Inter", "Instrument Serif"], notes: "soft sky gradient behind the hero, floating pill navigation, glowing accent button, white cards with soft borders, italic serif accent words, big light numbers" },
] as const;

const HERO_LAYOUTS = [
  "split: headline and actions on the left, a large visual on the right",
  "centered: big centered headline, actions below, a wide visual strip underneath",
  "full bleed: a full width colour field with the headline set huge across it",
  "asymmetric: headline offset left, a tall visual overlapping the next section",
  "stacked: oversized headline filling the first screen, short intro and actions under a rule",
];

export interface SitePlan {
  understood?: string;
  siteType?: string;
  title?: string;
  description?: string;
  palette?: Record<string, string>;
  sections?: Array<{ id?: string; kind?: string; title?: string; purpose?: string; notes?: string }>;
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

const RULES = [
  `- Never use em dashes or en dashes in the copy.`,
  `- Never invent testimonials, reviews, customer names, ratings, prices, discount figures, statistics, awards or press. Where the owner has not given them, use a clearly marked placeholder such as [price] or [customer quote], or design the section so it does not need them.`,
  `- No external images or icon fonts. Visuals are inline SVG illustrations, CSS shapes and colour fields that suit the business (a cup, a leaf, a chart, a map line), drawn with care.`,
  `- Accessible: real headings in order, alt text on SVG with role="img" and aria-label, visible focus styles, contrast at least 4.5:1, works with keyboard.`,
].join("\n");

function grab(raw: string, tag: "css" | "html"): string {
  const fenced = raw.match(new RegExp("```" + tag + "\\s*([\\s\\S]*?)```", "i"));
  return (fenced ? fenced[1] : "").trim();
}

/** Builds a complete website. Reports progress so the owner can watch it happen. */
export async function buildWebsite(params: {
  run: Run;
  company: Company;
  objective: string;
  seed: string;
  avoidDirections: string[];
  hasReferences: boolean;
  report: (markdown: string) => void;
}): Promise<{ html: string; direction: string; sections: string[]; completion: OpenRouterCompletionResult } | null> {
  const { run, company, objective, report } = params;
  const started = Date.now();
  const calls: OpenRouterCompletionResult[] = [];
  const { direction, hero } = pickDirection(params.seed, params.avoidDirections);
  const stages = ["Planning the site and its sections", "Setting up the design system, navigation and footer", "Building every section", "Putting the site together"];
  let notes: string[] = [];
  const show = (at: number, extra?: string[]) => {
    if (extra) notes = extra;
    report(
      [
        `### Building your website`,
        ...stages.map((label, i) => `${i + 1}. ${label}${i < at ? ", done" : i === at ? " now" : ""}`),
        ...(notes.length ? ["", ...notes] : []),
      ].join("\n")
    );
  };

  // 1. Plan.
  show(0, [`**Visual direction:** ${direction.name}`]);
  const planCall = await run(
    [
      `TASK: Plan a complete, professional website for this request, like a senior web designer and copywriter together.`,
      `First understand the request: fix spelling mistakes, read dates as the occasions they are, and decide what kind of site this is (a company site, a landing page for an offer, a campaign page, a portfolio, an event page).`,
      `VISUAL DIRECTION (decided for you, make it yours): ${direction.name}. ${direction.notes}. Headline font "${direction.fonts[0]}", text font "${direction.fonts[1]}". Hero layout: ${hero}.`,
      `Choose 9 to 12 sections that a real site of this kind needs, in a sensible order. Pick from: hero, trust bar or highlights, problem, offer or products, features or services, how it works, story or about, process or craft, comparison, pricing (only with placeholders unless prices were given), gallery made of SVG art, FAQ, newsletter, contact form, final call to action. The footer is built separately; do not list it.`,
      `Palette: hex colours that suit both the direction and the brand (brand colour ${company.brandColor}, accent ${company.accentColor}). Readable contrast.`,
      params.hasReferences ? `The owner attached reference images: borrow their layout ideas, mood and spacing.` : "",
      `Return ONLY JSON: {"understood": "the request in one clear sentence", "siteType": "", "title": "page title", "description": "meta description, max 155 characters", "palette": {"bg": "#", "surface": "#", "ink": "#", "muted": "#", "accent": "#", "accent2": "#", "line": "#"}, "nav": ["4 or 5 short labels"], "primaryCta": "button label", "sections": [{"id": "short-id", "kind": "hero", "title": "working heading", "purpose": "what this section must do for the visitor", "notes": "the content to put in it, specific to this business and request"}]}`,
    ]
      .filter(Boolean)
      .join("\n"),
    2600,
    () => "{}",
    0.7,
    { think: true, deep: true }
  );
  calls.push(planCall);
  const plan = parseJson<SitePlan>(planCall.content) ?? {};
  const sections = (plan.sections ?? [])
    .filter((s) => s && (s.title || s.kind))
    .slice(0, 12)
    .map((s, i) => ({ ...s, id: `s-${slug(s.id || s.kind || `part-${i + 1}`)}`.slice(0, 32) }));
  const seen = new Set<string>();
  for (const s of sections) {
    while (seen.has(s.id)) s.id = `${s.id}-2`;
    seen.add(s.id);
  }
  if (sections.length < 4) return null;
  const palette = plan.palette ?? {};
  show(1, [
    `**Visual direction:** ${direction.name}`,
    plan.understood ? `**Your request, as understood:** ${plan.understood}` : "",
    `**Sections:** ${sections.map((s) => s.title || s.kind).join(", ")}`,
  ].filter(Boolean));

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

  // 2. Design system, navigation and footer.
  const foundationCall = await run(
    [
      `SITE BRIEF:\n${brief}`,
      `TASK: Write the design system and the shared parts of this website.`,
      `1. CSS: :root variables for the palette, fonts ("${direction.fonts[0]}" for headings, "${direction.fonts[1]}" for text, with system fallbacks), a fluid type scale with clamp(), spacing scale, radius, a reset, base styles for body, headings, links, .container (max width and padding), .section (vertical rhythm), .eyebrow if the direction uses one, buttons (.btn, .btn-primary, .btn-secondary), .card, .grid helpers, form fields, focus styles, a .reveal class for gentle entrance, and @media (prefers-reduced-motion) that turns motion off. Include the navigation and footer styles, with a mobile menu that opens with a button (.nav-toggle, .nav[data-open]).`,
      `2. HTML for the navigation: logo text "${company.name}", links to #${sections.map((s) => s.id).slice(1, 6).join(", #")} using the nav labels, the primary button, and a .nav-toggle button for phones.`,
      `3. HTML for the footer: company name, one line about it, links, a contact placeholder, copyright with the current year written as [year].`,
      `The look must clearly follow the direction "${direction.name}". ${RULES}`,
      `Return exactly three fenced blocks in this order: \`\`\`css (the design system), \`\`\`html (the <header> with navigation), \`\`\`html (the <footer>).`,
    ].join("\n\n"),
    5200,
    () => "",
    0.5
  );
  calls.push(foundationCall);
  const blocks = [...foundationCall.content.matchAll(/```(css|html)\s*([\s\S]*?)```/gi)].map((m) => ({ tag: m[1].toLowerCase(), body: m[2].trim() }));
  const baseCss = blocks.find((b) => b.tag === "css")?.body ?? "";
  const htmlBlocks = blocks.filter((b) => b.tag === "html").map((b) => b.body);
  const header = htmlBlocks.find((h) => /<header|<nav/i.test(h)) ?? htmlBlocks[0] ?? "";
  const footer = htmlBlocks.find((h) => /<footer/i.test(h)) ?? htmlBlocks[1] ?? "";
  if (!baseCss || !header) return null;
  show(2);

  // 3. Every section in parallel, on the shared design system.
  const builtSections = await Promise.all(
    sections.map(async (s, i) => {
      try {
        const call = await run(
          [
            `SITE BRIEF:\n${brief}`,
            `THE DESIGN SYSTEM YOU MUST USE (variables and classes):\n\`\`\`css\n${baseCss.slice(0, 9000)}\n\`\`\``,
            `TASK: Build section ${i + 1} of ${sections.length}: ${JSON.stringify(s)}.`,
            `- Write it as <section id="${s.id}" data-part="${s.id}" class="section ..."> with a container inside. ${i === 0 ? `This is the hero: ${hero}. Use an <h1>.` : "Use an <h2> for its heading."}`,
            `- Real, specific copy for ${company.name} about the request. Concise, confident, useful. Not generic.`,
            `- Use the design system classes and variables. Put any extra CSS for this section in a css block, every selector starting with #${s.id} so nothing leaks into other sections. Responsive down to 360px wide.`,
            `- Make this section visually distinct from a plain stack of cards: vary the layout (split, offset, list with rules, large numbers, illustration beside text), in the spirit of "${direction.name}".`,
            `- Add class="reveal" to blocks that should fade in.`,
            s.kind === "contact form" || /contact/i.test(`${s.kind} ${s.title}`) ? `- The form uses <form action="#" method="post"> with labelled fields and a submit button; it is a placeholder until the owner connects a form service.` : "",
            RULES,
            `Return exactly two fenced blocks: \`\`\`html (the section) then \`\`\`css (its scoped CSS, may be empty).`,
          ]
            .filter(Boolean)
            .join("\n\n"),
          3800,
          () => "",
          0.75
        );
        calls.push(call);
        const html = grab(call.content, "html");
        if (!/<section/i.test(html)) return null;
        return { id: s.id, title: s.title || s.kind || s.id, html: html.replace(/<section\b(?![^>]*data-part)/i, `<section data-part="${s.id}"`), css: grab(call.content, "css") };
      } catch (error) {
        console.error("[website] a section failed:", error);
        return null;
      }
    })
  );
  const parts = builtSections.filter((p): p is NonNullable<typeof p> => Boolean(p));
  if (parts.length < 3) return null;
  show(3, [`**Visual direction:** ${direction.name}`, `${parts.length} of ${sections.length} sections built. Putting the site together.`]);

  // 4. Assemble.
  const html = assemble({
    title: plan.title || company.name,
    description: plan.description || company.tagline,
    fonts: [...direction.fonts],
    baseCss,
    header,
    footer,
    sections: parts,
    direction: direction.id,
  });

  const last = calls[calls.length - 1];
  return {
    html,
    direction: direction.id,
    sections: parts.map((p) => p.title),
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
  const families = [...new Set(p.fonts)].map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400`).join("&");
  const sectionCss = p.sections.map((s) => (s.css ? `/* ${s.id} */\n${s.css}` : "")).filter(Boolean).join("\n\n");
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
.reveal { opacity: 0; transform: translateY(14px); transition: opacity .6s ease, transform .6s ease; }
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
  }, { threshold: 0.12 });
  items.forEach(function (el) { io.observe(el); });
  document.querySelectorAll('form[action="#"]').forEach(function (f) {
    f.addEventListener('submit', function (e) { e.preventDefault(); var b = f.querySelector('[type=submit]'); if (b) b.textContent = 'Thanks, we will be in touch'; });
  });
})();
</script>
</body>
</html>`;
}

/**
 * Changes to a built site. The model returns only the sections it changes, so a large site is never
 * cut short by a length limit. Older sites without section markers are rewritten whole.
 */
export async function reviseWebsite(params: {
  html: string;
  call: (prompt: string, maxTokens: number, sandbox: () => string) => Promise<OpenRouterCompletionResult>;
}): Promise<{ html: string; completion: OpenRouterCompletionResult } | null> {
  const { html, call } = params;
  const ids = [...html.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]);
  if (!ids.length) return null;
  const r = await call(
    [
      `Here is the current website. Its sections are marked with data-part ids: ${ids.join(", ")}. The header and footer are "header" and "footer".`,
      `\`\`\`html\n${html.slice(0, 90000)}\n\`\`\``,
      `TASK: Apply the owner's feedback. Return ONLY the parts you change, each as:`,
      `<<<PART id>>>`,
      `(the complete new HTML of that section, header or footer)`,
      `<<<END>>>`,
      `To add a new section, use a new id and write it as <section id="s-newid" data-part="s-newid" class="section">; it is placed before the footer, or after the part named in <<<PART s-newid after=s-otherid>>>.`,
      `To add or change CSS, add <<<CSS>>> ... <<<END>>> with selectors scoped to the section id. Keep the existing design system. Never use em dashes. Never invent reviews, prices or statistics.`,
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
  return changed ? { html: out, completion: r } : null;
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
