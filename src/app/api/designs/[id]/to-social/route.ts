import { NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/server/db/repository";
import { isOperator } from "@/server/auth/operator";
import { getBudgetStatus, PAUSED_MESSAGE } from "@/server/budget";
import { buildCompanyContextBlock, callOpenRouter, DEFAULT_DEEPSEEK_MODEL, stripDashes } from "@/server/ai/model-router";
import { isCloudinaryConfigured, uploadPngBuffer } from "@/server/media/cloudinary";
import { renderDesign } from "@/server/media/design-image";
import { renderSvg } from "@/server/media/svg-design";
import { publishPost } from "@/server/approvals/publish-post";
import { buildSkillPromptBlock } from "@/server/skills/registry";
import { buildSocialPlaybookPrompt, SOCIAL_PLAYBOOKS, type SocialChannel } from "@/server/social/platform-playbooks";
import type { ApprovalItem, ApprovalPlatform } from "@/types/domain";

export const maxDuration = 90;

const BodySchema = z.object({
  designIndex: z.number().int().min(0).max(10).default(0),
  platforms: z
    .array(z.enum(["linkedin", "instagram", "facebook", "x", "whatsapp"]))
    .min(1)
    .max(5),
  angle: z.string().max(600).optional(),
  publishNow: z.boolean().optional(),
  forceSandbox: z.boolean().optional(),
});

const PLATFORM_LABEL: Record<string, string> = {
  linkedin: "LinkedIn",
  instagram: "Instagram",
  facebook: "Facebook",
  x: "X (Twitter)",
  whatsapp: "WhatsApp",
};

interface GeneratedPost {
  platform: ApprovalPlatform;
  title: string;
  content: string;
  hashtags: string[];
}

function parseArray(raw: string): GeneratedPost[] | null {
  try {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : raw.trim();
    const a = candidate.indexOf("[");
    const b = candidate.lastIndexOf("]");
    if (a === -1 || b === -1) return null;
    const parsed = JSON.parse(candidate.slice(a, b + 1)) as GeneratedPost[];
    return Array.isArray(parsed) && parsed.length ? parsed.filter((p) => p && p.platform && p.content) : null;
  } catch {
    return null;
  }
}

/**
 * Turns any finished Design option into platform-native Social Media posts using the actual Design graphic,
 * written by the Social Media Agent and optionally published directly through configured Connectors.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = BodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Select at least one social platform.", details: parsed.error.flatten() }, { status: 400 });
    }
    const { designIndex, platforms, angle, publishNow } = parsed.data;
    const forceSandbox = isOperator(request) ? parsed.data.forceSandbox : false;

    const approval = await repo.getApproval(id);
    if (!approval || approval.artifact?.kind !== "design") {
      return NextResponse.json({ error: "Design deliverable not found." }, { status: 404 });
    }
    const variant = approval.artifact.variants[designIndex];
    if (!variant) {
      return NextResponse.json({ error: "Selected design option not found." }, { status: 404 });
    }

    const snap = await repo.getFullSnapshot();
    const company = snap.companies.find((c) => c.id === approval.companyId);
    if (!company) return NextResponse.json({ error: "Company not found." }, { status: 404 });

    const budget = await getBudgetStatus(company.id).catch(() => null);
    if (budget?.paused) return NextResponse.json({ error: PAUSED_MESSAGE, paused: true }, { status: 402 });

    const socialAgent = snap.agents.find((a) => a.companyId === company.id && a.department === "social_media");
    const memories = snap.memories.filter((m) => m.companyId === company.id);

    // Pre-host the exact Design PNG on Cloudinary if configured so live Instagram/Facebook/LinkedIn posts have a public URL immediately
    let hostedImageUrl: string | undefined;
    if (isCloudinaryConfigured()) {
      try {
        const png = variant.svg
          ? await renderSvg(variant.svg)
          : Buffer.from(await renderDesign(variant, company, approval.id).arrayBuffer());
        hostedImageUrl = await uploadPngBuffer(png, company.slug, `${approval.id}-opt-${designIndex + 1}`);
      } catch (e) {
        console.warn("[design-to-social] Cloudinary pre-upload failed:", e);
      }
    }

    const fallbackPosts = (): GeneratedPost[] =>
      platforms.map((platform) => {
        const tag = `#${company.name.replace(/[^a-zA-Z0-9]/g, "")}`;
        const baseHeadline = stripDashes(variant.headline);
        const baseSub = stripDashes(variant.subheadline || company.tagline);
        if (platform === "x") {
          return {
            platform,
            title: `${company.name}: ${baseHeadline} (X)`,
            content: `${baseHeadline}. ${baseSub}${variant.cta ? ` ${variant.cta}.` : ""}`.slice(0, 240),
            hashtags: [tag],
          };
        }
        if (platform === "whatsapp") {
          return {
            platform,
            title: `${company.name}: ${baseHeadline} (WhatsApp)`,
            content: `${baseHeadline}. ${baseSub}. ${variant.cta || "Reply here to learn more."}`.slice(0, 220),
            hashtags: [],
          };
        }
        return {
          platform,
          title: `${company.name}: ${baseHeadline} (${PLATFORM_LABEL[platform]})`,
          content: `${baseHeadline}\n\n${baseSub}\n\n${angle ? `${angle.trim()}\n\n` : ""}${variant.cta || `Learn more at ${company.websiteUrl || company.name}`}.`,
          hashtags: [tag, `#${company.industry.replace(/[^a-zA-Z0-9]/g, "").slice(0, 20) || "Business"}`],
        };
      });

    const systemPrompt =
      socialAgent?.systemPrompt ||
      `You are Social Media Lead at ${company.name}.\n\n${buildSkillPromptBlock("social_media")}`;

    const completion = await callOpenRouter({
      primaryModel: socialAgent?.primaryModel || DEFAULT_DEEPSEEK_MODEL,
      fallbackModels: socialAgent?.fallbackModels || ["nvidia/nemotron-3.5-lightning:free", "openrouter/free"],
      systemPrompt,
      userPrompt: [
        buildCompanyContextBlock(company, memories),
        ``,
        `FINISHED DESIGN GRAPHIC BEING ATTACHED TO THESE POSTS:`,
        `- Format: ${variant.format}`,
        `- Headline on graphic: ${variant.headline}`,
        variant.subheadline ? `- Subheadline on graphic: ${variant.subheadline}` : "",
        variant.cta ? `- CTA on graphic: ${variant.cta}` : "",
        variant.concept ? `- Visual concept: ${variant.concept}` : "",
        angle ? `- Owner's specific caption direction: ${angle}` : "",
        ``,
        `TASK: Write platform-native social media posts paired with this exact Design image for ONLY these platforms: ${platforms.join(", ")}.`,
        ``,
        buildSocialPlaybookPrompt(platforms),
        ``,
        `Rules:`,
        `- Match the exact message on the Design graphic. Do not invent prices, dates, or stats not shown or in company facts.`,
        `- Zero em dashes or en dashes. Zero AI buzzwords.`,
        `Return ONLY a JSON array in \`\`\`json\`\`\`: [{ "platform": "linkedin|instagram|facebook|x|whatsapp", "title": "...", "content": "...", "hashtags": ["#tag"] }]`,
      ]
        .filter(Boolean)
        .join("\n"),
      temperature: 0.6,
      maxTokens: 1600,
      forceSandbox,
      sandboxGenerator: () => "```json\n" + JSON.stringify(fallbackPosts(), null, 2) + "\n```",
    });

    const posts = parseArray(completion.content) ?? fallbackPosts();
    const created: ApprovalItem[] = [];
    const publishResults: Array<{ id: string; platform: string; success: boolean; message: string; url?: string | null }> = [];

    for (const p of posts) {
      const targetPlatform: SocialChannel = platforms.includes(p.platform as SocialChannel)
        ? (p.platform as SocialChannel)
        : platforms[0];
      const pb = SOCIAL_PLAYBOOKS[targetPlatform];
      const hashtags = Array.isArray(p.hashtags)
        ? p.hashtags.map((h) => String(h).trim()).filter(Boolean).slice(0, pb.maxHashtags)
        : [];
      let content = stripDashes(p.content).trim();
      if (targetPlatform === "x") {
        const tagSpace = hashtags.length ? hashtags.join(" ").length + 2 : 0;
        const maxBody = Math.max(80, 280 - tagSpace);
        if (content.length > maxBody) content = `${content.slice(0, maxBody - 3).trim()}...`;
      }
      const item = await repo.createApproval({
        companyId: company.id,
        missionId: approval.missionId,
        agentName: socialAgent?.name || "Social Media (Design-to-Post & Publishing)",
        department: "social_media",
        platform: targetPlatform,
        title: stripDashes(p.title || `${variant.headline} (${PLATFORM_LABEL[targetPlatform]})`),
        content,
        hashtags,
        visualPrompt: `Attached Design Option ${designIndex + 1}: ${variant.headline}`,
        visualCardData: {
          headline: variant.headline,
          subheadline: variant.subheadline || company.tagline,
          badge: variant.badge || company.name,
          bgFrom: variant.background || company.brandColor,
          bgTo: variant.accent || company.accentColor,
          designApprovalId: approval.id,
          designIndex,
          sourceDesignUrl: `/api/designs/${approval.id}/${designIndex}`,
          ...(hostedImageUrl ? { imageUrl: hostedImageUrl } : {}),
        },
        artifact: null,
        status: "pending",
        revisionNotes: null,
        publishedUrl: null,
        publishResponse: null,
        publishedAt: null,
      });

      if (publishNow) {
        const res = await publishPost(item);
        created.push(res.approval ?? item);
        publishResults.push({
          id: item.id,
          platform: targetPlatform,
          success: res.publishResult.success,
          message: res.publishResult.message,
          url: res.publishResult.externalUrl,
        });
      } else {
        created.push(item);
      }
    }

    return NextResponse.json({
      approvals: created,
      publishResults,
      message: publishNow
        ? `Created and published ${created.length} social post${created.length === 1 ? "" : "s"} with your Design image.`
        : `Created ${created.length} social post draft${created.length === 1 ? "" : "s"} attached to Design Option ${designIndex + 1}.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not send design to Social Media." },
      { status: 500 }
    );
  }
}
