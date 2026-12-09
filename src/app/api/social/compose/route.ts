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
import type { ApprovalItem, ApprovalPlatform, DesignVariant } from "@/types/domain";

export const maxDuration = 90;

const ComposeSchema = z.object({
  companyId: z.string().min(1),
  platforms: z.array(z.enum(["linkedin", "instagram", "facebook", "x", "whatsapp"])).min(1).max(5),
  topic: z.string().max(1500).optional().default(""),
  designApprovalId: z.string().max(120).nullish(),
  designIndex: z.number().int().min(0).max(10).optional().default(0),
  publishNow: z.boolean().optional().default(false),
  forceSandbox: z.boolean().optional(),
});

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
 * Social Media Studio compose endpoint:
 * Combines an optional Approved Company Design PNG + topic with strict per-platform writing playbooks
 * (LinkedIn, Instagram, Facebook, X, WhatsApp), saves drafts to Inbox, and optionally publishes immediately.
 */
export async function POST(request: Request) {
  try {
    const parsed = ComposeSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select at least one platform and enter a topic or choose an approved design.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { companyId, platforms, topic, designApprovalId, designIndex, publishNow } = parsed.data;
    const forceSandbox = isOperator(request) ? parsed.data.forceSandbox : false;

    const snap = await repo.getFullSnapshot();
    const company = snap.companies.find((c) => c.id === companyId);
    if (!company) return NextResponse.json({ error: "Company not found." }, { status: 404 });

    // Budget enforcement guard
    const budget = await getBudgetStatus(company.id).catch(() => null);
    if (budget?.paused) return NextResponse.json({ error: PAUSED_MESSAGE, paused: true }, { status: 402 });

    // Resolve optional attached Approved Design (strictly verified to belong to this company!)
    let designApproval: ApprovalItem | null = null;
    let variant: DesignVariant | null = null;
    if (designApprovalId) {
      const candidate = snap.approvals.find(
        (a) => a.id === designApprovalId && a.companyId === company.id && a.artifact?.kind === "design"
      );
      if (!candidate || candidate.artifact?.kind !== "design") {
        return NextResponse.json({ error: "Selected design not found for this company." }, { status: 404 });
      }
      const v = candidate.artifact.variants[designIndex];
      if (!v) return NextResponse.json({ error: "Selected design option not found." }, { status: 404 });
      designApproval = candidate;
      variant = v;
    }

    if (!topic.trim() && !variant) {
      return NextResponse.json(
        { error: "Pick an approved design or write what you want to post about." },
        { status: 400 }
      );
    }

    const socialAgent = snap.agents.find((a) => a.companyId === company.id && a.department === "social_media");
    const memories = snap.memories.filter((m) => m.companyId === company.id);

    // Pre-host attached Design PNG on Cloudinary if configured
    let hostedImageUrl: string | undefined;
    if (designApproval && variant && isCloudinaryConfigured()) {
      try {
        const png = variant.svg
          ? await renderSvg(variant.svg)
          : Buffer.from(await renderDesign(variant, company, designApproval.id).arrayBuffer());
        hostedImageUrl = await uploadPngBuffer(png, company.slug, `${designApproval.id}-opt-${designIndex + 1}`);
      } catch (e) {
        console.warn("[social/compose] Cloudinary pre-upload failed:", e);
      }
    }

    const fallbackPosts = (): GeneratedPost[] =>
      platforms.map((platform) => {
        const pb = SOCIAL_PLAYBOOKS[platform];
        const tag = `#${company.name.replace(/[^a-zA-Z0-9]/g, "")}`;
        const leadLine = stripDashes(variant?.headline || topic.trim() || company.tagline);
        const detailLine = stripDashes(variant?.subheadline || topic.trim() || company.mission);
        if (platform === "x") {
          return {
            platform,
            title: `${company.name}: ${leadLine.slice(0, 42)} (X)`,
            content: `${leadLine}. ${detailLine}`.slice(0, 230),
            hashtags: [tag],
          };
        }
        if (platform === "whatsapp") {
          return {
            platform,
            title: `${company.name}: ${leadLine.slice(0, 42)} (WhatsApp)`,
            content: `${leadLine}\n\n${detailLine.slice(0, 140)}\n\nReply YES if you want early access or details.`,
            hashtags: [],
          };
        }
        return {
          platform,
          title: `${company.name}: ${leadLine.slice(0, 45)} (${pb.name})`,
          content: `${leadLine}\n\n${detailLine}\n\n${variant?.cta || `Visit ${company.websiteUrl || company.name} or drop a comment below.`}`,
          hashtags: [tag, `#${company.industry.replace(/[^a-zA-Z0-9]/g, "").slice(0, 20) || "Growth"}`].slice(0, pb.maxHashtags),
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
        variant
          ? [
              `ATTACHED APPROVED DESIGN GRAPHIC (this exact image will accompany the post):`,
              `- Format: ${variant.format}`,
              `- Headline on image: ${variant.headline}`,
              variant.subheadline ? `- Subheadline on image: ${variant.subheadline}` : "",
              variant.cta ? `- CTA on image: ${variant.cta}` : "",
              variant.concept ? `- Visual concept: ${variant.concept}` : "",
            ]
              .filter(Boolean)
              .join("\n")
          : `NO DESIGN ATTACHED: create crisp platform-native text posts (plus a flat editorial card header).`,
        topic.trim() ? `OWNER TOPIC / DIRECTION: ${topic.trim()}` : "",
        ``,
        buildSocialPlaybookPrompt(platforms),
        ``,
        `GROUNDING RULES: Never invent prices, discounts, customer quotes, or metrics not in the company facts or owner direction. Zero em dashes or en dashes.`,
        `Return ONLY a JSON array in \`\`\`json\`\`\`: [{ "platform": "linkedin|instagram|facebook|x|whatsapp", "title": "...", "content": "...", "hashtags": ["#tag"] }]`,
      ]
        .filter(Boolean)
        .join("\n"),
      temperature: 0.6,
      maxTokens: 2200,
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
      let content = stripDashes(p.content).trim();
      const hashtags = Array.isArray(p.hashtags)
        ? p.hashtags
            .map((h) => String(h).trim())
            .filter(Boolean)
            .map((h) => (h.startsWith("#") ? h : `#${h}`))
            .slice(0, pb.maxHashtags)
        : [];
      if (targetPlatform === "x") {
        const tagSpace = hashtags.length ? hashtags.join(" ").length + 2 : 0;
        const maxBody = Math.max(80, 280 - tagSpace);
        if (content.length > maxBody) content = `${content.slice(0, maxBody - 3).trim()}...`;
      }

      const item = await repo.createApproval({
        companyId: company.id,
        missionId: designApproval?.missionId ?? null,
        agentName: socialAgent?.name || "Social Media (Design-to-Post & Publishing)",
        department: "social_media",
        platform: targetPlatform,
        title: stripDashes(p.title || `${variant?.headline || topic.slice(0, 40) || company.name} (${pb.name})`),
        content,
        hashtags,
        visualPrompt: variant
          ? `Attached Approved Design Option ${designIndex + 1}: ${variant.headline}`
          : `Flat editorial card: ${company.name}`,
        visualCardData: variant && designApproval
          ? {
              headline: variant.headline,
              subheadline: variant.subheadline || company.tagline,
              badge: variant.badge || company.name,
              bgFrom: variant.background || "#f6f5f0",
              bgTo: variant.accent || company.brandColor,
              designApprovalId: designApproval.id,
              designIndex,
              sourceDesignUrl: `/api/designs/${designApproval.id}/${designIndex}`,
              ...(hostedImageUrl ? { imageUrl: hostedImageUrl } : {}),
            }
          : {
              headline: (topic.trim() || company.tagline).slice(0, 65),
              subheadline: company.tagline,
              badge: company.name.toUpperCase(),
              bgFrom: "#f6f5f0",
              bgTo: company.brandColor,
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
        ? `Generated & published ${created.length} platform-native post${created.length === 1 ? "" : "s"}.`
        : `Generated ${created.length} platform-native draft${created.length === 1 ? "" : "s"} following each channel's playbook.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not compose social posts." },
      { status: 500 }
    );
  }
}
