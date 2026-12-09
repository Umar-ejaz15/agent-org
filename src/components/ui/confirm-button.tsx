"use client";

import { useEffect, useState } from "react";
import { cx } from "@/lib/utils";

/** Destructive actions take two clicks, so nothing is lost to a stray tap on stage. */
export function ConfirmButton({
  onConfirm,
  confirmLabel,
  className,
  children,
  disabled,
  label,
}: {
  onConfirm: () => void;
  confirmLabel: string;
  className?: string;
  children: React.ReactNode;
  disabled?: boolean;
  label?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={armed ? undefined : label}
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onConfirm();
      }}
      className={cx("btn", armed ? "!bg-danger !text-white" : "btn-danger", className)}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}
