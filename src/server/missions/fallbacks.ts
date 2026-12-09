import type { Company, DepartmentId, DesignVariant, HiringPlan, LeadPack } from "@/types/domain";

/** What the Chief of Staff decided: structured team pipeline and final deliverable. */
export interface RoutingPlan {
  title: string;
  /** The request restated cleanly: typos fixed, dates read as occasions. Every team works from this. */
  understood?: string;
  deliverable: "post" | "website" | "design" | "hiring" | "leads" | "document" | "answer";
  reason: string;
  steps: Array<{ department: DepartmentId; task: string }>;
  platforms?: string[];
}

const has = (text: string, re: RegExp) => re.test(text);

/**
 * Structured deterministic fallback router matching our strict multi-stage team pipelines:
 * - Website: Research -> Copywriting -> Web Engineering (+ QA Engineering)
 * - Design: Research -> Design (+ QA Engineering)
 * - Lead Generation: Research -> Lead Generation (+ QA Engineering)
 * - HR/Hiring: HR & Talent Sourcing (+ QA Engineering)
 * - Social Posts: Research -> Social Media (+ QA Engineering)
 */
export function keywordPlan(objective: string, available: Set<DepartmentId>): RoutingPlan {
  const t = objective.toLowerCase();
  const title = objective.replace(/\s+/g, " ").trim().slice(0, 60);
  const pick = (steps: RoutingPlan["steps"]) => steps.filter((s) => available.has(s.department));

  if (has(t, /\b(website|web site|landing page|homepage|home page|web page|site for|portfolio site)\b/)) {
    return {
      title,
      deliverable: "website",
      reason: "Structured website pipeline: Research -> Copywriting -> Web Engineering (with real photos & zero gradients) -> QA Engineering.",
      steps: pick([
        { department: "research", task: "Research the industry, audience objections, and strongest conversion angle for this website." },
        { department: "marketing", task: "Write sharp, structured section-by-section website copy, headlines, and calls to action." },
        { department: "development", task: "Source verified real photography and build a flat, zero-gradient responsive website." },
      ]),
    };
  }

  if (has(t, /\b(lead|leads|prospect|prospects|find clients|find companies|cold email list|excel|xlsx|spreadsheet of companies|outreach list|b2b list)\b/)) {
    return {
      title,
      deliverable: "leads",
      reason: "Structured lead pipeline: Research (ICP & queries) -> Lead Generation (live discovery, website scraping & Excel export) -> QA Engineering.",
      steps: pick([
        { department: "research", task: "Define the target ICP, qualification signals, and optimal search criteria." },
        { department: "leads", task: "Discover real companies, enrich live websites for emails and contacts, score leads, and generate an Excel (.xlsx) workbook." },
      ]),
    };
  }

  if (has(t, /\b(hire|hiring|recruit|job post|job description|candidate|candidates|cvs?|resumes?|talent|vacanc|find developers|find designers|people in)\b/)) {
    return {
      title,
      deliverable: "hiring",
      reason: "Live talent pipeline: HR & Talent Sourcing fetches real public profiles and displays them in-app -> QA Engineering verifies provenance.",
      steps: pick([
        { department: "hr", task: "Fetch real matching public candidates live, display them directly in the app, screen any uploaded CVs, and provide a scorecard." },
      ]),
    };
  }

  if (has(t, /\b(poster|design|banner|flyer|logo|thumbnail|creative|graphic|visual|ad image|story image|carousel)\b/)) {
    return {
      title,
      deliverable: "design",
      reason: "Structured design pipeline: Research (visual direction & audience angle) -> Design (4 flat zero-gradient studio options) -> QA Engineering.",
      steps: pick([
        { department: "research", task: "Research visual direction, audience hooks, and category references for this graphic." },
        { department: "design", task: "Create 4 studio-grade flat zero-gradient design options ready to download or send to Social Media." },
      ]),
    };
  }

  if (has(t, /\b(post|posts|linkedin|instagram|facebook|twitter|\bx\b|whatsapp|social|campaign|launch|announce|caption)\b/)) {
    const platforms: string[] = [];
    if (has(t, /\blinkedin\b/)) platforms.push("linkedin");
    if (has(t, /\b(instagram|insta|ig)\b/)) platforms.push("instagram");
    if (has(t, /\b(facebook|fb)\b/)) platforms.push("facebook");
    if (has(t, /\b(twitter|tweet|\bx\b)\b/)) platforms.push("x");
    if (has(t, /\bwhatsapp\b/)) platforms.push("whatsapp");
    return {
      title,
      deliverable: "post",
      reason: "Structured social pipeline: Research (angle & hooks) -> Social Media (platform-native drafts) -> QA Engineering.",
      platforms,
      steps: pick([
        { department: "research", task: "Find the sharpest audience angle and three concrete hooks." },
        { department: "social_media", task: "Write native posts tailored to each selected social channel." },
      ]),
    };
  }

  if (has(t, /\b(copy|email|newsletter|seo|pitch|proposal|outreach|brand messaging|landing copy)\b/) && available.has("marketing")) {
    return {
      title,
      deliverable: "document",
      reason: "Research gathers context, then Copywriting delivers ready-to-use copy.",
      steps: pick([
        { department: "research", task: "Gather buyer objections and positioning context." },
        { department: "marketing", task: objective },
      ]),
    };
  }

  if (has(t, /\b(research|competitor|market|analy[sz]e|trend|audit)\b/) && available.has("research")) {
    return {
      title,
      deliverable: "document",
      reason: "Research runs live web intelligence and delivers a structured brief.",
      steps: [{ department: "research", task: objective }],
    };
  }

  return {
    title,
    deliverable: "answer",
    reason: "Quick question answered directly by the Chief of Staff without waking specialist teams.",
    steps: [{ department: "executive", task: objective }],
  };
}

const KNOWN_CITIES = [
  "Lahore", "Karachi", "Islamabad", "Rawalpindi", "Peshawar", "Faisalabad", "Multan", "Abbottabad", "Quetta",
  "Dubai", "Abu Dhabi", "Riyadh", "Doha", "London", "Manchester", "Berlin", "Amsterdam", "Toronto",
  "New York", "San Francisco", "Austin", "Chicago", "Seattle", "Miami", "Boston",
  "Bangalore", "Hyderabad", "Mumbai", "Delhi", "Singapore", "Kuala Lumpur", "Istanbul", "Cairo", "Nairobi", "Lagos", "Sydney", "Melbourne",
];

export function citiesIn(text: string): string[] {
  const found = KNOWN_CITIES.filter((c) => new RegExp(`\\b${c}\\b`, "i").test(text));
  return found.length ? found : ["Lahore", "Karachi", "Islamabad"];
}

export function roleIn(text: string): string {
  const m = text.match(
    /\b(?:hire|hiring|recruit|need|find|source|fetch)\s+(?:a|an|some|two|three|\d+)?\s*([a-z][a-z0-9 /+.#-]{2,42}?)(?:\s+(?:in|for|from|at|who|with|based|near)\b|[.,!?]|$)/i
  );
  const role = (m?.[1] ?? "Full stack developer").trim();
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function fallbackHiringPlan(company: Company, objective: string): HiringPlan {
  const role = roleIn(objective);
  const cities = citiesIn(objective);
  const depth: Array<"High" | "Medium" | "Low"> = ["High", "High", "Medium", "Medium", "Low"];
  return {
    role,
    summary: `Live candidate sourcing and hiring plan for a ${role} at ${company.name}, displaying real public profiles fetched directly in the app alongside a weighted scorecard.`,
    recommendedCity: cities[0],
    cities: cities.slice(0, 4).map((city, i) => ({
      city,
      talentDepth: depth[i] ?? "Medium",
      salaryBand: "Market estimate (connect local comp data)",
      timeToHire: i === 0 ? "3 to 5 weeks" : "4 to 6 weeks",
      whereToSource: ["GitHub Public Profiles", "LinkedIn", "Dev.to", "Direct Referrals"],
      note: i === 0 ? "Primary sourcing market for this role." : "Strong secondary pool.",
    })),
    scorecard: [
      { skill: "Core technical / domain craft", weight: 40, signal: "Real shipped work, clean architecture, clear trade-offs" },
      { skill: "Ownership & execution speed", weight: 25, signal: "Owns outcomes end to end" },
      { skill: "Communication", weight: 20, signal: "Concise writing and strong product judgment" },
      { skill: `Fit with ${company.targetAudience.split(",")[0]}`, weight: 15, signal: "Understands end-user pain points" },
    ],
    interviewLoop: [
      "20 minute intro & role alignment call",
      "60 minute practical portfolio or technical walkthrough",
      "Structured scorecard deep dive",
      "Reference check and offer",
    ],
    jobPost: `**${role} at ${company.name}**\n\n${company.tagline}. We are hiring a ${role} to help serve ${company.targetAudience}.\n\n**What you will do**\n- Own high-impact deliverables from month one\n- Work closely with leadership\n- Ship, measure, and improve continuously\n\n**What we look for**\n- Strong portfolio or public work you are proud of\n- Clear communication\n- Ownership mindset\n\nApply with a brief note and links to your work.`,
    candidates: [],
    sourcedCandidates: [],
    sourcesUsed: [],
    searchQueries: [],
  };
}

export function fallbackLeadPack(company: Company, objective: string): LeadPack {
  const cities = citiesIn(objective);
  return {
    icpSummary: `Target leads aligned to ${company.name} (${company.industry}) based on: ${objective}`,
    targetQuery: objective.slice(0, 80),
    location: cities[0] || "Global",
    totalFound: 0,
    verifiedEmails: 0,
    verifiedWebsites: 0,
    sourcesUsed: [],
    leads: [],
    outreachPlaybook: [
      {
        channel: "Cold Email",
        subject: `Quick idea for {{companyName}}`,
        body: `Hi {{contactName}},\n\nNoticed {{buyingSignal}}. At ${company.name}, we help ${company.targetAudience.split(",")[0]} with ${company.products[0] || company.tagline}.\n\n{{outreachAngle}}\n\nWorth a brief 10 minute chat this week?\n\nBest,\n${company.name}`,
      },
      {
        channel: "LinkedIn DM",
        body: `Hi {{contactName}}, saw {{companyName}} and noticed {{buyingSignal}}. {{outreachAngle}} Happy to share a quick breakdown if useful.`,
      },
    ],
  };
}

export function fallbackDesigns(company: Company, objective: string): DesignVariant[] {
  const product = company.products[0] || company.name;
  const focus = objective.replace(/\s+/g, " ").trim().replace(/^(design|make|create)\s+(a|an)?\s*/i, "").slice(0, 60);
  const blank = { background: "#f3eee3", foreground: "#1c1a16", accent: "#c0392b" };
  return [
    { ...blank, format: "poster", layout: "editorial", palette: "paper-red", headline: `${product}, built for ${company.targetAudience.split(",")[0]}`, emphasis: product, subheadline: company.tagline, badge: "New release", note: "Clear, flat editorial layout", cta: "See details" },
    { ...blank, format: "square", layout: "annotated", palette: "white-blue", headline: focus.charAt(0).toUpperCase() + focus.slice(1), emphasis: focus.split(" ").slice(0, 2).join(" "), subheadline: company.tagline, badge: company.industry, note: "Start here", cta: "Learn more" },
    { ...blank, format: "story", layout: "ledger", palette: "sage-orange", headline: `Why teams choose ${company.name}`, emphasis: company.name, subheadline: company.tagline, badge: "Three pillars", points: company.products.slice(0, 3).length ? company.products.slice(0, 3) : ["Built with craft", "Fast launch", "Direct support"], note: "Ask us anything", cta: "Visit us" },
    { ...blank, format: "banner", layout: "editorial", palette: "offwhite-green", headline: company.tagline, emphasis: company.tagline.split(" ").slice(-2).join(" "), subheadline: `From ${company.name}`, badge: "Now live", note: "", cta: company.websiteUrl ? company.websiteUrl.replace(/^https?:\/\//, "") : "Explore now" },
  ];
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

/** Studio-grade zero-gradient fallback website (uses real verified photography when provided). */
export function fallbackWebsite(
  company: Company,
  objective: string,
  images: Array<{ url: string; alt: string }> = []
): string {
  const product = esc(company.products[0] || company.name);
  const name = esc(company.name);
  const audience = esc(company.targetAudience.split(",")[0]);
  const offers = (company.products.length ? company.products : [company.name]).slice(0, 3).map(esc);
  const heroPhoto = images[0];
  const secondaryPhoto = images[1];

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--brand:${company.brandColor};--accent:${company.accentColor};--ink:#111113;--muted:#52525b;--bg:#ffffff;--surface:#f5f5f3;--line:#e4e4e0}
*{box-sizing:border-box;margin:0}body{font-family:"Inter",system-ui,sans-serif;color:var(--ink);background:var(--bg);line-height:1.6}
a{color:inherit}.wrap{max-width:1140px;margin:0 auto;padding:0 24px}
header.site-header{border-bottom:1px solid var(--line);background:#ffffff;position:sticky;top:0;z-index:20}
nav{display:flex;justify-content:space-between;align-items:center;padding:18px 0}nav b{font-size:18px;letter-spacing:-.02em}
.nav-links{display:flex;gap:24px;align-items:center;font-size:14px;color:var(--muted)}
.btn{background:var(--ink);color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;font-size:14px;display:inline-block;border:1px solid var(--ink)}
.btn-accent{background:var(--brand);border-color:var(--brand)}
.hero{padding:72px 0 80px;display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:center}
.eyebrow{display:inline-block;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--brand);margin-bottom:16px}
h1{font-size:clamp(38px,5.2vw,60px);line-height:1.06;letter-spacing:-.03em;font-weight:600}
.hero p{font-size:18px;color:var(--muted);margin:20px 0 28px;max-width:48ch}
.photo-frame{aspect-ratio:4/3;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:var(--surface)}
.photo-frame img{width:100%;height:100%;object-fit:cover;display:block}
.arch-block{aspect-ratio:4/3;border-radius:12px;border:1px solid var(--line);background:var(--surface);padding:32px;display:flex;flex-direction:column;justify-content:space-between}
.arch-tag{font-size:12px;font-weight:600;color:var(--brand);text-transform:uppercase;letter-spacing:.08em}
.arch-title{font-family:"Instrument Serif",Georgia,serif;font-size:36px;line-height:1.1;color:var(--ink)}
section{padding:76px 0;border-top:1px solid var(--line)}
section.alt{background:var(--surface)}
h2{font-size:34px;letter-spacing:-.025em;margin-bottom:14px;font-weight:600}
.sub{color:var(--muted);max-width:56ch;margin-bottom:36px;font-size:16px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.card{background:#ffffff;border:1px solid var(--line);border-radius:12px;padding:28px}
.card h3{font-size:18px;margin-bottom:8px;font-weight:600}.card p{color:var(--muted);font-size:15px}
.split{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center}
.band{background:var(--ink);color:#ffffff;border-radius:16px;padding:52px;display:flex;justify-content:space-between;align-items:center;gap:28px;flex-wrap:wrap}
.band p{color:#d4d4d8;max-width:52ch;margin-top:8px}
footer{padding:36px 0;border-top:1px solid var(--line);color:var(--muted);font-size:14px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}
@media(max-width:820px){.hero,.split,.grid{grid-template-columns:1fr}.nav-links{display:none}.band{padding:32px}}
</style>
</head>
<body>
<header class="site-header"><div class="wrap"><nav><b>${name}</b><div class="nav-links"><a href="#offers">Offers</a><a href="#why">Approach</a><a href="#contact" class="btn">Get started</a></div></nav></div></header>
<main>
<section style="border-top:none;padding:0"><div class="wrap"><div class="hero"><div><span class="eyebrow">${esc(company.industry)}</span><h1>${esc(company.tagline)}</h1><p>${product} helps ${audience} deliver measurable outcomes without complexity. ${esc(objective.slice(0, 120))}</p><a class="btn btn-accent" href="#contact">Start with ${name}</a></div>${heroPhoto ? `<div class="photo-frame"><img src="${esc(heroPhoto.url)}" alt="${esc(heroPhoto.alt)}" loading="eager"></div>` : `<div class="arch-block"><span class="arch-tag">${name}</span><p class="arch-title">${product}</p><span style="font-size:13px;color:var(--muted)">Built for ${audience}</span></div>`}</div></div></section>
<section id="offers" class="alt"><div class="wrap"><h2>What we offer</h2><p class="sub">Focused solutions crafted for ${audience}.</p><div class="grid">${offers.map((o) => `<div class="card"><h3>${o}</h3><p>Designed specifically for ${audience} with clear execution from day one.</p></div>`).join("")}</div></div></section>
<section id="why"><div class="wrap"><div class="split"><div><h2>Why ${name}</h2><p class="sub">${esc(company.mission)}</p><div class="card" style="margin-bottom:14px"><h3>Clear execution</h3><p>Structured delivery without wasted layers.</p></div><div class="card"><h3>Built for ${audience}</h3><p>Every detail tuned to your daily workflow.</p></div></div>${secondaryPhoto ? `<div class="photo-frame"><img src="${esc(secondaryPhoto.url)}" alt="${esc(secondaryPhoto.alt)}" loading="lazy"></div>` : `<div class="arch-block"><span class="arch-tag">Mission</span><p class="arch-title">${esc(company.mission.slice(0, 120))}</p><span style="font-size:13px;color:var(--muted)">${name}</span></div>`}</div></div></section>
<section id="contact"><div class="wrap"><div class="band"><div><h2 style="margin:0;color:#fff">Ready to begin?</h2><p>Share your goal with ${name} and get a clear plan within one working day.</p></div><a class="btn btn-accent" href="${esc(company.websiteUrl || "#")}">Contact ${name}</a></div></div></section>
</main>
<div class="wrap"><footer><span>&copy; ${new Date().getFullYear()} ${name}</span><span>${esc(company.industry)}</span></footer></div>
</body>
</html>`;
}
