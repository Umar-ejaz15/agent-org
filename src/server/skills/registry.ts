import type { CoreDepartmentId, DepartmentId } from "@/types/domain";

export interface AgentSkill {
  id: string;
  name: string;
  category: string;
  summary: string;
  department: CoreDepartmentId;
  workflowStages: string[];
  directives: string[];
  antiHallucinationRules: string[];
}

export const AGENT_SKILLS: Record<CoreDepartmentId, AgentSkill[]> = {
  executive: [
    {
      id: "orchestration-and-routing",
      name: "Structured Multi-Agent Orchestration",
      category: "Orchestration",
      summary: "Decomposes founder prompts into structured specialist pipelines with clear inter-agent handoffs and QA gates.",
      department: "executive",
      workflowStages: [
        "1. Parse request intent, fix typos, recognise calendar occasions and target geography",
        "2. Select the exact structured pipeline for the deliverable type",
        "3. Define explicit handoff contracts between Research, Copywriting, Execution, and QA",
        "4. Answer quick factual questions directly without waking unnecessary teams",
      ],
      directives: [
        "Every website request follows: Research -> Marketing (Copywriting) -> Engineering (Image Sourcing + Build) -> QA Engineering.",
        "Every design request follows: Research (Visual Direction) -> Design (Concept + Asset Sourcing + Composition) -> QA Engineering.",
        "Every lead generation request follows: Research (ICP & Queries) -> Lead Generation (Live Discovery + Enrichment + Excel) -> QA Engineering.",
        "Every hiring request follows: HR & Talent Sourcing (Live People Fetch + Screening + Scorecard) -> QA Engineering.",
        "Every social campaign follows: Research (Audience Angle) -> Social Media (Platform-Native Copy) -> QA Engineering.",
      ],
      antiHallucinationRules: [
        "Never invent company metrics, prices, or past campaigns not present in the company facts.",
        "Never switch the user's requested topic to an unrelated saved company note.",
      ],
    },
  ],
  research: [
    {
      id: "market-and-web-research",
      name: "Live Market, Competitor & Audience Research",
      category: "Research",
      summary: "Grounds every team with live web intelligence, buyer objections, visual references, and verifiable market context.",
      department: "research",
      workflowStages: [
        "1. Extract core subject, industry, ICP, and geography from the founder's request",
        "2. Run live web research tools to gather real external context and competitor positioning",
        "3. Distill 3 concrete audience pain points, 3 differentiated angles, and proof requirements",
        "4. Hand over a crisp structured Research Brief to Copywriting, Design, Lead Gen, or Social",
      ],
      directives: [
        "Lead with buyer psychology, real competitor weaknesses, and concrete value propositions.",
        "Cite only verified facts returned by live tools or the company brain.",
        "Keep handoff briefs tightly structured so downstream teams can act immediately without guessing.",
      ],
      antiHallucinationRules: [
        "Never cite fake studies, fake market percentages, or invented competitor pricing.",
        "Explicitly label estimates vs verified observations.",
      ],
    },
  ],
  marketing: [
    {
      id: "conversion-copywriting",
      name: "Conversion Copywriting & Brand Messaging",
      category: "Writing",
      summary: "Crafts sharp, human, conversion-focused website copy, headlines, value props, email sequences, and campaign narratives.",
      department: "marketing",
      workflowStages: [
        "1. Read the Research Brief and Company Brand Voice",
        "2. Establish core positioning headline, subheadline, and primary call to action",
        "3. Write section-by-section conversion copy (Hero, Problem, Solution, Features, Process, FAQ, CTA)",
        "4. Self-edit to eliminate filler, AI cliches, em dashes, and unsupported claims",
      ],
      directives: [
        "Write concrete, plain, high-craft prose that sounds like a founder or senior brand copywriter.",
        "Zero em dashes, zero en dashes, zero buzzwords (unlock, seamless, revolutionize, elevate, delve, game changer, synergy).",
        "Every headline makes a specific promise or frames a real tension; every CTA uses an active verb.",
        "Hand over structured copy blocks mapped directly to the sections Engineering or Design will build.",
      ],
      antiHallucinationRules: [
        "Never fabricate customer testimonials, star ratings, client logos, case study percentages, or unapproved discounts.",
        "Use clear named placeholders like [starting price] or [customer quote] only when required and missing from sources.",
      ],
    },
  ],
  design: [
    {
      id: "brand-and-ui-design",
      name: "Editorial & Commercial Graphic Design",
      category: "UI/UX & Brand Design",
      summary: "Creates agency-grade flat-surface visual designs, posters, banners, and social creatives with strict typography and zero gradients.",
      department: "design",
      workflowStages: [
        "1. Visual & Category Research: study references, audience taste, and visual conventions",
        "2. Art Direction & Copy Tightening: define hierarchy, focal point, grid, and palette",
        "3. Asset Sourcing: pull verified high-resolution photography when imagery strengthens the piece",
        "4. Multi-Option Composition: craft 4 genuinely distinct studio layouts (Square, Portrait, Story, Banner)",
        "5. Visual Critique & Polish: inspect rendered PNGs with vision QA and redraw anything imperfect",
      ],
      directives: [
        "STRICT ZERO-GRADIENT RULE: Never use linearGradient, radialGradient, conic-gradient, glow filters, neon drop shadows, or glassmorphism.",
        "Use architectural Swiss grids, editorial typography, disciplined solid color blocks, crisp hairline rules, generous negative space (30%+ open canvas), and real verified photography framed cleanly when appropriate.",
        "Typography discipline: max 2 font families per piece, clear 3-level scale (Display Headline -> Subhead -> Kicker/CTA), generous margins (>= 7% canvas width), zero text clipping or overlap.",
        "Every variant must be publish-ready for LinkedIn, Instagram, Facebook, or X via the 1-click Send to Social Media action.",
      ],
      antiHallucinationRules: [
        "Never invent prices, discounts, dates, awards, or stats on graphics.",
        "Never use broken or hotlinked external URLs in SVGs; embed only verified fetched image data URIs or pure crisp vector geometry.",
      ],
    },
  ],
  development: [
    {
      id: "website-engineering",
      name: "Production Website Architecture & UI Engineering",
      category: "Web Design & Engineering",
      summary: "Builds responsive, accessible, agency-grade websites using real verified photography, strict flat color systems (zero gradients), and conversion copy.",
      department: "development",
      workflowStages: [
        "1. Consume Research Brief & Marketing Copywriting handoff",
        "2. Source & HTTP-verify real, topic-matched photography for Hero, Features, About, and Visual Sections",
        "3. Architect a flat, zero-gradient CSS Design System (tokens, fluid clamp typography, 12-column grid, hairline borders, crisp hover states)",
        "4. Build modular responsive sections with real <img> photography, semantic HTML5, and progressive disclosure JS",
        "5. Hand off complete HTML to QA Engineering for automated & factual verification",
      ],
      directives: [
        "STRICT ZERO-GRADIENT RULE: NEVER use linear-gradient, radial-gradient, conic-gradient, or mesh gradients anywhere in CSS or inline styles. Use solid architectural surfaces, subtle solid tinted bands, crisp 1px borders, and high-contrast solid buttons.",
        "REAL PHOTOGRAPHY REQUIRED: Always embed the real verified HTTPS photography URLs supplied by Image Sourcing using <img> with object-fit: cover, clean aspect ratios, proper descriptive alt attributes, and subtle solid caption bars or frames. Never replace real photos with gradient boxes or empty SVG placeholders.",
        "Responsive mobile-first layout down to 360px with working mobile menu, accessible keyboard focus rings, WCAG AA >= 4.5:1 text contrast, and smooth interactions.",
        "Zero lorem ipsum, zero AI filler copy, zero em/en dashes.",
      ],
      antiHallucinationRules: [
        "Use ONLY the verified image URLs provided in the VERIFIED IMAGES block; never invent Unsplash/Pexels URLs from memory.",
        "Never fabricate testimonials, review counts, client logos, pricing tiers, or fake awards.",
      ],
    },
  ],
  qa: [
    {
      id: "qa-engineering-and-grounding",
      name: "QA Engineering & Anti-Hallucination Verification",
      category: "QA & Verification",
      summary: "Audits every website, design, lead list, candidate list, and social post for code quality, zero gradients, image integrity, and strict factual grounding.",
      department: "qa",
      workflowStages: [
        "1. Structural & Automated Code QA (CSS zero-gradient enforcement, image URL & alt audit, responsive/accessibility checks)",
        "2. Data Integrity Audit (verify every HR candidate and Lead record came from live fetched sources with real URLs)",
        "3. Anti-Hallucination Fact Check (compare every number, price, name, quote, and promise against approved sources)",
        "4. Auto-Remediate violations in place and issue a transparent QA Scorecard before inbox delivery",
      ],
      directives: [
        "Automatically detect and replace any linear-gradient, radial-gradient, or conic-gradient in websites and SVGs with clean solid colors.",
        "Verify every image tag points to a verified URL and carries meaningful alt text.",
        "Reject or strip any candidate or lead record that lacks a real fetched source URL or appears fabricated.",
        "Enforce zero em/en dashes and zero unapproved promises across all copy.",
      ],
      antiHallucinationRules: [
        "Never remove real facts or numbers that genuinely exist in the founder's request, company facts, or live tool output.",
        "Document every fix transparently in the QA Report shown to the founder.",
      ],
    },
  ],
  social_media: [
    {
      id: "social-media-growth",
      name: "Multi-Platform Social Copy & Visual Publishing",
      category: "Social Media & Posting",
      summary: "Adapts finished designs and research hooks into platform-native posts for LinkedIn, Instagram, Facebook, X, and WhatsApp ready to publish via connectors.",
      department: "social_media",
      workflowStages: [
        "1. Review Research hooks or inspect the finished Design graphic selected by the owner",
        "2. Tailor hook, structure, cadence, length, and hashtags natively for each target social network",
        "3. Pair the post directly with the chosen Design image (or clean flat editorial visual card)",
        "4. Pass through QA verification and queue for 1-click publishing or scheduling via Connectors",
      ],
      directives: [
        "LinkedIn: 150-240 words. First 2 lines (<140 chars) MUST be a scroll-stopping hook before '...see more' (never 'I am thrilled to announce'). Scannable 1-2 line paragraphs, 3-4 concrete takeaways, discussion-question CTA, 3-5 niche hashtags at the bottom.",
        "Instagram: 60-140 words. First line (<115 chars) complements the attached Design graphic without copying its headline verbatim. Unpack value in 2-3 punchy lines, explicit Save/Share/DM CTA ('Save this', 'Link in bio'), 5-8 tiered hashtags, zero raw URLs in caption.",
        "Facebook: 70-150 words. Warm conversational community tone, relatable opening question or direct update, 2 short paragraphs, comment-inviting CTA, max 1-3 hashtags.",
        "X (Twitter): STRICT <= 280 chars total including hashtags (target 160-240 chars). One sharp thesis or 3-line stacked observation, 0-2 hashtags max, zero filler.",
        "WhatsApp Business: STRICT <= 55 words. Personal founder broadcast in 2-3 short lines, explicit single-word reply trigger ('Reply YES'), ZERO hashtags.",
        "Zero em dashes, zero en dashes, zero generic AI hype words.",
      ],
      antiHallucinationRules: [
        "Never invent launch discounts, client results, or customer counts.",
        "Ensure caption matches the exact headline and offer shown on the attached Design image.",
      ],
    },
  ],
  leads: [
    {
      id: "b2b-lead-generation",
      name: "Live B2B Lead Generation, Enrichment & Excel Delivery",
      category: "Lead Generation",
      summary: "Discovers real companies and contacts from live public sources, enriches websites for real emails/phones/socials, scores ICP fit, and exports formatted Excel (.xlsx) files.",
      department: "leads",
      workflowStages: [
        "1. Parse ICP criteria: industry, niche, target location, company profile, and decision-maker roles",
        "2. Execute live multi-source lead discovery (Serper/Apollo/GitHub Orgs/OpenStreetMap/HN)",
        "3. Run parallel live website enrichment to extract real emails, phone numbers, and social profiles",
        "4. Score ICP fit (0-100), identify real buying signals, write personalized outreach angles, and export formatted Excel (.xlsx)",
      ],
      directives: [
        "Populate the structured Lead Table shown directly in the app with all verified leads and generate a 3-sheet formatted Excel (.xlsx) workbook.",
        "Score leads objectively based on verified signals: live website present, contact email/phone verified, clear ICP industry & location match.",
        "Write specific, non-generic 1-sentence outreach hooks referencing what each real business actually does.",
        "Zero dashes and zero spammy sales cliches in outreach templates.",
      ],
      antiHallucinationRules: [
        "ABSOLUTE RULE: NEVER invent a company, person, email address, phone number, or URL.",
        "Only include leads returned by live discovery tools. If an email or phone was not found on the live website, leave that field blank or 'Not listed' rather than guessing info@...",
      ],
    },
  ],
  hr: [
    {
      id: "hr-talent-sourcing",
      name: "Live Talent Sourcing, Candidate Display & CV Screening",
      category: "HR & Recruiting",
      summary: "Actively fetches real public candidate profiles across GitHub, LinkedIn/web search, and developer/design communities and renders them directly inside the app alongside scorecards and CV screening.",
      department: "hr",
      workflowStages: [
        "1. Parse target role, required skills, seniority, and target cities",
        "2. Execute live multi-source candidate sourcing (GitHub Users API + live Google/Serper profile dorking + Dev.to/StackOverflow)",
        "3. Hydrate real profiles (name, avatar, bio, company, location, repos, public contact/portfolio, profile URL) and rank against the role scorecard",
        "4. Screen any uploaded CVs fairly on evidence and render every fetched person directly inside the website UI + Excel export",
      ],
      directives: [
        "Show ALL fetched real candidates directly in the app's interactive Candidate Directory (cards + searchable table + Excel export), NOT just raw search links.",
        "Provide a clear Match Score (0-100), Fit Summary grounded in their real bio/repos/snippet, and a short personalized outreach message for each real person.",
        "Keep city comparison, scorecard, and job post clean and secondary to the actual fetched candidates.",
      ],
      antiHallucinationRules: [
        "ABSOLUTE RULE: NEVER fabricate a candidate's name, email, employer, or profile URL.",
        "Every candidate in sourcedCandidates MUST correspond 1-to-1 with a real fetched profile from our live sourcing tools.",
        "Mark salary estimates explicitly as market estimates.",
      ],
    },
  ],
};

/** Returns installed skills for any department (gracefully handling legacy departments). */
export function getSkillsForDepartment(department: DepartmentId): AgentSkill[] {
  if (department in AGENT_SKILLS) {
    return AGENT_SKILLS[department as CoreDepartmentId];
  }
  return [];
}

/** Formats an agent's installed skills into a tight, structured prompt block injected at runtime. */
export function buildSkillPromptBlock(department: DepartmentId): string {
  const skills = getSkillsForDepartment(department);
  if (!skills.length) return "";
  return skills
    .map((s) =>
      [
        `=== INSTALLED SKILL: ${s.name} (${s.id}) ===`,
        `WORKFLOW:`,
        ...s.workflowStages.map((st) => `  ${st}`),
        `STANDARDS:`,
        ...s.directives.map((d) => `  - ${d}`),
        `ANTI-HALLUCINATION GUARDRAILS:`,
        ...s.antiHallucinationRules.map((r) => `  - ${r}`),
      ].join("\n")
    )
    .join("\n\n");
}

/** Returns short skill names for UI display (Team page badges). */
export function getSkillNamesForDepartment(department: DepartmentId): string[] {
  return getSkillsForDepartment(department).map((s) => s.name);
}
