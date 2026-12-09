import {
  BadgeDollarSign,
  BarChart3,
  ClipboardList,
  Code2,
  Compass,
  Handshake,
  Headphones,
  Lightbulb,
  Megaphone,
  PenTool,
  Rocket,
  Scale,
  ScanSearch,
  Users,
} from "lucide-react";
import type { DeliverableKind, DepartmentId } from "@/types/domain";

export const DEPARTMENT_ORDER: DepartmentId[] = [
  "executive",
  "research",
  "product",
  "design",
  "development",
  "marketing",
  "social_media",
  "sales",
  "support",
  "hr",
  "finance",
  "legal",
  "operations",
  "analytics",
];

export const DEPARTMENT_NAME: Record<DepartmentId, string> = {
  executive: "Chief of Staff",
  research: "Research",
  product: "Product",
  design: "Design",
  development: "Engineering",
  marketing: "Marketing",
  social_media: "Social Media",
  sales: "Sales",
  support: "Customer Support",
  hr: "People and Hiring",
  finance: "Finance",
  legal: "Legal",
  operations: "Operations",
  analytics: "Analytics",
};

/** What each team is for, in an owner's words. */
export const DEPARTMENT_BLURB: Record<DepartmentId, string> = {
  executive: "Reads your request and sends it only to the teams it needs",
  research: "Markets, competitors and customer insight",
  product: "Features, user stories and roadmaps",
  design: "Posters, social designs and banners",
  development: "Websites you can preview and publish",
  marketing: "Campaigns, emails and landing copy",
  social_media: "Posts for LinkedIn, Instagram, Facebook and WhatsApp",
  sales: "Outreach, proposals and follow ups",
  support: "Customer replies, FAQs and help articles",
  hr: "Where to hire, salary bands, job posts and CV screening",
  finance: "Budgets, pricing and forecasts",
  legal: "Contracts, policies and terms",
  operations: "Processes, SOPs and vendors",
  analytics: "Numbers from your files and your own activity, explained",
};

/** Teams grouped the way a company is usually drawn. */
export const DEPARTMENT_GROUPS: Array<{ label: string; departments: DepartmentId[] }> = [
  { label: "Build", departments: ["product", "design", "development"] },
  { label: "Grow", departments: ["research", "marketing", "social_media", "sales", "analytics"] },
  { label: "Run", departments: ["support", "hr", "finance", "legal", "operations"] },
];

export const DEPARTMENT_ICON: Record<DepartmentId, typeof Compass> = {
  executive: Compass,
  research: ScanSearch,
  product: Lightbulb,
  design: PenTool,
  development: Code2,
  marketing: Rocket,
  social_media: Megaphone,
  sales: Handshake,
  support: Headphones,
  hr: Users,
  finance: BadgeDollarSign,
  legal: Scale,
  operations: ClipboardList,
  analytics: BarChart3,
};

export const PLATFORM_NAME: Record<string, string> = {
  linkedin: "LinkedIn",
  instagram: "Instagram",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  webhook: "Unified Bridge",
  github: "Engineering spec",
  internal: "Document",
  website: "Website",
  design: "Design",
  hiring: "Hiring plan",
};

export const DELIVERABLE_NAME: Record<DeliverableKind, string> = {
  post: "Posts",
  website: "Websites",
  design: "Designs",
  hiring: "Hiring",
  document: "Documents",
};

export function deliverableOf(platform: string): DeliverableKind {
  if (platform === "website" || platform === "design" || platform === "hiring") return platform;
  if (platform === "internal" || platform === "github") return "document";
  return "post";
}
