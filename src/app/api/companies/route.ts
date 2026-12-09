import { NextResponse } from "next/server";
import { z } from "zod";
import { maskConnectorForClient, repo } from "@/server/db/repository";

const createCompanySchema = z.object({
  name: z.string().min(2).max(80),
  tagline: z.string().min(2).max(160),
  industry: z.string().min(2).max(80),
  brandColor: z.string().optional(),
  accentColor: z.string().optional(),
  mission: z.string().min(5).max(500),
  targetAudience: z.string().min(3).max(300),
  brandVoice: z.string().min(3).max(300),
  prohibitedTerms: z.string().optional(),
  websiteUrl: z.string().optional(),
  products: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = createCompanySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid company payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await repo.createCompany(parsed.data);
    return NextResponse.json(
      {
        company: result.company,
        agents: result.agents,
        connectors: result.connectors.map(maskConnectorForClient),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create company" },
      { status: 500 }
    );
  }
}
