import { NextResponse } from "next/server";
import { isOperator } from "@/server/auth/operator";
import { repo } from "@/server/db/repository";
import {
  buildCompanyContextBlock,
  callOpenRouter,
  generateSandboxDepartmentOutput,
} from "@/server/ai/model-router";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      prompt?: string;
      forceSandbox?: boolean;
    };

    const snap = await repo.getFullSnapshot();
    const agent = snap.agents.find((a) => a.id === id);
    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }
    const company = snap.companies.find((c) => c.id === agent.companyId);
    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }
    const memories = snap.memories.filter((m) => m.companyId === company.id);
    const prompt =
      body.prompt?.trim() ||
      `Provide a quick 3-bullet status recommendation for ${company.name} from your department perspective.`;

    const result = await callOpenRouter({
      primaryModel: agent.primaryModel,
      fallbackModels: agent.fallbackModels,
      systemPrompt: agent.systemPrompt,
      userPrompt: `${buildCompanyContextBlock(company, memories)}\n\nCEO QUICK TEST REQUEST:\n${prompt}`,
      temperature: agent.temperature,
      maxTokens: 550,
      forceSandbox: isOperator(request) ? body.forceSandbox : false,
      sandboxGenerator: () =>
        generateSandboxDepartmentOutput({
          company,
          agent,
          objective: prompt,
          department: agent.department,
          priorSummary: "",
        }),
    });

    if (!isOperator(request)) {
      return NextResponse.json({ result: { ...result, modelUsed: "", costUsd: 0, tokensUsed: 0, fallbackTriggered: false } });
    }
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Agent test failed" },
      { status: 500 }
    );
  }
}
