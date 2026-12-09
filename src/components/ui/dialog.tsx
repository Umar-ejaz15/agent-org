"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cx } from "@/lib/utils";

/** Modal surface. `side="right"` docks it as a slide-over. Fully opaque, closes on Escape. */
export function Dialog({
  label,
  side = "center",
  width = 480,
  onClose,
  children,
}: {
  label: string;
  side?: "center" | "right";
  width?: number;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab" || !panel.current) return;
      const items = panel.current.querySelectorAll<HTMLElement>(
        "a[href],button:not(:disabled),input,select,textarea"
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, []);

  return (
    <div
      className={cx(
        "fade fixed inset-0 z-50 flex bg-[rgb(28_20_36/0.36)]",
        side === "right" ? "justify-end" : "items-center justify-center p-3 sm:p-6"
      )}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={cx(
          "w-full overflow-y-auto bg-card shadow-[0_8px_24px_rgba(0,0,0,0.08),0_24px_64px_rgba(0,0,0,0.10)] outline-none",
          side === "right" ? "sheet-in h-full border-l border-line" : "enter max-h-full rounded-2xl"
        )}
        style={{ maxWidth: width }}
      >
        {children}
      </div>
    </div>
  );
}

export function DialogHeader({
  title,
  sub,
  onClose,
  leading,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  leading?: React.ReactNode;
}) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-card px-6 py-4">
      <div className="flex min-w-0 items-center gap-3">
        {leading}
        <div className="min-w-0">
          <h2 className="t-section break-words">{title}</h2>
          {sub && <p className="text-[13px] text-ink-3">{sub}</p>}
        </div>
      </div>
      <button type="button" onClick={onClose} aria-label="Close" className="btn btn-ghost btn-icon">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
