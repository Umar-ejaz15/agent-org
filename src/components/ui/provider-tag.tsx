"use client";

import { BrandIcon } from "@/components/ui/brand-icon";
import { useOperator } from "@/features/workspace/operator-context";
import { providerOf } from "@/lib/models";

/** Small tag that says which key pays for a model. */
export function ProviderTag({ model, sandbox }: { model: string; sandbox?: boolean }) {
  const operator = useOperator();
  if (!operator) return null;
  const p = sandbox ? "Sandbox" : providerOf(model);
  return (
    <span className="tag">
      {p !== "Sandbox" && (
        <BrandIcon platform={p === "DeepSeek" ? "deepseek" : "openrouter"} className="h-3 w-3" />
      )}
      {p === "DeepSeek" ? "DeepSeek" : p === "Sandbox" ? "Sandbox" : "Free"}
    </span>
  );
}
