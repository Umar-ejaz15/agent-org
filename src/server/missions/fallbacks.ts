import type { Company, DepartmentId, DesignVariant, HiringPlan } from "@/types/domain";

/** What the Chief of Staff decided: which teams, in what order, and what comes back to the owner. */
export interface RoutingPlan {
  title: string;
  /** The request in plain words: typos fixed, dates read as the occasions they are. Every team works from this. */
  understood?: string;
  deliverable: "post" | "website" | "design" | "hiring" | "document" | "answer";
  reason: string;
  steps: Array<{ department: DepartmentId; task: string }>;
  platforms?: string[];
}

const has = (text: string, re: RegExp) => re.test(text);

/**
 * Keyword routing, used in sandbox mode and whenever the model's plan cannot be read.
 * It follows the same rule as the model: the fewest teams that can do the job.
 */
export function keywordPlan(objective: string, available: Set<DepartmentId>): RoutingPlan {
  const t = objective.toLowerCase();
  const title = objective.replace(/\s+/g, " ").trim().slice(0, 60);
  const pick = (steps: RoutingPlan["steps"]) => steps.filter((s) => available.has(s.department));

  if (has(t, /\b(website|web site|landing page|homepage|home page|web page|site for|portfolio site)\b/)) {
    const steps: RoutingPlan["steps"] = [];
    if (has(t, /\b(research|competitor|market)\b/)) steps.push({ department: "research", task: "Find the strongest angle and what the page must prove." });
    steps.push({ department: "development", task: "Build the website as one responsive page." });
    return { title, deliverable: "website", reason: "A website needs Engineering, nobody else.", steps: pick(steps) };
  }
  if (has(t, /\b(hire|hiring|recruit|job post|job description|candidate|cvs?|resumes?|talent|vacanc)/)) {
    return {
      title,
      deliverable: "hiring",
      reason: "Hiring goes straight to People and Hiring.",
      steps: pick([{ department: "hr", task: "Map the best cities to hire in, set the scorecard and write the job post. Screen any CVs attached." }]),
    };
  }
  if (has(t, /\b(poster|design|banner|flyer|logo|thumbnail|creative|graphic|visual|ad image|story image)\b/)) {
    return {
      title,
      deliverable: "design",
      reason: "A visual needs Design only.",
      steps: pick([{ department: "design", task: "Make four design options in the brand colours." }]),
    };
  }
  if (has(t, /\b(post|posts|linkedin|instagram|facebook|whatsapp|social|campaign|launch|announce)\b/)) {
    return {
      title,
      deliverable: "post",
      reason: "Posts need an angle from Research, then Social Media writes them.",
      steps: pick([
        { department: "research", task: "Find the sharpest angle and three hooks." },
        { department: "social_media", task: "Write one native post per channel." },
      ]),
    };
  }
  const single: Array<[RegExp, DepartmentId, string]> = [
    [/\b(outreach|proposal|cold email|lead|leads|pitch|deal|prospect|follow up|quote)\b/, "sales", "Sales"],
    [/\b(customer|reply|complaint|faq|refund|ticket|support)\b/, "support", "Customer Support"],
    [/\b(budget|pricing|price|forecast|invoice|cost|revenue|runway|profit|cash)\b/, "finance", "Finance"],
    [/\b(contract|policy|terms|privacy|nda|agreement|compliance|legal)\b/, "legal", "Legal"],
    [/\b(process|sop|vendor|supplier|checklist|logistics|workflow)\b/, "operations", "Operations"],
    [/\b(feature|roadmap|user stor|spec|requirement|mvp)\b/, "product", "Product"],
    [/\b(email|seo|marketing|newsletter|ads?|brand)\b/, "marketing", "Marketing"],
    [/\b(analytics|metrics?|kpis?|dashboard|report on|numbers|spreadsheet|csv|excel|sales data|performance)\b/, "analytics", "Analytics"],
    [/\b(research|competitor|market|analy[sz]e|trend)\b/, "research", "Research"],
  ];
  for (const [re, department, name] of single) {
    if (has(t, re) && available.has(department)) {
      return { title, deliverable: "document", reason: `Only ${name} is needed for this.`, steps: [{ department, task: objective }] };
    }
  }
  return {
    title,
    deliverable: "answer",
    reason: "A quick question. The Chief of Staff answers it without involving any team.",
    steps: [{ department: "executive", task: objective }],
  };
}

const KNOWN_CITIES = [
  "Lahore", "Karachi", "Islamabad", "Rawalpindi", "Peshawar", "Faisalabad", "Multan", "Abbottabad", "Quetta",
  "Dubai", "Abu Dhabi", "Riyadh", "Doha", "London", "Manchester", "Berlin", "Amsterdam", "Toronto",
  "New York", "San Francisco", "Austin", "Bangalore", "Hyderabad", "Singapore", "Kuala Lumpur", "Istanbul", "Cairo", "Nairobi", "Lagos",
];

export function citiesIn(text: string): string[] {
  const found = KNOWN_CITIES.filter((c) => new RegExp(`\\b${c}\\b`, "i").test(text));
  return found.length ? found : ["Lahore", "Karachi", "Islamabad"];
}

export function roleIn(text: string): string {
  const m = text.match(/\b(?:hire|hiring|recruit|need|find)\s+(?:a|an|two|three|\d+)?\s*([a-z][a-z /+.-]{2,40}?)(?:\s+(?:in|for|from|at|who|with|based)\b|[.,!?]|$)/i);
  const role = (m?.[1] ?? "Full stack developer").trim();
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function fallbackHiringPlan(company: Company, objective: string): HiringPlan {
  const role = roleIn(objective);
  const cities = citiesIn(objective);
  const depth: Array<"High" | "Medium" | "Low"> = ["High", "High", "Medium", "Medium", "Low"];
  return {
    role,
    summary: `A plan to hire a ${role} for ${company.name}: where the talent is, what to pay, how to find them and how to judge them.`,
    recommendedCity: cities[0],
    cities: cities.slice(0, 5).map((city, i) => ({
      city,
      talentDepth: depth[i] ?? "Medium",
      salaryBand: "Estimate pending live data",
      timeToHire: i === 0 ? "3 to 5 weeks" : "4 to 6 weeks",
      whereToSource: ["LinkedIn Jobs", "Local university career offices", "Developer and industry communities", "Employee referrals"],
      note: i === 0 ? "Largest pool for this role in the list." : "Worth a remote friendly post to widen the pool.",
    })),
    scorecard: [
      { skill: "Core craft for the role", weight: 35, signal: "Shows real work, explains trade offs" },
      { skill: "Ownership", weight: 25, signal: "Has shipped something end to end" },
      { skill: "Communication", weight: 20, signal: "Clear writing, asks good questions" },
      { skill: `Fit with ${company.targetAudience.split(",")[0]}`, weight: 20, signal: "Understands the customer" },
    ],
    interviewLoop: [
      "20 minute intro call with the founder",
      "Take home task or portfolio walkthrough, 60 minutes",
      "Deep dive interview with the scorecard",
      "Reference check and offer",
    ],
    jobPost: `**${role} at ${company.name}**\n\n${company.tagline}. We are hiring a ${role} to help us serve ${company.targetAudience}.\n\n**What you will do**\n- Own meaningful work from the first month\n- Work directly with the founder\n- Ship, measure and improve\n\n**What we look for**\n- Proof of work you are proud of\n- Clear communication\n- Care for customers\n\nApply with a short note and a link to your work.`,
    candidates: [],
  };
}

export function fallbackDesigns(company: Company, objective: string): DesignVariant[] {
  const product = company.products[0] || company.name;
  const focus = objective.replace(/\s+/g, " ").trim().replace(/^(design|make|create)\s+(a|an)?\s*/i, "").slice(0, 60);
  const blank = { background: "#f3eee3", foreground: "#1c1a16", accent: "#c0392b" };
  return [
    { ...blank, format: "poster", layout: "editorial", palette: "paper-red", headline: `${product}, made for ${company.targetAudience.split(",")[0]}`, emphasis: product, subheadline: company.tagline, badge: "New this week", note: "Worth a second look", cta: "See what is new" },
    { ...blank, format: "square", layout: "annotated", palette: "white-blue", headline: focus.charAt(0).toUpperCase() + focus.slice(1), emphasis: focus.split(" ").slice(0, 2).join(" "), subheadline: company.tagline, badge: company.industry, note: "Start here", cta: "Order now" },
    { ...blank, format: "story", layout: "ledger", palette: "sage-orange", headline: `Why people choose ${company.name}`, emphasis: company.name, subheadline: company.tagline, badge: "Three reasons", points: company.products.slice(0, 3).length ? company.products.slice(0, 3) : ["Made with care", "Fast to start", "Real support"], note: "Ask us anything", cta: "Visit us" },
    { ...blank, format: "banner", layout: "editorial", palette: "offwhite-green", headline: company.tagline, emphasis: company.tagline.split(" ").slice(-2).join(" "), subheadline: `From ${company.name}`, badge: "Now open", note: "", cta: company.websiteUrl ? company.websiteUrl.replace(/^https?:\/\//, "") : "Find out more" },
  ];
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

/** A complete, presentable one page site when no model is available. */
export function fallbackWebsite(company: Company, objective: string): string {
  const product = esc(company.products[0] || company.name);
  const name = esc(company.name);
  const audience = esc(company.targetAudience.split(",")[0]);
  const offers = (company.products.length ? company.products : [company.name]).slice(0, 3).map(esc);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{--brand:${company.brandColor};--accent:${company.accentColor};--ink:#16161a;--muted:#5b5b66;--bg:#fbfbf9}
*{box-sizing:border-box;margin:0}body{font-family:"Space Grotesk",system-ui,sans-serif;color:var(--ink);background:var(--bg);line-height:1.55}
a{color:inherit}.wrap{max-width:1080px;margin:0 auto;padding:0 24px}
nav{display:flex;justify-content:space-between;align-items:center;padding:22px 0}nav b{font-size:20px}
nav a.cta,.btn{background:var(--brand);color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;display:inline-block}
header{padding:72px 0 88px;display:grid;grid-template-columns:1.2fr .8fr;gap:48px;align-items:center}
h1{font-size:clamp(38px,6vw,64px);line-height:1.04;letter-spacing:-.02em}header p{font-size:19px;color:var(--muted);margin:20px 0 28px;max-width:46ch}
.art{aspect-ratio:1;border-radius:28px;background:linear-gradient(140deg,var(--brand),var(--accent));position:relative;overflow:hidden}
.art:after{content:"";position:absolute;inset:18%;border:2px solid rgba(255,255,255,.55);border-radius:50%}
section{padding:72px 0;border-top:1px solid #e6e6e0}h2{font-size:34px;letter-spacing:-.01em;margin-bottom:28px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}.card{background:#fff;border:1px solid #e6e6e0;border-radius:16px;padding:24px}
.card h3{font-size:19px;margin-bottom:8px}.card p{color:var(--muted)}
.band{background:var(--ink);color:#fff;border-radius:24px;padding:48px;display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap}
.band p{color:#c8c8d0;max-width:52ch;margin-top:8px}footer{padding:40px 0;color:var(--muted);font-size:14px}
@media(max-width:760px){header{grid-template-columns:1fr}.grid{grid-template-columns:1fr}.band{padding:32px}}
</style>
</head>
<body>
<div class="wrap">
<nav><b>${name}</b><a class="cta" href="#contact">Talk to us</a></nav>
<header><div><h1>${esc(company.tagline)}</h1><p>${product} helps ${audience} get more done with less effort. ${esc(objective.slice(0, 120))}</p><a class="btn" href="#contact">Get started</a></div><div class="art" aria-hidden="true"></div></header>
<section><h2>What we offer</h2><div class="grid">${offers.map((o) => `<div class="card"><h3>${o}</h3><p>Built for ${audience}, with clear results from the first week.</p></div>`).join("")}</div></section>
<section><h2>Why ${name}</h2><div class="grid"><div class="card"><h3>Fast to start</h3><p>Set up in a day, not a quarter.</p></div><div class="card"><h3>Made for you</h3><p>${esc(company.mission.slice(0, 110))}</p></div><div class="card"><h3>Real support</h3><p>A team that answers and follows through.</p></div></div></section>
<section id="contact"><div class="band"><div><h2 style="margin:0">Ready when you are</h2><p>Tell us what you need and we will reply within one working day.</p></div><a class="btn" href="${esc(company.websiteUrl || "#")}">Contact ${name}</a></div></section>
<footer>&copy; ${new Date().getFullYear()} ${name}</footer>
</div>
</body>
</html>`;
}
