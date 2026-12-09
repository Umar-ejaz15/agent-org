import {
  Code2,
  Compass,
  Megaphone,
  PenTool,
  Rocket,
  ScanSearch,
  ShieldCheck,
  Target,
  Users,
  BadgeDollarSign,
  BarChart3,
  ClipboardList,
  Handshake,
  Headphones,
  Lightbulb,
  Scale,
} from "lucide-react";
import type { CoreDepartmentId, DeliverableKind, DepartmentId } from "@/types/domain";

/** Active, focused 9-team organization order. */
export const DEPARTMENT_ORDER: DepartmentId[] = [
  "executive",
  "research",
  "marketing",
  "design",
  "development",
  "qa",
  "leads",
  "social_media",
  "hr",
];

export const DEPARTMENT_NAME: Record<DepartmentId, string> = {
  executive: "Chief of Staff",
  research: "Research",
  marketing: "Copywriting",
  design: "Design",
  development: "Web Engineering",
  qa: "QA Engineering",
  leads: "Lead Generation",
  social_media: "Social Media",
  hr: "HR & Talent Sourcing",
  // Legacy labels preserved for historical records
  product: "Product",
  sales: "Sales",
  support: "Customer Support",
  finance: "Finance",
  legal: "Legal",
  operations: "Operations",
  analytics: "Analytics",
};

/** What each team is for, in clear, concrete terms. */
export const DEPARTMENT_BLURB: Record<DepartmentId, string> = {
  executive: "Reads every prompt, builds a structured multi-stage pipeline, and routes work cleanly",
  research: "Live web research on markets, competitors, audience hooks, and design references",
  marketing: "Conversion copywriting, website messaging, headlines, and campaign strategy",
  design: "Studio-grade zero-gradient posters, social graphics, and banners ready to post",
  development: "Responsive websites with real verified photography and zero gradients",
  qa: "Automated code QA, zero-gradient & image checks, and strict anti-hallucination audits",
  leads: "Live B2B & local lead discovery, website contact enrichment, and Excel (.xlsx) export",
  social_media: "Platform-native posts for LinkedIn, Instagram, Facebook, X, and WhatsApp using your designs",
  hr: "Live candidate fetching shown directly in the app, CV screening, and hiring scorecards",
  product: "Feature specs and roadmaps",
  sales: "Outreach and proposals",
  support: "Customer replies and FAQs",
  finance: "Budgets and pricing",
  legal: "Contracts and policies",
  operations: "Processes and SOPs",
  analytics: "Numbers and insight",
};

/** Teams grouped cleanly by how work flows from research -> build -> growth. */
export const DEPARTMENT_GROUPS: Array<{ label: string; departments: CoreDepartmentId[] }> = [
  { label: "Research & Strategy", departments: ["research", "marketing"] },
  { label: "Creative, Build & QA", departments: ["design", "development", "qa"] },
  { label: "Growth, Leads & Talent", departments: ["leads", "social_media", "hr"] },
];

export const DEPARTMENT_ICON: Record<DepartmentId, typeof Compass> = {
  executive: Compass,
  research: ScanSearch,
  marketing: Rocket,
  design: PenTool,
  development: Code2,
  qa: ShieldCheck,
  leads: Target,
  social_media: Megaphone,
  hr: Users,
  product: Lightbulb,
  sales: Handshake,
  support: Headphones,
  finance: BadgeDollarSign,
  legal: Scale,
  operations: ClipboardList,
  analytics: BarChart3,
};

export const PLATFORM_NAME: Record<string, string> = {
  linkedin: "LinkedIn",
  instagram: "Instagram",
  facebook: "Facebook",
  x: "X (Twitter)",
  whatsapp: "WhatsApp",
  webhook: "Unified Bridge",
  serper: "Google Search & Images (Serper)",
  apollo: "Apollo.io B2B Leads",
  pexels: "Pexels & Unsplash Photos",
  github_token: "GitHub Talent API",
  github: "Engineering spec",
  internal: "Document",
  website: "Website",
  design: "Design",
  hiring: "HR Candidates",
  leads: "Leads & Excel",
};

export const DELIVERABLE_NAME: Record<DeliverableKind, string> = {
  website: "Websites",
  design: "Designs",
  leads: "Leads & Excel",
  hiring: "HR Candidates",
  post: "Social Posts",
  document: "Documents",
};

export function deliverableOf(platform: string): DeliverableKind {
  if (platform === "website" || platform === "design" || platform === "hiring" || platform === "leads") {
    return platform;
  }
  if (platform === "internal" || platform === "github") return "document";
  return "post";
}
