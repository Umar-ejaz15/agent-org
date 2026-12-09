import { Camera, FileSpreadsheet, FileText, Github, Globe, Palette, Search, Target, UserSearch, Webhook } from "lucide-react";
import { BRAND_PATHS } from "@/components/brand/brand-paths";
import { cx } from "@/lib/utils";

/** Real platform marks + clean Lucide icons for new connectors and deliverables. */
export function BrandIcon({
  platform,
  className = "h-4 w-4",
  color,
}: {
  platform: string;
  className?: string;
  color?: string;
}) {
  if (platform === "x") {
    return (
      <svg viewBox="0 0 24 24" className={cx("shrink-0", className)} aria-hidden fill={color ?? "currentColor"}>
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }
  const path = BRAND_PATHS[platform as keyof typeof BRAND_PATHS];
  if (!path) {
    const Fallback =
      platform === "webhook"
        ? Webhook
        : platform === "website"
        ? Globe
        : platform === "design"
        ? Palette
        : platform === "hiring"
        ? UserSearch
        : platform === "leads"
        ? FileSpreadsheet
        : platform === "serper"
        ? Search
        : platform === "apollo"
        ? Target
        : platform === "pexels"
        ? Camera
        : platform === "github_token"
        ? Github
        : FileText;
    return <Fallback className={className} aria-hidden style={color ? { color } : undefined} />;
  }
  return (
    <svg viewBox="0 0 24 24" className={cx("shrink-0", className)} aria-hidden fill={color ?? "currentColor"}>
      <path d={path} />
    </svg>
  );
}
