export type DepartmentId =
  | "executive"
  | "research"
  | "marketing"
  | "design"
  | "development"
  | "qa"
  | "social_media"
  | "leads"
  | "hr"
  // Legacy department IDs kept in type union so historical DB rows never break
  | "product"
  | "sales"
  | "support"
  | "finance"
  | "legal"
  | "operations"
  | "analytics";

/** The focused, high-impact active departments for every company. */
export const CORE_DEPARTMENTS = [
  "executive",
  "research",
  "marketing",
  "design",
  "development",
  "qa",
  "leads",
  "social_media",
  "hr",
] as const;

export type CoreDepartmentId = (typeof CORE_DEPARTMENTS)[number];

/** What a request produces for the owner to review. */
export type DeliverableKind = "post" | "website" | "design" | "hiring" | "leads" | "document";

export type ConnectorPlatform =
  | "linkedin"
  | "instagram"
  | "facebook"
  | "x"
  | "whatsapp"
  | "webhook"
  | "serper"
  | "apollo"
  | "pexels"
  | "github_token";

export type ApprovalPlatform =
  | ConnectorPlatform
  | "github"
  | "internal"
  | "website"
  | "design"
  | "hiring"
  | "leads";

export interface Company {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  industry: string;
  brandColor: string;
  accentColor: string;
  mission: string;
  targetAudience: string;
  brandVoice: string;
  prohibitedTerms: string;
  websiteUrl: string;
  products: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Agent {
  id: string;
  companyId: string;
  name: string;
  roleTitle: string;
  department: DepartmentId;
  reportsToId: string | null;
  avatarInitials: string;
  description: string;
  systemPrompt: string;
  primaryModel: string;
  fallbackModels: string[];
  temperature: number;
  tools: string[];
  /** Installed skill slugs attached to this agent (computed/enriched at runtime). */
  skills?: string[];
  status: "active" | "paused";
  createdAt: string;
}

export interface BrandMemory {
  id: string;
  companyId: string;
  title: string;
  category: "brand_guide" | "product" | "audience" | "competitor" | "sop" | "campaign";
  content: string;
  tags: string[];
  fileKey?: string | null;
  fileName?: string | null;
  createdAt: string;
}

export interface MissionStep {
  id: string;
  missionId: string;
  agentId: string;
  agentName: string;
  department: DepartmentId;
  stepOrder: number;
  status: "queued" | "running" | "completed" | "failed";
  modelUsed: string;
  fallbackTriggered: boolean;
  promptSummary: string;
  outputMarkdown: string;
  artifactTitle: string;
  artifactType:
    | "executive_plan"
    | "research_brief"
    | "design_concept"
    | "dev_spec"
    | "social_pack"
    | "hr_pack"
    | "leads_pack"
    | "routing_plan"
    | "quality_check"
    | "website"
    | "design_set"
    | "document";
  tokensUsed: number;
  costUsd: number;
  durationMs: number;
  createdAt: string;
}

export interface Mission {
  id: string;
  /** Set when the owner asked one person directly instead of the whole company. */
  directAgentId?: string | null;
  companyId: string;
  title: string;
  objective: string;
  departments: DepartmentId[];
  status: "running" | "awaiting_approval" | "completed" | "failed";
  executionMode: "live_openrouter" | "sandbox_simulated";
  totalTokens: number;
  totalCostUsd: number;
  totalDurationMs: number;
  steps: MissionStep[];
  createdAt: string;
  completedAt: string | null;
}

export interface VisualCardData {
  headline: string;
  subheadline: string;
  badge: string;
  bgFrom: string;
  bgTo: string;
  /** Rendered card or design image, hosted on Cloudinary once the post is signed. */
  imageUrl?: string;
  /** When created directly from a finished Design deliverable. */
  designApprovalId?: string;
  designIndex?: number;
  sourceDesignUrl?: string;
}

/** Print style palettes the design team may use. Colours are fixed here, never chosen freely. */
export type DesignPalette =
  | "paper-red"
  | "white-blue"
  | "sage-orange"
  | "offwhite-green"
  | "grey-yellow"
  | "slate-black"
  | "brand";

export interface DesignVariant {
  format: "square" | "story" | "banner" | "poster";
  /** editorial, annotated, statement and ledger are current. The older four are still drawn for saved work. */
  layout: "editorial" | "annotated" | "statement" | "ledger" | "split" | "frame" | "stack";
  palette?: DesignPalette;
  headline: string;
  /** Words from the headline that get the hand drawn underline. */
  emphasis?: string;
  /** Short italic line under the headline. */
  subheadline: string;
  /** Small line in the byline row, such as "New this week". */
  badge: string;
  cta: string;
  /** A handwritten side note, placed next to what it describes. */
  note?: string;
  /** One real number and what it means, only when the request or brand gives it. */
  statValue?: string;
  statLabel?: string;
  /** Up to three short points for the ledger layout. */
  points?: string[];
  background: string;
  foreground: string;
  accent: string;
  /** The complete drawing the Design team composed for this option. When present it is the design. */
  svg?: string;
  /** One line on the idea behind this option, in the team's words. */
  concept?: string;
  /** Real sourced photo attribution if embedded in the design. */
  photoCredit?: string;
}

export interface QaCheckItem {
  label: string;
  status: "pass" | "fixed" | "warn";
  detail: string;
}

export interface QaReport {
  passed: boolean;
  score: number;
  zeroGradientsPassed?: boolean;
  imagesVerified?: number;
  imagesBroken?: number;
  hallucinationIssuesFixed: number;
  summary: string;
  checks: QaCheckItem[];
}

export interface SourcedCandidate {
  id: string;
  name: string;
  headline: string;
  company: string;
  location: string;
  source: "GitHub" | "LinkedIn" | "Behance" | "Dribbble" | "Dev.to" | "StackOverflow" | "Web";
  profileUrl: string;
  avatarUrl?: string;
  email?: string;
  website?: string;
  bio: string;
  skills: string[];
  followers?: number;
  repos?: number;
  matchScore: number;
  verdict: "Strong Match" | "Good Fit" | "Review";
  fitSummary: string;
  outreachHook: string;
  verified: boolean;
}

export interface HiringCity {
  city: string;
  talentDepth: "High" | "Medium" | "Low";
  salaryBand: string;
  timeToHire: string;
  whereToSource: string[];
  note: string;
}

export interface ScreenedCandidate {
  name: string;
  fileName: string;
  score: number;
  verdict: "Interview" | "Maybe" | "Pass";
  strengths: string;
  gaps: string;
}

export interface HiringPlan {
  role: string;
  summary: string;
  recommendedCity: string;
  cities: HiringCity[];
  scorecard: Array<{ skill: string; weight: number; signal: string }>;
  interviewLoop: string[];
  jobPost: string;
  candidates: ScreenedCandidate[];
  /** Real public people fetched live and displayed directly in the app. */
  sourcedCandidates?: SourcedCandidate[];
  sourcesUsed?: string[];
  searchQueries?: string[];
}

export interface LeadRecord {
  id: string;
  companyName: string;
  contactName: string;
  roleTitle: string;
  industry: string;
  location: string;
  website: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  socialUrls: string[];
  description: string;
  fitScore: number;
  priority: "Hot" | "Warm" | "Research";
  buyingSignal: string;
  outreachAngle: string;
  source: string;
  sourceUrl: string;
  verified: boolean;
}

export interface LeadPack {
  icpSummary: string;
  targetQuery: string;
  location: string;
  totalFound: number;
  verifiedEmails: number;
  verifiedWebsites: number;
  sourcesUsed: string[];
  leads: LeadRecord[];
  outreachPlaybook: Array<{
    channel: string;
    subject?: string;
    body: string;
  }>;
}

export type DeliverableArtifact =
  | {
      kind: "website";
      html?: string;
      hasHtml?: boolean;
      deployUrl?: string | null;
      deployedAt?: string | null;
      direction?: string;
      imagesUsed?: Array<{ url: string; alt: string; source: string }>;
      qaReport?: QaReport;
    }
  | { kind: "design"; variants: DesignVariant[]; qaReport?: QaReport }
  | { kind: "hiring"; plan: HiringPlan; qaReport?: QaReport }
  | { kind: "leads"; pack: LeadPack; qaReport?: QaReport }
  /** Legacy analytics table support */
  | { kind: "analytics"; sheets: Array<{ title: string; rows: Array<Array<string | number>> }> };

/** A file attached to a request: images go to a vision model, documents are read as text. */
export interface RequestAttachment {
  fileKey: string;
  fileName: string;
  mimeType: string;
  kind: "image" | "document";
}

export interface ApprovalItem {
  id: string;
  companyId: string;
  missionId: string | null;
  agentName: string;
  department: DepartmentId;
  platform: ApprovalPlatform;
  title: string;
  content: string;
  hashtags: string[];
  visualPrompt: string | null;
  visualCardData: VisualCardData | null;
  artifact?: DeliverableArtifact | null;
  status: "pending" | "approved" | "scheduled" | "published" | "revision_requested" | "rejected";
  /** Set when the owner schedules a signed post for later. */
  scheduledFor?: string | null;
  revisionNotes: string | null;
  publishedUrl: string | null;
  publishResponse: string | null;
  publishedAt: string | null;
  createdAt: string;
}

export interface Connector {
  id: string;
  companyId: string;
  platform: ConnectorPlatform;
  displayName: string;
  accountHandle: string;
  status: "connected_live" | "sandbox_ready" | "disconnected";
  mode: "live" | "sandbox";
  config: Record<string, string>;
  lastTestedAt: string | null;
  lastError: string | null;
  updatedAt: string;
}

export interface PublishLog {
  id: string;
  companyId: string;
  approvalId: string;
  platform: ApprovalPlatform;
  mode: "live" | "sandbox";
  status: "success" | "failed";
  externalId: string | null;
  externalUrl: string | null;
  message: string;
  createdAt: string;
}

export interface OpenRouterModelOption {
  id: string;
  label: string;
  provider: string;
  tier: "free" | "pro";
  bestFor: DepartmentId[];
  contextWindow: string;
  supportsTools: boolean;
  pricePer1MTokens: string;
}

export interface SystemHealth {
  databaseMode: "neon_postgres" | "local_sandbox";
  openRouterConfigured: boolean;
  deepseekConfigured?: boolean;
  storageConfigured?: boolean;
  cloudinaryConfigured?: boolean;
  vercelConfigured?: boolean;
  deepseekBalance?: { currency: string; total: number } | null;
  demoResilienceEnabled: boolean;
  openRouterKeyInfo?: {
    label?: string;
    usage?: number;
    limit?: number | null;
    isFreeTier?: boolean;
  } | null;
  configuredEnvConnectors: ConnectorPlatform[];
}

export interface StoreSnapshot {
  companies: Company[];
  agents: Agent[];
  memories: BrandMemory[];
  missions: Mission[];
  approvals: ApprovalItem[];
  connectors: Connector[];
  publishLogs: PublishLog[];
}

/** What GET /api/workspace and the workspace layout hand to the UI. */
export interface WorkspacePayload extends StoreSnapshot {
  health: SystemHealth;
  modelCatalog: OpenRouterModelOption[];
  viewer: "operator" | "client";
  operatorAvailable: boolean;
}
