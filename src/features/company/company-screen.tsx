"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BookOpen, Plug } from "lucide-react";
import { BrandBrainScreen } from "@/features/brand-brain/brand-brain-screen";
import { ChannelsScreen } from "@/features/channels/channels-screen";
import { cx } from "@/lib/utils";

const SECTIONS = [
  { id: "brand", label: "Brand and files", icon: BookOpen },
  { id: "channels", label: "Channels", icon: Plug },
] as const;

/** Company setup in one place: what the team should know, and where finished work is published. */
export function CompanyScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const section = params.get("section") === "channels" ? "channels" : "brand";
  return (
    <div className="space-y-6">
      <div className="flex rounded-lg border border-line bg-card p-0.5 w-fit" role="tablist" aria-label="Company sections">
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              role="tab"
              aria-selected={section === s.id}
              onClick={() => router.replace(s.id === "brand" ? pathname : `${pathname}?section=${s.id}`)}
              className={cx(
                "flex h-9 items-center gap-2 rounded-md px-3.5 text-[14px] transition-colors",
                section === s.id ? "bg-raised font-medium text-ink" : "text-ink-2 hover:text-ink"
              )}
            >
              <Icon className="h-4 w-4" />
              {s.label}
            </button>
          );
        })}
      </div>
      {section === "channels" ? <ChannelsScreen /> : <BrandBrainScreen />}
    </div>
  );
}
