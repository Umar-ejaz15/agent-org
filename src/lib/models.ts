import type { OpenRouterModelOption } from "@/types/domain";

const MODEL_LABELS: Record<string, string> = {
  "openrouter/free": "Free router",
  "deepseek:deepseek-flash": "DeepSeek V4.1 Flash",
  "deepseek:deepseek-v4-pro": "DeepSeek V4 Pro",
};

export function shortModel(id: string, catalog?: OpenRouterModelOption[]) {
  const clean = id.replace(/ \(resilience-fallback\)$/, "");
  const known = catalog?.find((m) => m.id === clean)?.label ?? MODEL_LABELS[clean];
  if (known) return known;
  return clean.replace(/^deepseek:/, "").replace(/^[^/]+\//, "").replace(/:free$/, "");
}

export function isFreeModel(id: string) {
  return id.endsWith(":free") || id === "openrouter/free";
}

export function isDeepSeek(id: string) {
  return id.startsWith("deepseek:");
}

export function providerOf(id: string): "DeepSeek" | "OpenRouter free" | "Sandbox" {
  if (id.endsWith("(resilience-fallback)")) return "Sandbox";
  return isDeepSeek(id) ? "DeepSeek" : "OpenRouter free";
}
