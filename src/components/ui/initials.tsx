import { initialsOf } from "@/lib/utils";

export function Initials({
  text,
  state = "idle",
  size = 32,
  label,
}: {
  text: string;
  state?: "idle" | "queued" | "live" | "done" | "failed" | "sign";
  size?: number;
  label?: string;
}) {
  return (
    <span
      className="initials"
      data-state={state}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      style={size !== 32 ? { width: size, height: size, fontSize: Math.max(11, size * 0.36) } : undefined}
    >
      {initialsOf(text)}
    </span>
  );
}
