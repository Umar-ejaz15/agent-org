import { FileText, Globe, Palette, UserSearch, Webhook } from "lucide-react";
import { BRAND_PATHS } from "@/components/brand/brand-paths";
import { cx } from "@/lib/utils";

/** Real platform marks, drawn in the surrounding text colour unless a colour is asked for. */
export function BrandIcon({
  platform,
  className = "h-4 w-4",
  color,
}: {
  platform: string;
  className?: string;
  color?: string;
}) {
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
        : FileText;
    return <Fallback className={className} aria-hidden style={color ? { color } : undefined} />;
  }
  return (
    <svg viewBox="0 0 24 24" className={cx("shrink-0", className)} aria-hidden fill={color ?? "currentColor"}>
      <path d={path} />
    </svg>
  );
}
