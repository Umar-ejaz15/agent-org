import { X } from "lucide-react";
import { cx } from "@/lib/utils";

export function Notice({
  tone,
  children,
  onDismiss,
}: {
  tone: "ok" | "err" | "info";
  children: React.ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div
      role={tone === "err" ? "alert" : "status"}
      className={cx(
        "enter flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-[14px]",
        tone === "ok" && "border-[#cde7d3] bg-signed-wash text-[#0f5130]",
        tone === "err" && "border-[#f1cdc8] bg-danger-wash text-[#86190f]",
        tone === "info" && "border-co-line bg-co-wash text-ink"
      )}
    >
      <div className="min-w-0 break-words">{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-mr-1 rounded p-0.5 opacity-70 hover:opacity-100">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
