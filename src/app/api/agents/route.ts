import { NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/server/db/repository";
import { isOperator, redactAgent } from "@/server/auth/operator";
import { DEFAULT_ROUTING } from "@/server/db/seed-data";

const createAgentSchema = z.object({
  companyId: z.string().min(1),
  name: z.string().min(2).max(80),
  roleTitle: z.string().min(2).max(100),
  department: z.enum(["executive", "research", "marketing", "design", "development", "qa", "leads", "social_media", "hr"]),
  reportsToId: z.string().nullable().optional(),
  avatarInitials: z.string().min(1).max(3).optional(),
  description: z.string().min(4).max(300),
  systemPrompt: z.string().min(10).max(3000),
  primaryModel: z.string().min(2).optional(),
  fallbackModels: z.array(z.string()).optional(),
  temperature: z.number().min(0).max(1.5).optional(),
  tools: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = createAgentSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid agent payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const operator = isOperator(request);
    // Clients hire people, the operator decides which model they run on.
    const route = DEFAULT_ROUTING[d.department];
    const primaryModel = operator && d.primaryModel ? d.primaryModel : route.primaryModel;
    const fallbackModels = operator && d.fallbackModels ? d.fallbackModels : route.fallbackModels;
    const initials =
      d.avatarInitials ||
      d.name
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    const agent = await repo.createAgent({
      companyId: d.companyId,
      name: d.name.trim(),
      roleTitle: d.roleTitle.trim(),
      department: d.department,
      reportsToId: d.reportsToId ?? null,
      avatarInitials: initials,
      description: d.description.trim(),
      systemPrompt: d.systemPrompt.trim(),
      primaryModel,
      fallbackModels,
      temperature: d.temperature ?? 0.5,
      tools: d.tools ?? ["company_brain_read"],
      status: "active",
    });

    return NextResponse.json({ agent: operator ? agent : redactAgent(agent) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create agent" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    if (!isOperator(request)) {
      return NextResponse.json({ error: "Only the operator can change model routing." }, { status: 403 });
    }
    const body = (await request.json()) as { companyId?: string; preset?: "free" | "pro" };
    if (!body.companyId || (body.preset !== "free" && body.preset !== "pro")) {
      return NextResponse.json({ error: "companyId and preset ('free'|'pro') required" }, { status: 400 });
    }
    const agents = await repo.applyModelPreset(body.companyId, body.preset);
    return NextResponse.json({ agents });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to apply preset" },
      { status: 500 }
    );
  }
}
