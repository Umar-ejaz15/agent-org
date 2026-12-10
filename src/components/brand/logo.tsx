/**
 * Nizaam.ai mark: an "N" drawn as an org chart. The work starts at the founder (top left), runs down the
 * diagonal hand off through the teams, and ends at the amber node: the founder's sign-off.
 */
export function LogoMark({ size = 28, className, inverse = false }: { size?: number; className?: string; inverse?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} role="img" aria-label="Nizaam.ai">
      <rect width="32" height="32" rx="8" fill={inverse ? "#ffffff" : "#111113"} />
      <path
        d="M9.5 22.5V9.5L22.5 22.5V9.5"
        stroke={inverse ? "#111113" : "#ffffff"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="9.5" cy="9.5" r="3" fill={inverse ? "#111113" : "#ffffff"} />
      <circle cx="9.5" cy="22.5" r="2.5" fill={inverse ? "#111113" : "#ffffff"} />
      <circle cx="22.5" cy="9.5" r="2.5" fill={inverse ? "#111113" : "#ffffff"} />
      <circle cx="22.5" cy="22.5" r="2.5" fill="#ff6a13" />
    </svg>
  );
}

export function Logo({ size = 28, inverse = false }: { size?: number; inverse?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} inverse={inverse} />
      <span className={`font-[family-name:var(--font-display)] text-[17px] font-semibold tracking-[-0.02em] ${inverse ? "text-white" : "text-ink"}`}>
        Nizaam.ai
      </span>
    </span>
  );
}
