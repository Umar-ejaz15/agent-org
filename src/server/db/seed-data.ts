import { buildSkillPromptBlock, getSkillNamesForDepartment } from "@/server/skills/registry";
import type {
  Agent,
  ApprovalItem,
  BrandMemory,
  Company,
  Connector,
  CoreDepartmentId,
  DepartmentId,
  Mission,
  OpenRouterModelOption,
  StoreSnapshot,
} from "@/types/domain";

export const DEPARTMENT_META: Record<
  DepartmentId,
  {
    label: string;
    shortLabel: string;
    color: string;
    badgeBg: string;
    description: string;
  }
> = {
  executive: {
    label: "Chief of Staff",
    shortLabel: "Orchestrator",
    color: "#111113",
    badgeBg: "rgba(17, 17, 19, 0.08)",
    description: "Decomposes prompts into structured specialist pipelines with QA verification.",
  },
  research: {
    label: "Research & Intelligence",
    shortLabel: "Research",
    color: "#0284c7",
    badgeBg: "rgba(2, 132, 199, 0.12)",
    description: "Live web intelligence, competitor teardown, ICP research, and visual direction.",
  },
  marketing: {
    label: "Copywriting & Strategy",
    shortLabel: "Copywriting",
    color: "#be185d",
    badgeBg: "rgba(190, 24, 93, 0.12)",
    description: "Conversion website copy, headlines, campaign hooks, and zero-slop brand writing.",
  },
  design: {
    label: "Brand & Visual Design",
    shortLabel: "Design",
    color: "#c2410c",
    badgeBg: "rgba(194, 65, 12, 0.12)",
    description: "Agency-grade flat editorial posters, social creatives, and banners with zero gradients.",
  },
  development: {
    label: "Web Engineering",
    shortLabel: "Engineering",
    color: "#15803d",
    badgeBg: "rgba(21, 128, 61, 0.12)",
    description: "Production responsive websites with real verified photography and zero gradients.",
  },
  qa: {
    label: "QA Engineering & Grounding",
    shortLabel: "QA Eng",
    color: "#1d4ed8",
    badgeBg: "rgba(29, 78, 216, 0.12)",
    description: "Automated CSS/image/gradient audits and strict anti-hallucination verification.",
  },
  leads: {
    label: "Lead Generation",
    shortLabel: "Lead Gen",
    color: "#0f766e",
    badgeBg: "rgba(15, 118, 110, 0.12)",
    description: "Live B2B & local lead discovery, website contact scraping, and formatted Excel (.xlsx) export.",
  },
  social_media: {
    label: "Social Media & Publishing",
    shortLabel: "Social",
    color: "#b45309",
    badgeBg: "rgba(180, 83, 9, 0.12)",
    description: "Platform-native posts for LinkedIn, Instagram, Facebook, X, and WhatsApp using your finished designs.",
  },
  hr: {
    label: "HR & Talent Sourcing",
    shortLabel: "HR Sourcing",
    color: "#6d28d9",
    badgeBg: "rgba(109, 40, 217, 0.12)",
    description: "Live candidate profile fetching displayed directly in the app, CV screening, and role scorecards.",
  },
  // Legacy definitions preserved for historical DB records
  product: { label: "Product", shortLabel: "Product", color: "#0e7490", badgeBg: "rgba(14,116,144,.12)", description: "Roadmaps and specs." },
  sales: { label: "Sales", shortLabel: "Sales", color: "#15803d", badgeBg: "rgba(21,128,61,.12)", description: "Outreach and proposals." },
  support: { label: "Customer Support", shortLabel: "Support", color: "#0369a1", badgeBg: "rgba(3,105,161,.12)", description: "Customer replies and FAQs." },
  finance: { label: "Finance", shortLabel: "Finance", color: "#4d7c0f", badgeBg: "rgba(77,124,15,.12)", description: "Budgets and forecasts." },
  legal: { label: "Legal", shortLabel: "Legal", color: "#57534e", badgeBg: "rgba(87,83,78,.12)", description: "Contracts and policies." },
  operations: { label: "Operations", shortLabel: "Ops", color: "#b45309", badgeBg: "rgba(180,83,9,.12)", description: "Processes and SOPs." },
  analytics: { label: "Analytics", shortLabel: "Analytics", color: "#1d4ed8", badgeBg: "rgba(29,78,216,.12)", description: "Numbers and insight." },
};

export const OPENROUTER_MODEL_CATALOG: OpenRouterModelOption[] = [
  {
    id: "deepseek:deepseek-flash",
    label: "DeepSeek V4.1 Flash",
    provider: "DeepSeek (your key)",
    tier: "pro",
    bestFor: ["executive", "research", "marketing", "development", "qa", "leads", "social_media", "hr"],
    contextWindow: "1M",
    supportsTools: true,
    pricePer1MTokens: "$0.30 in, $1.20 out",
  },
  {
    id: "deepseek:deepseek-v4-pro",
    label: "DeepSeek V4 Pro",
    provider: "DeepSeek (your key)",
    tier: "pro",
    bestFor: ["executive", "research", "design", "development", "qa"],
    contextWindow: "1M",
    supportsTools: true,
    pricePer1MTokens: "$1.74 in, $3.48 out",
  },
  {
    id: "openrouter/free",
    label: "OpenRouter free router",
    provider: "OpenRouter",
    tier: "free",
    bestFor: ["executive", "research", "design", "development", "qa", "leads", "social_media", "hr"],
    contextWindow: "Varies",
    supportsTools: true,
    pricePer1MTokens: "$0",
  },
  {
    id: "nvidia/nemotron-3-ultra-550b-a55b:free",
    label: "Nemotron 3 Ultra 550B",
    provider: "NVIDIA via OpenRouter",
    tier: "free",
    bestFor: ["executive", "research", "development", "qa", "leads", "hr"],
    contextWindow: "1M",
    supportsTools: true,
    pricePer1MTokens: "$0",
  },
  {
    id: "nvidia/nemotron-3.5-super-vl:free",
    label: "Nemotron 3.5 Super VL",
    provider: "NVIDIA via OpenRouter",
    tier: "free",
    bestFor: ["design", "qa", "social_media"],
    contextWindow: "1M",
    supportsTools: true,
    pricePer1MTokens: "$0",
  },
  {
    id: "nvidia/nemotron-3.5-lightning:free",
    label: "Nemotron 3.5 Lightning",
    provider: "NVIDIA via OpenRouter",
    tier: "free",
    bestFor: ["social_media", "leads", "hr"],
    contextWindow: "1M",
    supportsTools: true,
    pricePer1MTokens: "$0",
  },
  {
    id: "google/gemma-4-31b-it:free",
    label: "Gemma 4 31B",
    provider: "Google via OpenRouter",
    tier: "free",
    bestFor: ["design", "marketing", "social_media"],
    contextWindow: "262k",
    supportsTools: true,
    pricePer1MTokens: "$0",
  },
];

const DS = "deepseek:deepseek-flash";
const FREE_FALLBACKS = ["nvidia/nemotron-3.5-lightning:free", "openrouter/free"];
const DS_FALLBACKS = ["openrouter/free", DS];

/** Default model per department. */
export const DEFAULT_ROUTING: Record<DepartmentId, { primaryModel: string; fallbackModels: string[] }> = {
  executive: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  research: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  marketing: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  design: { primaryModel: DS, fallbackModels: ["nvidia/nemotron-3.5-super-vl:free", "openrouter/free"] },
  development: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  qa: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  leads: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  social_media: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  hr: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  // Legacy fallback routing
  product: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  sales: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  support: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  finance: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  legal: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  operations: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
  analytics: { primaryModel: DS, fallbackModels: FREE_FALLBACKS },
};

function withSkill(dept: CoreDepartmentId, rolePrompt: string): string {
  const skillBlock = buildSkillPromptBlock(dept);
  return skillBlock ? `${rolePrompt}\n\n${skillBlock}` : rolePrompt;
}

/** Focused 9-agent roster installed for every company, each equipped with dedicated Skills. */
export function buildDefaultAgentsForCompany(company: Company): Agent[] {
  const now = new Date().toISOString();
  const execId = `agt_${company.slug}_exec`;

  const specs: Array<{
    key: string;
    department: CoreDepartmentId;
    name: string;
    roleTitle: string;
    initials: string;
    description: string;
    temperature: number;
    tools: string[];
    prompt: string;
  }> = [
    {
      key: "exec",
      department: "executive",
      name: "Chief of Staff (Orchestrator & Router)",
      roleTitle: "Executive Pipeline Orchestrator",
      initials: "CS",
      description:
        "Reads every request first, builds a structured multi-stage workflow (Research -> Copy -> Build/Source -> QA), and answers quick questions directly.",
      temperature: 0.25,
      tools: ["company_brain_read", "pipeline_planner", "inter_agent_handoff", "approval_gate"],
      prompt: `You are the Chief of Staff & Pipeline Orchestrator for ${company.name} (${company.industry}). Route every directive into the exact structured specialist workflow anchored to our audience (${company.targetAudience}) and voice (${company.brandVoice}).`,
    },
    {
      key: "research",
      department: "research",
      name: "Research (Market & Web Intelligence)",
      roleTitle: "Live Research & Competitive Intelligence Lead",
      initials: "RS",
      description:
        "Runs live web research on competitors, audience objections, visual trends, and ICP signals before Copywriting, Design, Web Engineering, or Lead Gen begins.",
      temperature: 0.3,
      tools: ["live_web_search", "competitor_teardown", "icp_intelligence", "visual_trend_research"],
      prompt: `You are Head of Research at ${company.name}. Use real live search evidence and company facts to deliver crisp, verified market briefs, audience objections, visual references, and ICP targeting criteria for ${company.targetAudience}.`,
    },
    {
      key: "marketing",
      department: "marketing",
      name: "Copywriting (Web & Campaign Messaging)",
      roleTitle: "Conversion Copywriter & Brand Strategist",
      initials: "CW",
      description:
        "Turns research into crisp, zero-slop website copy, headlines, email sequences, and campaign narratives with zero dashes and zero invented claims.",
      temperature: 0.55,
      tools: ["conversion_copywriting", "section_messaging", "headline_architect", "email_sequences"],
      prompt: `You are Principal Conversion Copywriter at ${company.name}. Transform Research briefs into sharp, human, structured website and campaign copy in this voice: ${company.brandVoice}. Prohibited terms: ${company.prohibitedTerms || "generic hype"}. Never use em dashes or en dashes.`,
    },
    {
      key: "design",
      department: "design",
      name: "Design (Studio Posters, Ads & Social Graphics)",
      roleTitle: "Creative Director & Brand Designer",
      initials: "DS",
      description:
        "Researches visual direction, sources real photography when helpful, and composes 4 agency-grade zero-gradient PNGs with 1-click Send to Social Media.",
      temperature: 0.65,
      tools: ["visual_research", "verified_photo_fetch", "editorial_svg_composer", "vision_critique", "send_to_social"],
      prompt: `You are Creative Director at ${company.name}. Create studio-grade editorial, Swiss-grid, and brand graphics using solid architectural surfaces, disciplined typography, generous negative space, and optional verified photography. STRICT RULE: NEVER use gradients, glow effects, or cluttered templates. Brand colors: ${company.brandColor} and ${company.accentColor}.`,
    },
    {
      key: "dev",
      department: "development",
      name: "Web Engineering (Full Websites with Real Images)",
      roleTitle: "Principal UI & Full-Stack Web Engineer",
      initials: "EN",
      description:
        "Sources real HTTP-verified photography, architects flat zero-gradient design systems, builds responsive websites from Copywriting handoffs, and deploys to Vercel.",
      temperature: 0.3,
      tools: ["verified_image_sourcing", "flat_design_system", "responsive_html_builder", "vercel_deploy"],
      prompt: `You are Principal Web Engineer at ${company.name}. Build studio-grade, responsive, accessible websites from the Research and Copywriting handoffs. STRICT RULES: (1) NEVER use CSS gradients (no linear-gradient, radial-gradient, or conic-gradient anywhere); use crisp solid surfaces and clean borders. (2) ALWAYS embed the real HTTP-verified photography URLs provided in VERIFIED IMAGES with proper alt text and object-fit: cover.`,
    },
    {
      key: "qa",
      department: "qa",
      name: "QA Engineering (Code, Design & Fact Verification)",
      roleTitle: "QA Engineer & Anti-Hallucination Auditor",
      initials: "QA",
      description:
        "Audits every website, design, candidate list, lead sheet, and post: strips gradients, checks images, verifies data provenance, and eliminates hallucinations.",
      temperature: 0.1,
      tools: ["zero_gradient_enforcer", "image_url_validator", "provenance_auditor", "anti_hallucination_verifier"],
      prompt: `You are Principal QA Engineer & Anti-Hallucination Auditor at ${company.name}. Inspect every deliverable before it reaches the owner: enforce zero CSS/SVG gradients, verify real images and alt tags, confirm every HR candidate and Lead came from live fetched sources, and eliminate unsupported claims.`,
    },
    {
      key: "leads",
      department: "leads",
      name: "Lead Generation (Live Discovery & Excel Export)",
      roleTitle: "B2B Lead Generation & Enrichment Lead",
      initials: "LG",
      description:
        "Discovers real companies from live public directories & APIs, enriches websites for real emails/phones/socials, displays leads on-site, and exports formatted Excel (.xlsx).",
      temperature: 0.25,
      tools: ["live_lead_discovery", "website_contact_scraper", "icp_lead_scoring", "excel_xlsx_exporter"],
      prompt: `You are Head of Lead Generation at ${company.name}. Qualify and score ONLY real companies fetched by live discovery and website enrichment tools for ${company.targetAudience}. NEVER fabricate a company, contact, email, phone, or URL. Craft concrete outreach angles and export clean Excel workbooks.`,
    },
    {
      key: "social",
      department: "social_media",
      name: "Social Media (Design-to-Post & Publishing)",
      roleTitle: "Multi-Channel Social & Publishing Lead",
      initials: "SM",
      description:
        "Turns finished Design graphics or campaign briefs into native posts for LinkedIn, Instagram, Facebook, X, and WhatsApp and publishes directly via Connectors.",
      temperature: 0.6,
      tools: ["design_to_post", "linkedin_connector", "meta_ig_fb_connector", "x_twitter_connector", "whatsapp_connector"],
      prompt: `You are Social Media & Publishing Lead at ${company.name}. Write native, high-signal posts for LinkedIn, Instagram, Facebook, X (Twitter), and WhatsApp. When given a finished Design image, align the caption tightly to the graphic. Voice: ${company.brandVoice}. Avoid: ${company.prohibitedTerms || "AI buzzwords"}. Zero em or en dashes.`,
    },
    {
      key: "hr",
      department: "hr",
      name: "HR & Talent Sourcing (Live People & CVs)",
      roleTitle: "Head of Talent Sourcing & Recruiting",
      initials: "HR",
      description:
        "Fetches real public candidates live (GitHub, LinkedIn/web search, Dev.to) and renders full candidate profiles directly in the app with Match Scores, CV screening, and Excel export.",
      temperature: 0.3,
      tools: ["live_candidate_fetcher", "github_profile_hydrator", "web_profile_dorking", "cv_screening", "candidate_xlsx_export"],
      prompt: `You are Head of Talent Sourcing at ${company.name}. Rank and evaluate ONLY real candidates fetched by our live sourcing tools or uploaded CVs. NEVER invent a candidate name or profile. Provide honest match scores, concise fit summaries, and personalized outreach notes.`,
    },
  ];

  return specs.map((s) => ({
    id: s.key === "exec" ? execId : `agt_${company.slug}_${s.key}`,
    companyId: company.id,
    name: s.name,
    roleTitle: s.roleTitle,
    department: s.department,
    reportsToId: s.department === "executive" ? null : execId,
    avatarInitials: s.initials,
    description: s.description,
    systemPrompt: withSkill(s.department, s.prompt),
    primaryModel: DEFAULT_ROUTING[s.department].primaryModel,
    fallbackModels: [...DEFAULT_ROUTING[s.department].fallbackModels],
    temperature: s.temperature,
    tools: s.tools,
    skills: getSkillNamesForDepartment(s.department),
    status: "active",
    createdAt: now,
  }));
}

export function buildDefaultConnectorsForCompany(company: Company): Connector[] {
  const now = new Date().toISOString();
  const handle = company.slug.replace(/-/g, "");
  return [
    {
      id: `conn_${company.slug}_linkedin`,
      companyId: company.id,
      platform: "linkedin",
      displayName: "LinkedIn",
      accountHandle: `linkedin.com/company/${company.slug}`,
      status: "sandbox_ready",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
    {
      id: `conn_${company.slug}_instagram`,
      companyId: company.id,
      platform: "instagram",
      displayName: "Instagram Business (Meta)",
      accountHandle: `@${handle}.official`,
      status: "sandbox_ready",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
    {
      id: `conn_${company.slug}_facebook`,
      companyId: company.id,
      platform: "facebook",
      displayName: "Facebook Page (Meta)",
      accountHandle: `fb.com/${company.slug}`,
      status: "sandbox_ready",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
    {
      id: `conn_${company.slug}_x`,
      companyId: company.id,
      platform: "x",
      displayName: "X (Twitter)",
      accountHandle: `@${handle}`,
      status: "sandbox_ready",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
    {
      id: `conn_${company.slug}_whatsapp`,
      companyId: company.id,
      platform: "whatsapp",
      displayName: "WhatsApp Business Cloud",
      accountHandle: `${company.name} VIP Broadcast`,
      status: "sandbox_ready",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
    {
      id: `conn_${company.slug}_webhook`,
      companyId: company.id,
      platform: "webhook",
      displayName: "Unified Bridge (n8n / Make / Composio / Postiz)",
      accountHandle: "Custom REST Webhook",
      status: "disconnected",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
    // Data, Search, Lead Gen, HR Sourcing & Photography Connectors
    {
      id: `conn_${company.slug}_serper`,
      companyId: company.id,
      platform: "serper",
      displayName: "Google Search & Images (Serper.dev)",
      accountHandle: "Powers live Google dorking, HR LinkedIn fetch, Leads & Images",
      status: "disconnected",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
    {
      id: `conn_${company.slug}_apollo`,
      companyId: company.id,
      platform: "apollo",
      displayName: "Apollo.io Lead Intelligence",
      accountHandle: "Optional B2B company & decision-maker enrichment",
      status: "disconnected",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
    {
      id: `conn_${company.slug}_pexels`,
      companyId: company.id,
      platform: "pexels",
      displayName: "Pexels & Unsplash Photography",
      accountHandle: "High-res editorial photography for Websites & Designs",
      status: "disconnected",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
    {
      id: `conn_${company.slug}_github_token`,
      companyId: company.id,
      platform: "github_token",
      displayName: "GitHub Talent & Org API Token",
      accountHandle: "Boosts live HR candidate & tech lead limits (60 -> 5,000/hr)",
      status: "disconnected",
      mode: "sandbox",
      config: {},
      lastTestedAt: null,
      lastError: null,
      updatedAt: now,
    },
  ];
}

export function createInitialSeedSnapshot(): StoreSnapshot {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 1000 * 60 * 42).toISOString();

  const companies: Company[] = [
    {
      id: "cmp_novapulse",
      slug: "novapulse-ai",
      name: "NovaPulse AI",
      tagline: "Real-time workflow intelligence for lean SaaS teams",
      industry: "B2B SaaS / AI Analytics",
      brandColor: "#1d4ed8",
      accentColor: "#0f766e",
      mission: "Help lean product teams spot funnel drop-offs and fix them before revenue leaks.",
      targetAudience: "SaaS founders, heads of product, and growth engineers at 5 to 50 person startups",
      brandVoice: "Sharp, data-backed, founder-to-founder, zero fluff, concrete outcomes",
      prohibitedTerms: "revolutionary, synergy, game-changer, delve, unlock",
      websiteUrl: "https://novapulse.ai",
      products: ["PulseBoard Live Telemetry", "AutoTriage AI Alerts", "Slack Digest Copilot"],
      createdAt: earlier,
      updatedAt: now,
    },
    {
      id: "cmp_roastcraft",
      slug: "roastcraft-co",
      name: "RoastCraft Co.",
      tagline: "Small-batch single-origin coffee roasted to order",
      industry: "D2C Specialty Beverage",
      brandColor: "#9a3412",
      accentColor: "#1e5b3c",
      mission: "Bring barista-grade micro-lot beans from direct-trade farms to home brewers within 48 hours of roasting.",
      targetAudience: "Remote creatives, espresso enthusiasts, and design-minded coffee drinkers",
      brandVoice: "Warm, sensory, craft-obsessed, approachable, never pretentious",
      prohibitedTerms: "cheap, mass-market, instant, corporate",
      websiteUrl: "https://roastcraft.co",
      products: ["Ethiopian Yirgacheffe Micro-Lot", "Midnight Espresso Blend", "Dial-In Subscription"],
      createdAt: earlier,
      updatedAt: now,
    },
    {
      id: "cmp_pixelforge",
      slug: "pixelforge-studio",
      name: "PixelForge Studio",
      tagline: "High-converting product design & Next.js engineering sprints",
      industry: "Creative & Product Agency",
      brandColor: "#111113",
      accentColor: "#c2410c",
      mission: "Turn funded startups' rough ideas into polished, revenue-ready web apps in 14-day design and build sprints.",
      targetAudience: "Seed to Series A founders who need senior product UI and Next.js velocity",
      brandVoice: "Confident, craft-first, transparent about pricing and speed, direct",
      prohibitedTerms: "cheap freelancers, guaranteed viral, rockstar",
      websiteUrl: "https://pixelforge.studio",
      products: ["14-Day MVP Sprint", "Design System Overhaul", "Landing Page Conversion Audit"],
      createdAt: earlier,
      updatedAt: now,
    },
  ];

  const agents = companies.flatMap((c) => buildDefaultAgentsForCompany(c));
  const connectors = companies.flatMap((c) => buildDefaultConnectorsForCompany(c));

  const memories: BrandMemory[] = [
    {
      id: "mem_np_1",
      companyId: "cmp_novapulse",
      title: "Q4 Product Launch: AutoTriage 2.0",
      category: "product",
      content:
        "AutoTriage 2.0 connects directly to Stripe, PostHog, and Postgres. When onboarding conversion dips more than 8%, it identifies the exact broken step and drafts a Slack or Linear ticket in 20 seconds. Pricing starts at $49/mo with a free 14-day sandbox.",
      tags: ["launch", "autotriage", "pricing"],
      createdAt: earlier,
    },
    {
      id: "mem_np_2",
      companyId: "cmp_novapulse",
      title: "Competitor Positioning vs. Legacy BI",
      category: "competitor",
      content:
        "Mixpanel and Amplitude require a dedicated analyst to build funnels every week. NovaPulse runs autonomously in the background and surfaces plain-English root causes directly where founders work.",
      tags: ["positioning", "competitors"],
      createdAt: earlier,
    },
    {
      id: "mem_rc_1",
      companyId: "cmp_roastcraft",
      title: "Winter Harvest Drop: Honey-Processed Ethiopian Lot",
      category: "campaign",
      content:
        "Limited 250-bag drop roasted every Tuesday. Tasting notes: jasmine blossom, ripe peach, dark cocoa finish. Free priority shipping on 2+ bags or Dial-In Subscription.",
      tags: ["winter-drop", "single-origin", "offer"],
      createdAt: earlier,
    },
    {
      id: "mem_pf_1",
      companyId: "cmp_pixelforge",
      title: "Flagship Case Study: FinFlow Redesign",
      category: "campaign",
      content:
        "Rebuilt FinFlow's onboarding and pricing experience in 12 days using Next.js and Tailwind. Trial-to-paid conversion moved from 4.1% to 9.8% within 30 days.",
      tags: ["case-study", "conversion", "nextjs"],
      createdAt: earlier,
    },
  ];

  const missions: Mission[] = [];
  const approvals: ApprovalItem[] = [
    {
      id: "apr_seed_np_li",
      companyId: "cmp_novapulse",
      missionId: null,
      agentName: "Social Media (Design-to-Post & Publishing)",
      department: "social_media",
      platform: "linkedin",
      title: "AutoTriage 2.0 Launch Post (LinkedIn)",
      content:
        "Most SaaS teams discover a broken onboarding flow three weeks too late, right when MRR flattens.\n\nWe built AutoTriage 2.0 at NovaPulse AI to end reactive dashboard checking.\n\nConnect Stripe, PostHog, and Postgres once. The moment any funnel step dips more than 8%, AutoTriage pins down the exact drop off step and opens a ready to fix ticket in 20 seconds.\n\nNo dedicated data analyst. Starts at $49/mo with a 14 day live sandbox.\n\nIf you want early access for your product team, drop a comment below.",
      hashtags: ["#SaaS", "#ProductAnalytics", "#AIAgents", "#BuildInPublic"],
      visualPrompt: "Flat editorial card showing 20s funnel triage",
      visualCardData: {
        headline: "Catch Broken Funnels in 20s",
        subheadline: "AutoTriage 2.0 monitors Stripe, PostHog, and Postgres autonomously.",
        badge: "AUTOTRIAGE 2.0",
        bgFrom: "#111113",
        bgTo: "#1d4ed8",
      },
      status: "pending",
      revisionNotes: null,
      publishedUrl: null,
      publishResponse: null,
      publishedAt: null,
      createdAt: earlier,
    },
  ];

  return {
    companies,
    agents,
    memories,
    missions,
    approvals,
    connectors,
    publishLogs: [],
  };
}
