import "server-only";

/**
 * Independent QA reviewer on OpenAI. QA uses a different model family from the teams that make the work
 * (DeepSeek), so it catches mistakes the makers are blind to. Set OPENAI_API_KEY; OPENAI_QA_MODEL is optional.
 */
export function isOpenAiQaConfigured() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

const MODELS = () =>
  Array.from(new Set([process.env.OPENAI_QA_MODEL?.trim(), "gpt-5-mini", "gpt-4.1-mini", "gpt-4o-mini"].filter(Boolean) as string[]));

export interface OpenAiJsonResult {
  content: string;
  model: string;
  tokens: number;
  durationMs: number;
}

/** One JSON-mode chat call, trying the configured model and then older ones if the account lacks it. */
export async function callOpenAiJson(params: {
  system: string;
  user: string;
  /** PNG or JPEG data URLs for vision review. */
  images?: string[];
  maxTokens?: number;
}): Promise<OpenAiJsonResult> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error("OPENAI_API_KEY is not set.");
  const start = Date.now();
  const userContent = params.images?.length
    ? [{ type: "text", text: params.user }, ...params.images.map((url) => ({ type: "image_url", image_url: { url, detail: "low" } }))]
    : params.user;
  let lastError = "OpenAI QA failed.";
  for (const model of MODELS()) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: params.system },
            { role: "user", content: userContent },
          ],
          response_format: { type: "json_object" },
          max_completion_tokens: params.maxTokens ?? 4000,
        }),
        signal: AbortSignal.timeout(90000),
      });
      const data = (await res.json().catch(() => ({}))) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { total_tokens?: number };
        error?: { message?: string; code?: string };
      };
      if (!res.ok) {
        lastError = data.error?.message || `OpenAI returned ${res.status}.`;
        // Try the next model only when this one is unavailable to the account; stop on auth or quota errors.
        if (res.status === 404 || data.error?.code === "model_not_found" || /model/i.test(lastError)) continue;
        throw new Error(lastError);
      }
      const content = data.choices?.[0]?.message?.content ?? "";
      if (!content.trim()) {
        lastError = "OpenAI returned an empty review.";
        continue;
      }
      return { content, model: `openai:${model}`, tokens: data.usage?.total_tokens ?? 0, durationMs: Date.now() - start };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (!/model/i.test(lastError)) break;
    }
  }
  throw new Error(lastError);
}
