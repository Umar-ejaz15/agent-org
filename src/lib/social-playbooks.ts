import type { ApprovalPlatform } from "@/types/domain";

export type SocialChannel = "linkedin" | "instagram" | "facebook" | "x" | "whatsapp";

export interface PlatformPlaybook {
  id: SocialChannel;
  name: string;
  idealFormat: string;
  maxChars: number;
  idealLengthLabel: string;
  hashtagRule: string;
  maxHashtags: number;
  hookRule: string;
  structure: string[];
  ctaStyle: string;
  avoid: string[];
  promptDirective: string;
}

export const SOCIAL_PLAYBOOKS: Record<SocialChannel, PlatformPlaybook> = {
  linkedin: {
    id: "linkedin",
    name: "LinkedIn",
    idealFormat: "4:5 Portrait or 1:1 Square graphic + scannable founder post",
    maxChars: 3000,
    idealLengthLabel: "150 to 240 words",
    hashtagRule: "3 to 5 specific niche hashtags at the very bottom",
    maxHashtags: 5,
    hookRule: "First 2 lines (under 140 chars total) must earn the click on '...see more'. Open with a sharp observation, real tension, or concrete takeaway.",
    structure: [
      "Line 1-2 (Before the fold): Crisp contrarian or proof-first hook under 140 chars.",
      "Blank line, then 1 short sentence framing the real problem your audience faces.",
      "3 to 4 crisp, scannable takeaways or steps (1 sentence per line, generous whitespace).",
      "Closing line: Genuine discussion question or soft invitation (never pushy).",
    ],
    ctaStyle: "Ask a direct peer-level question or invite comments (keep external links out of the main body or mention them naturally at the end).",
    avoid: [
      "Never open with 'I am thrilled to announce', 'Excited to share', or 'In today's fast-paced world'.",
      "No wall-of-text paragraphs (max 2 sentences per paragraph).",
      "No em dashes, en dashes, or corporate buzzwords.",
    ],
    promptDirective:
      "LINKEDIN PLAYBOOK: Write 150-240 words. Lines 1-2 MUST be a sharp scroll-stopping hook under 140 chars before the '...see more' fold. Use single-line/two-line scannable paragraphs with blank lines between them, 3-4 concrete takeaways, and end with an engaging peer question. Include 3-5 niche hashtags in the hashtags array. Zero 'thrilled to announce' openings, zero em/en dashes.",
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    idealFormat: "4:5 Portrait (1080x1350) or 1:1 Square (1080x1080) Design PNG",
    maxChars: 2200,
    idealLengthLabel: "60 to 140 words",
    hashtagRule: "5 to 8 tiered hashtags (niche + category + brand)",
    maxHashtags: 8,
    hookRule: "First line (under 115 chars) complements the attached graphic without repeating the headline word-for-word.",
    structure: [
      "Line 1 (Before '...more'): Punchy visual-companion hook under 115 chars.",
      "2-3 short lines unpacking the story, craft, or benefit behind the graphic.",
      "Optional 3 concise scannable points.",
      "Explicit engagement CTA: 'Save this post', 'Share with a teammate', or 'DM us [WORD]'.",
    ],
    ctaStyle: "Drive saves, shares, or keyword DMs rather than raw unclickable URLs (say 'link in bio' if pointing to a site).",
    avoid: [
      "Do not paste long raw URLs in Instagram captions (they are not clickable).",
      "Do not repeat the exact words on the image as the first sentence.",
      "No em dashes or generic filler.",
    ],
    promptDirective:
      "INSTAGRAM PLAYBOOK: Write 60-140 words. First line under 115 chars must hook the reader AND complement (not copy) the attached design graphic. Follow with 2-3 punchy lines of value and an explicit save/share/DM trigger CTA ('Save this', 'Link in bio', or 'Comment/DM'). Include 5-8 targeted hashtags in the hashtags array. Never paste raw URLs in the caption.",
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    idealFormat: "1:1 Square or 1.91:1 Landscape Design PNG",
    maxChars: 2000,
    idealLengthLabel: "70 to 150 words",
    hashtagRule: "1 to 3 light hashtags max (Facebook penalizes hashtag stuffing)",
    maxHashtags: 3,
    hookRule: "Warm, human, community-first opening in 1-2 conversational sentences.",
    structure: [
      "Friendly, relatable opening sentence or question directly addressing your community.",
      "Clear story or announcement in plain everyday language (2 short paragraphs).",
      "Simple direct CTA inviting replies, tags, or visits.",
    ],
    ctaStyle: "Invite community replies ('What do you think?', 'Tell us in the comments') or share a clean link.",
    avoid: [
      "Never stuff 10 hashtags (max 3).",
      "Avoid stiff B2B jargon; keep it conversational and approachable.",
      "Zero em dashes.",
    ],
    promptDirective:
      "FACEBOOK PLAYBOOK: Write 70-150 words in a warm, conversational, community-first voice. Open with a relatable question or direct announcement in 1-2 sentences, explain clearly in 2 short paragraphs, and close with a comment-inviting CTA. Use at most 1-3 hashtags in the hashtags array. Zero em/en dashes.",
  },
  x: {
    id: "x",
    name: "X (Twitter)",
    idealFormat: "16:9 / 3:1 Banner or 1:1 Square Design PNG",
    maxChars: 280,
    idealLengthLabel: "140 to 240 characters (strict max 280)",
    hashtagRule: "0 to 2 crisp hashtags max (organic X favors minimal tags)",
    maxHashtags: 2,
    hookRule: "Lead immediately with the sharpest single insight, contrarian claim, or concrete takeaway.",
    structure: [
      "Single sharp thesis sentence OR 3 stacked punchy lines.",
      "Zero preamble, zero fluff, zero sign-off.",
      "Leave room under 280 characters including hashtags.",
    ],
    ctaStyle: "Crisp direct point or short link/question if needed; let the insight earn reposts.",
    avoid: [
      "NEVER exceed 280 characters total including hashtags.",
      "Never use more than 2 hashtags.",
      "No corporate fluff or em dashes.",
    ],
    promptDirective:
      "X (TWITTER) PLAYBOOK: STRICT MAX 240 characters for content (so content + hashtags NEVER exceeds 280 characters total). Deliver ONE sharp, punchy insight or stacked 3-line observation. Max 0-2 hashtags. Zero filler, zero em/en dashes.",
  },
  whatsapp: {
    id: "whatsapp",
    name: "WhatsApp Business",
    idealFormat: "1:1 Square or crisp text-first broadcast",
    maxChars: 450,
    idealLengthLabel: "30 to 55 words",
    hashtagRule: "Zero hashtags (WhatsApp is personal messaging)",
    maxHashtags: 0,
    hookRule: "Direct, personal, high-trust 1-sentence opener like a note from a founder.",
    structure: [
      "1 short personal greeting/opener stating what is live or relevant.",
      "1 concrete line with the core detail.",
      "Clear 1-word reply trigger (e.g., 'Reply YES to reserve' or 'Reply DETAILS for info').",
    ],
    ctaStyle: "Single-word reply trigger so recipients can respond in 2 seconds.",
    avoid: [
      "ZERO hashtags.",
      "Never exceed 55 words.",
      "No stiff marketing slogans or em dashes.",
    ],
    promptDirective:
      "WHATSAPP PLAYBOOK: STRICT MAX 55 words. Write like a concise, warm VIP message from the founder in 2-3 short lines. End with a clear single-word reply trigger (e.g. 'Reply YES'). Hashtags array MUST be empty []. Zero em/en dashes.",
  },
};

export const ALL_SOCIAL_CHANNELS: SocialChannel[] = ["linkedin", "instagram", "facebook", "x", "whatsapp"];

export function buildSocialPlaybookPrompt(platforms: ApprovalPlatform[]): string {
  const valid = platforms.filter((p): p is SocialChannel => p in SOCIAL_PLAYBOOKS);
  const list = valid.length ? valid : (["linkedin", "instagram"] as SocialChannel[]);
  return [
    "PLATFORM-SPECIFIC WRITING PLAYBOOKS (FOLLOW EACH CHANNEL'S EXACT FORMAT, LENGTH & STYLE):",
    ...list.map((p) => `- ${SOCIAL_PLAYBOOKS[p].promptDirective}`),
  ].join("\n");
}

export interface SocialComplianceCheck {
  ok: boolean;
  charCount: number;
  wordCount: number;
  checks: Array<{ label: string; pass: boolean }>;
}

export function checkSocialCompliance(
  platform: string,
  content: string,
  hashtags: string[]
): SocialComplianceCheck {
  const text = content.trim();
  const full = hashtags.length ? `${text}\n\n${hashtags.join(" ")}` : text;
  const charCount = full.length;
  const wordCount = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const hasDashes = /[\u2013\u2014]/.test(text);
  const pb = SOCIAL_PLAYBOOKS[platform as SocialChannel];

  if (!pb) {
    return { ok: !hasDashes, charCount, wordCount, checks: [{ label: "Zero em/en dashes", pass: !hasDashes }] };
  }

  const checks: Array<{ label: string; pass: boolean }> = [
    { label: "Zero em/en dashes", pass: !hasDashes },
    { label: `Under ${pb.maxChars} chars (${charCount}/${pb.maxChars})`, pass: charCount <= pb.maxChars },
    {
      label: pb.maxHashtags === 0 ? "Zero hashtags" : `<= ${pb.maxHashtags} hashtags (${hashtags.length})`,
      pass: hashtags.length <= pb.maxHashtags,
    },
  ];

  if (platform === "linkedin") {
    const firstLine = text.split("\n")[0] || "";
    checks.push({ label: "Fold hook <= 140 chars", pass: firstLine.length > 0 && firstLine.length <= 150 });
  } else if (platform === "instagram") {
    const firstLine = text.split("\n")[0] || "";
    checks.push({ label: "Visual opener <= 125 chars", pass: firstLine.length > 0 && firstLine.length <= 125 });
  } else if (platform === "whatsapp") {
    checks.push({ label: `Concise <= 60 words (${wordCount}w)`, pass: wordCount <= 60 });
  }

  return {
    ok: checks.every((c) => c.pass),
    charCount,
    wordCount,
    checks,
  };
}
