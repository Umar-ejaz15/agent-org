import { NextResponse } from "next/server";

export const maxDuration = 180;
import { repo } from "@/server/db/repository";
import { forStream, reviseApprovalWithAgent } from "@/server/missions/mission-engine";
import { isOperator, redactApproval } from "@/server/auth/operator";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      feedback?: string;
      forceSandbox?: boolean;
    };

    if (!body.feedback?.trim()) {
      return NextResponse.json({ error: "Revision feedback is required" }, { status: 400 });
    }

    const snap = await repo.getFullSnapshot();
    const approval = snap.approvals.find((a) => a.id === id);
    if (!approval) {
      return NextResponse.json({ error: "Approval item not found" }, { status: 404 });
    }
    const company = snap.companies.find((c) => c.id === approval.companyId);
    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const agent =
      snap.agents.find(
        (a) => a.companyId === company.id && a.department === approval.department
      ) ?? snap.agents.find((a) => a.companyId === company.id);

    if (!agent) {
      return NextResponse.json({ error: "No agent available for revision" }, { status: 404 });
    }

    const revised = await reviseApprovalWithAgent({
      company,
      agent,
      approval,
      feedback: body.feedback.trim(),
      forceSandbox: isOperator(request) ? body.forceSandbox : false,
    });

    return NextResponse.json({ approval: forStream(isOperator(request) ? revised : redactApproval(revised)) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Revision failed" },
      { status: 500 }
    );
  }
}
