import { Building2, FlaskConical, Home, Inbox, KeyRound, Megaphone, Users, type LucideIcon } from "lucide-react";

/** All workspace pages live under /app/[company]. The site root is the public landing page. */
export const APP_BASE = "/app";

export type NavTab = "home" | "inbox" | "social" | "team" | "company" | "models" | "evaluation";

export interface NavItem {
  id: NavTab;
  label: string;
  /** Path under /[company]; "" is the company's Home. */
  segment: string;
  icon: LucideIcon;
  hint: string;
}

/** Workspace navigation: ask, review, publish from approved designs, manage team & connectors. */
export const NAV_GROUPS: Array<{ label: string; operatorOnly?: boolean; items: NavItem[] }> = [
  {
    label: "Workspace",
    items: [
      { id: "home", label: "Home", segment: "", icon: Home, hint: "Ask your team" },
      { id: "inbox", label: "Inbox", segment: "inbox", icon: Inbox, hint: "Review deliverables" },
      { id: "social", label: "Social Studio", segment: "social", icon: Megaphone, hint: "Approved designs & direct posting" },
      { id: "team", label: "Team", segment: "team", icon: Users, hint: "9 teams & installed skills" },
      { id: "company", label: "Company", segment: "company", icon: Building2, hint: "Brand, files & connectors" },
    ],
  },
  {
    label: "Operator",
    operatorOnly: true,
    items: [
      { id: "models", label: "Models and keys", segment: "settings/models", icon: KeyRound, hint: "Routing and spend" },
      { id: "evaluation", label: "Evaluation", segment: "settings/evaluation", icon: FlaskConical, hint: "Compare against one plain model" },
    ],
  },
];

export function navGroupsFor(operator: boolean) {
  return NAV_GROUPS.filter((g) => operator || !g.operatorOnly);
}

export function companyHref(slug: string, tab: NavTab = "home") {
  const item = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === tab)!;
  return item.segment ? `${APP_BASE}/${slug}/${item.segment}` : `${APP_BASE}/${slug}`;
}

/** Works out the active tab from a pathname such as /app/novapulse-ai/inbox. */
export function tabFromPath(pathname: string): NavTab {
  const rest = pathname.split("/").slice(3).join("/");
  const item = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.segment === rest);
  return item?.id ?? "home";
}
