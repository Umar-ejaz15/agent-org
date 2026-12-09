import crypto from "node:crypto";
import type { ApprovalItem, ApprovalPlatform, Connector, ConnectorPlatform } from "@/types/domain";

export interface ConnectorPublishResult {
  success: boolean;
  mode: "live" | "sandbox";
  externalId: string | null;
  externalUrl: string | null;
  message: string;
}

export interface ConnectorTestResult {
  ok: boolean;
  mode: "live" | "sandbox";
  message: string;
  accountLabel?: string;
}

export function getConfiguredEnvConnectors(): ConnectorPlatform[] {
  const configured: ConnectorPlatform[] = [];
  if (process.env.LINKEDIN_ACCESS_TOKEN && process.env.LINKEDIN_AUTHOR_URN) {
    configured.push("linkedin");
  }
  if (process.env.META_PAGE_ACCESS_TOKEN && process.env.META_FACEBOOK_PAGE_ID) {
    configured.push("facebook");
  }
  if (process.env.META_PAGE_ACCESS_TOKEN && process.env.META_INSTAGRAM_ACCOUNT_ID) {
    configured.push("instagram");
  }
  if (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    configured.push("whatsapp");
  }
  if (process.env.UNIFIED_WEBHOOK_URL) {
    configured.push("webhook");
  }
  return configured;
}

function resolveCred(
  connector: Connector | null,
  configKey: string,
  envKey: string
): string {
  const fromDb = connector?.config?.[configKey]?.trim();
  if (fromDb && !fromDb.includes("••••")) return fromDb;
  return process.env[envKey]?.trim() || "";
}

function formatFullCopy(approval: ApprovalItem): string {
  const tags = approval.hashtags?.length ? `\n\n${approval.hashtags.join(" ")}` : "";
  return `${approval.content.trim()}${tags}`;
}

export async function testConnectorConnection(
  connector: Connector
): Promise<ConnectorTestResult> {
  const platform = connector.platform;

  if (connector.mode === "sandbox") {
    return {
      ok: true,
      mode: "sandbox",
      message: `${connector.displayName} is active in Stage Sandbox Mode. Switch to Live Mode and add your API token whenever you are ready to post to your real account.`,
      accountLabel: connector.accountHandle,
    };
  }

  try {
    if (platform === "linkedin") {
      const token = resolveCred(connector, "accessToken", "LINKEDIN_ACCESS_TOKEN");
      if (!token) {
        return { ok: false, mode: "live", message: "Missing LinkedIn Access Token." };
      }
      const res = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        return {
          ok: false,
          mode: "live",
          message: `LinkedIn API returned HTTP ${res.status}. Verify OAuth token & openid/w_member_social scopes.`,
        };
      }
      const data = (await res.json()) as { name?: string; sub?: string };
      return {
        ok: true,
        mode: "live",
        message: `Connected live to LinkedIn as ${data.name || "Authorized Account"}.`,
        accountLabel: data.name || connector.accountHandle,
      };
    }

    if (platform === "facebook") {
      const token = resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN");
      const pageId = resolveCred(connector, "pageId", "META_FACEBOOK_PAGE_ID");
      if (!token || !pageId) {
        return { ok: false, mode: "live", message: "Missing Meta Page Access Token or Facebook Page ID." };
      }
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}?fields=id,name&access_token=${encodeURIComponent(token)}`
      );
      if (!res.ok) {
        return { ok: false, mode: "live", message: `Meta Graph API returned HTTP ${res.status}. Check Page Token.` };
      }
      const data = (await res.json()) as { name?: string };
      return {
        ok: true,
        mode: "live",
        message: `Connected live to Facebook Page "${data.name || pageId}".`,
        accountLabel: data.name || pageId,
      };
    }

    if (platform === "instagram") {
      const token = resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN");
      const igId = resolveCred(connector, "igUserId", "META_INSTAGRAM_ACCOUNT_ID");
      if (!token || !igId) {
        return {
          ok: false,
          mode: "live",
          message: "Missing Meta Access Token or Instagram Business Account ID.",
        };
      }
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}?fields=id,username&access_token=${encodeURIComponent(token)}`
      );
      if (!res.ok) {
        return { ok: false, mode: "live", message: `Instagram Graph API returned HTTP ${res.status}.` };
      }
      const data = (await res.json()) as { username?: string };
      return {
        ok: true,
        mode: "live",
        message: `Connected live to Instagram @${data.username || igId}.`,
        accountLabel: data.username ? `@${data.username}` : igId,
      };
    }

    if (platform === "whatsapp") {
      const token = resolveCred(connector, "accessToken", "WHATSAPP_ACCESS_TOKEN");
      const phoneId = resolveCred(connector, "phoneNumberId", "WHATSAPP_PHONE_NUMBER_ID");
      if (!token || !phoneId) {
        return {
          ok: false,
          mode: "live",
          message: "Missing WhatsApp Cloud Access Token or Phone Number ID.",
        };
      }
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}?access_token=${encodeURIComponent(token)}`
      );
      if (!res.ok) {
        return { ok: false, mode: "live", message: `WhatsApp Cloud API returned HTTP ${res.status}.` };
      }
      return {
        ok: true,
        mode: "live",
        message: `WhatsApp Business Cloud phone ID ${phoneId} verified live.`,
      };
    }

    if (platform === "webhook") {
      const url = resolveCred(connector, "webhookUrl", "UNIFIED_WEBHOOK_URL");
      if (!url) {
        return { ok: false, mode: "live", message: "Missing Unified Webhook URL." };
      }
      return {
        ok: true,
        mode: "live",
        message: `Webhook endpoint configured: ${url}`,
      };
    }

    return { ok: true, mode: "sandbox", message: "Connector ready." };
  } catch (err) {
    return {
      ok: false,
      mode: "live",
      message: err instanceof Error ? err.message : "Network error testing connector.",
    };
  }
}

export async function publishViaConnector(params: {
  approval: ApprovalItem;
  connector: Connector | null;
}): Promise<ConnectorPublishResult> {
  const { approval, connector } = params;
  const platform: ApprovalPlatform = approval.platform;
  const fullText = formatFullCopy(approval);
  const simId = `sim_${platform}_${crypto.randomBytes(4).toString("hex")}`;

  // Internal or GitHub deliverables default to clean approval record
  if (platform === "internal" || platform === "github") {
    return {
      success: true,
      mode: "sandbox",
      externalId: simId,
      externalUrl: null,
      message:
        platform === "github"
          ? `Engineering spec approved & logged (${simId}). Connect a Webhook/GitHub token to auto-open issues.`
          : `Internal deliverable approved and archived to Company Brain (${simId}).`,
    };
  }

  const isLive = connector?.mode === "live";

  if (!isLive) {
    const mockUrls: Record<string, string> = {
      linkedin: `https://www.linkedin.com/feed/update/urn:li:share:${simId}`,
      instagram: `https://www.instagram.com/p/${simId}/`,
      facebook: `https://www.facebook.com/permalink.php?story_fbid=${simId}`,
      whatsapp: `whatsapp://message/${simId}`,
      webhook: `https://webhook.agentorg.local/${simId}`,
    };
    return {
      success: true,
      mode: "sandbox",
      externalId: simId,
      externalUrl: mockUrls[platform] || null,
      message: `Published in Sandbox Mode to ${connector?.displayName || platform} (${connector?.accountHandle || "Demo Account"}). Add your API key in Channels to post to the real account.`,
    };
  }

  try {
    if (platform === "linkedin") {
      const token = resolveCred(connector, "accessToken", "LINKEDIN_ACCESS_TOKEN");
      const authorUrn = resolveCred(connector, "authorUrn", "LINKEDIN_AUTHOR_URN");
      if (!token || !authorUrn) {
        throw new Error("LinkedIn Live Mode requires Access Token and Author URN (urn:li:person:... or urn:li:organization:...).");
      }

      const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify({
          author: authorUrn,
          lifecycleState: "PUBLISHED",
          specificContent: {
            "com.linkedin.ugc.ShareContent": {
              shareCommentary: { text: fullText },
              shareMediaCategory: "NONE",
            },
          },
          visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`LinkedIn API ${res.status}: ${text.slice(0, 220)}`);
      }
      const data = (await res.json()) as { id?: string };
      const postId = data.id || simId;
      return {
        success: true,
        mode: "live",
        externalId: postId,
        externalUrl: `https://www.linkedin.com/feed/update/${encodeURIComponent(postId)}`,
        message: "Published LIVE to LinkedIn via official UGC Posts API.",
      };
    }

    if (platform === "facebook") {
      const token = resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN");
      const pageId = resolveCred(connector, "pageId", "META_FACEBOOK_PAGE_ID");
      if (!token || !pageId) {
        throw new Error("Facebook Live Mode requires Meta Page Access Token and Page ID.");
      }

      // With a hosted card image, post it as a photo with the text as its caption.
      const cardUrl = approval.visualCardData?.imageUrl;
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/${cardUrl ? "photos" : "feed"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            cardUrl
              ? { url: cardUrl, caption: fullText, access_token: token }
              : { message: fullText, access_token: token }
          ),
        }
      );

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Facebook Graph API ${res.status}: ${text.slice(0, 220)}`);
      }
      const data = (await res.json()) as { id?: string; post_id?: string };
      return {
        success: true,
        mode: "live",
        externalId: data.post_id || data.id || simId,
        externalUrl: data.post_id || data.id ? `https://www.facebook.com/${data.post_id || data.id}` : null,
        message: "Published LIVE to Facebook Page via Meta Graph API v21.0.",
      };
    }

    if (platform === "instagram") {
      const token = resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN");
      const igId = resolveCred(connector, "igUserId", "META_INSTAGRAM_ACCOUNT_ID");
      const imageUrl =
        approval.visualCardData?.imageUrl ||
        connector?.config?.defaultImageUrl?.trim() ||
        "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1080&q=80";

      if (!token || !igId) {
        throw new Error("Instagram Live Mode requires Meta Access Token and Instagram Business Account ID.");
      }

      // Step 1: Create media container
      const containerRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image_url: imageUrl,
            caption: fullText,
            access_token: token,
          }),
        }
      );
      if (!containerRes.ok) {
        const text = await containerRes.text();
        throw new Error(`Instagram container error ${containerRes.status}: ${text.slice(0, 220)}`);
      }
      const container = (await containerRes.json()) as { id?: string };

      // Step 2: Publish container
      const publishRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            creation_id: container.id,
            access_token: token,
          }),
        }
      );
      if (!publishRes.ok) {
        const text = await publishRes.text();
        throw new Error(`Instagram publish error ${publishRes.status}: ${text.slice(0, 220)}`);
      }
      const published = (await publishRes.json()) as { id?: string };
      return {
        success: true,
        mode: "live",
        externalId: published.id || simId,
        externalUrl: `https://www.instagram.com/`,
        message: "Published LIVE to Instagram Business via Meta Graph API.",
      };
    }

    if (platform === "whatsapp") {
      const token = resolveCred(connector, "accessToken", "WHATSAPP_ACCESS_TOKEN");
      const phoneId = resolveCred(connector, "phoneNumberId", "WHATSAPP_PHONE_NUMBER_ID");
      const recipient = resolveCred(connector, "recipientPhone", "WHATSAPP_DEFAULT_RECIPIENT");
      if (!token || !phoneId || !recipient) {
        throw new Error("WhatsApp Live Mode requires Access Token, Phone Number ID, and Test Recipient Number.");
      }

      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: recipient.replace(/[^0-9]/g, ""),
            type: "text",
            text: { body: fullText },
          }),
        }
      );
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`WhatsApp Cloud API ${res.status}: ${text.slice(0, 220)}`);
      }
      const data = (await res.json()) as { messages?: Array<{ id?: string }> };
      return {
        success: true,
        mode: "live",
        externalId: data.messages?.[0]?.id || simId,
        externalUrl: null,
        message: `Delivered LIVE via WhatsApp Business Cloud API to ${recipient}.`,
      };
    }

    if (platform === "webhook") {
      const url = resolveCred(connector, "webhookUrl", "UNIFIED_WEBHOOK_URL");
      if (!url) throw new Error("Webhook Live Mode requires a target Webhook URL.");
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "agentorg-os",
          approvalId: approval.id,
          companyId: approval.companyId,
          platform: approval.platform,
          title: approval.title,
          content: fullText,
          hashtags: approval.hashtags,
        }),
      });
      if (!res.ok) {
        throw new Error(`Webhook returned HTTP ${res.status}.`);
      }
      return {
        success: true,
        mode: "live",
        externalId: simId,
        externalUrl: url,
        message: "Dispatched LIVE to Unified Webhook Bridge.",
      };
    }

    throw new Error(`Unsupported platform: ${platform}`);
  } catch (err) {
    return {
      success: false,
      mode: "live",
      externalId: null,
      externalUrl: null,
      message: err instanceof Error ? err.message : "Live publish failed.",
    };
  }
}
