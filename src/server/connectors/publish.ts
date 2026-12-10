import crypto from "node:crypto";
import { assertSafePublicHttpUrl } from "@/server/security/url-guard";
import { isCloudinaryConfigured, uploadPngBuffer } from "@/server/media/cloudinary";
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
  if (process.env.LINKEDIN_ACCESS_TOKEN && process.env.LINKEDIN_AUTHOR_URN) configured.push("linkedin");
  if (process.env.META_PAGE_ACCESS_TOKEN && process.env.META_FACEBOOK_PAGE_ID) configured.push("facebook");
  if (process.env.META_PAGE_ACCESS_TOKEN && process.env.META_INSTAGRAM_ACCOUNT_ID) configured.push("instagram");
  if (process.env.X_ACCESS_TOKEN) configured.push("x");
  if (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) configured.push("whatsapp");
  if (process.env.ZERNIO_API_KEY?.trim()) {
    for (const p of ["linkedin", "facebook", "instagram", "x"] as const) if (!configured.includes(p)) configured.push(p);
  }
  if (process.env.UNIFIED_WEBHOOK_URL) configured.push("webhook");
  if (process.env.SERPER_API_KEY) configured.push("serper");
  if (process.env.APOLLO_API_KEY) configured.push("apollo");
  if (process.env.PEXELS_API_KEY || process.env.UNSPLASH_ACCESS_KEY) configured.push("pexels");
  if (process.env.GITHUB_TOKEN) configured.push("github_token");
  return configured;
}

function resolveCred(connector: Connector | null, configKey: string, envKey: string): string {
  const fromDb = connector?.config?.[configKey]?.trim();
  if (fromDb && !fromDb.includes("••••")) return fromDb;
  return process.env[envKey]?.trim() || "";
}

function formatFullCopy(approval: ApprovalItem): string {
  const tags = approval.hashtags?.length ? `\n\n${approval.hashtags.join(" ")}` : "";
  return `${approval.content.trim()}${tags}`;
}

// ============================================================================
// Zernio: one API key posts to LinkedIn, Facebook, Instagram, X, Threads and more.
// Accounts are connected by normal sign in on zernio.com, so no developer app review is needed.
// Used for any platform that has no direct token of its own.
// ============================================================================
const ZERNIO_API = "https://zernio.com/api/v1";
const ZERNIO_PLATFORM: Partial<Record<string, string>> = {
  linkedin: "linkedin",
  facebook: "facebook",
  instagram: "instagram",
  x: "twitter",
};

function zernioKey(connector: Connector | null): string {
  return resolveCred(connector, "zernioApiKey", "ZERNIO_API_KEY");
}

function hasDirectCreds(platform: string, connector: Connector | null): boolean {
  if (platform === "linkedin") return Boolean(resolveCred(connector, "accessToken", "LINKEDIN_ACCESS_TOKEN") && resolveCred(connector, "authorUrn", "LINKEDIN_AUTHOR_URN"));
  if (platform === "facebook") return Boolean(resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN") && resolveCred(connector, "pageId", "META_FACEBOOK_PAGE_ID"));
  if (platform === "instagram") return Boolean(resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN") && resolveCred(connector, "igUserId", "META_INSTAGRAM_ACCOUNT_ID"));
  if (platform === "x") return Boolean(resolveCred(connector, "accessToken", "X_ACCESS_TOKEN"));
  return false;
}

function useZernio(platform: string, connector: Connector | null): boolean {
  return Boolean(ZERNIO_PLATFORM[platform] && zernioKey(connector) && !hasDirectCreds(platform, connector));
}

type ZernioAccount = { _id?: string; id?: string; platform?: string; isActive?: boolean; username?: string; displayName?: string; name?: string };

async function zernioAccount(key: string, platform: string, connector?: Connector | null): Promise<ZernioAccount | null> {
  const linkedId = connector?.config?.zernioAccountId?.trim();
  const profileId = connector?.config?.zernioProfileId?.trim();
  const res = await fetch(`${ZERNIO_API}/accounts${profileId ? `?profileId=${encodeURIComponent(profileId)}` : ""}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Zernio returned HTTP ${res.status} listing accounts. Check the Zernio API key.`);
  const data = (await res.json()) as ZernioAccount[] | { accounts?: ZernioAccount[]; data?: ZernioAccount[] };
  const list = Array.isArray(data) ? data : data.accounts ?? data.data ?? [];
  // The account this company connected inside Nizaam.ai always wins.
  if (linkedId) return list.find((a) => (a._id || a.id) === linkedId) ?? null;
  return list.find((a) => a.platform === platform && a.isActive !== false) ?? list.find((a) => a.platform === platform) ?? null;
}

/** True when the app owner has set ZERNIO_API_KEY, so companies can connect their social accounts in one click. */
export function zernioReady(): boolean {
  return Boolean(process.env.ZERNIO_API_KEY?.trim());
}

export function zernioPlatform(platform: string): string | null {
  return ZERNIO_PLATFORM[platform] ?? null;
}

/** Each Nizaam.ai company gets its own Zernio profile, so its social accounts never mix with another company's. */
export async function zernioProfileId(company: { id: string; name: string }): Promise<string> {
  const key = process.env.ZERNIO_API_KEY!.trim();
  const res = await fetch(`${ZERNIO_API}/profiles`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: `${company.name} (${company.id.slice(-6)})`, externalId: company.id }),
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json().catch(() => ({}))) as { profile?: { _id?: string }; details?: { existingProfileId?: string } };
  if (res.status === 409 && data.details?.existingProfileId) return data.details.existingProfileId;
  if (!res.ok || !data.profile?._id) throw new Error(`Zernio could not create a profile (HTTP ${res.status}).`);
  return data.profile._id;
}

/** The sign in link that lets a company connect its own LinkedIn, Facebook Page, Instagram or X account. */
export async function zernioConnectUrl(profileId: string, platform: string, redirectUrl: string, brandName: string): Promise<string> {
  const key = process.env.ZERNIO_API_KEY!.trim();
  const target = ZERNIO_PLATFORM[platform];
  if (!target) throw new Error(`${platform} cannot be connected through Zernio.`);
  const qs = new URLSearchParams({ profileId, redirect_url: redirectUrl, brandName });
  const res = await fetch(`${ZERNIO_API}/connect/${target}?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json().catch(() => ({}))) as { authUrl?: string };
  if (!res.ok || !data.authUrl) throw new Error(`Zernio could not start the ${platform} connection (HTTP ${res.status}).`);
  return data.authUrl;
}

async function zernioTest(connector: Connector | null, platform: string): Promise<ConnectorTestResult> {
  const target = ZERNIO_PLATFORM[platform]!;
  const acc = await zernioAccount(zernioKey(connector), target, connector);
  if (!acc) {
    return { ok: false, mode: "live", message: `Zernio is connected, but no ${platform === "x" ? "X" : platform} account is linked there yet. Connect it on zernio.com, then test again.` };
  }
  const label = acc.username ? `@${acc.username.replace(/^@/, "")}` : acc.displayName || acc.name || "account";
  return { ok: true, mode: "live", message: `Connected live to ${platform === "x" ? "X" : platform} as ${label} through Zernio.`, accountLabel: label };
}

async function zernioPublish(params: {
  approval: ApprovalItem;
  connector: Connector | null;
  imageBuffer?: Buffer | null;
  text: string;
}): Promise<ConnectorPublishResult> {
  const { approval, connector, imageBuffer, text } = params;
  const key = zernioKey(connector);
  const target = ZERNIO_PLATFORM[approval.platform]!;
  const acc = await zernioAccount(key, target, connector);
  const accountId = acc?._id || acc?.id;
  if (!accountId) throw new Error(`No ${target} account is linked in Zernio. Connect it on zernio.com first.`);

  // Zernio needs a public image URL: upload the Design PNG to Cloudinary, or use the card image already hosted.
  let imageUrl = "";
  if (imageBuffer && isCloudinaryConfigured()) {
    imageUrl = await uploadPngBuffer(imageBuffer, "social", `${approval.id}-${Date.now()}`).catch(() => "");
  }
  if (!imageUrl && approval.visualCardData?.imageUrl && /^https:\/\//i.test(approval.visualCardData.imageUrl)) {
    imageUrl = approval.visualCardData.imageUrl;
  }
  if (target === "instagram" && !imageUrl) {
    throw new Error("Instagram needs an image. Attach a Design to this post (and make sure Cloudinary is configured) before publishing.");
  }

  const res = await fetch(`${ZERNIO_API}/posts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      content: target === "twitter" ? text.slice(0, 280) : text,
      platforms: [{ platform: target, accountId }],
      ...(imageUrl ? { mediaItems: [{ url: imageUrl, type: "image" }] } : {}),
      publishNow: true,
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Zernio ${res.status}: ${body.slice(0, 220)}`);
  }
  const data = (await res.json()) as {
    post?: { _id?: string; id?: string; platforms?: Array<{ platformPostUrl?: string; platformPostId?: string; status?: string; error?: string }> };
  };
  const p = data.post?.platforms?.[0];
  if (p?.status === "failed") throw new Error(`Zernio could not publish: ${p.error || "unknown error"}`);
  return {
    success: true,
    mode: "live",
    externalId: p?.platformPostId || data.post?._id || data.post?.id || null,
    externalUrl: p?.platformPostUrl || null,
    message: `Published LIVE to ${approval.platform === "x" ? "X" : approval.platform} through Zernio${imageUrl ? " with your image attached" : ""}.`,
  };
}

export async function testConnectorConnection(connector: Connector): Promise<ConnectorTestResult> {
  const platform = connector.platform;

  // Data / Sourcing connectors always test live against their API if a key is provided
  if (platform === "serper") {
    const key = resolveCred(connector, "apiKey", "SERPER_API_KEY");
    if (!key) return { ok: false, mode: "live", message: "Add your Serper.dev API key to enable live Google Search, HR LinkedIn dorking, Lead discovery, and Google Images." };
    try {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: { "X-API-KEY": key, "Content-Type": "application/json" },
        body: JSON.stringify({ q: "Nizaam.ai test", num: 1 }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return { ok: false, mode: "live", message: `Serper API returned HTTP ${res.status}. Verify your X-API-KEY.` };
      return { ok: true, mode: "live", message: "Connected live to Serper.dev (Google Search + Google Images active)." };
    } catch (e) {
      return { ok: false, mode: "live", message: e instanceof Error ? e.message : "Serper test failed." };
    }
  }

  if (platform === "apollo") {
    const key = resolveCred(connector, "apiKey", "APOLLO_API_KEY");
    if (!key) return { ok: false, mode: "live", message: "Add your Apollo.io API key to enrich B2B leads automatically." };
    try {
      const res = await fetch("https://api.apollo.io/v1/auth/health", {
        headers: { "X-Api-Key": key },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return { ok: false, mode: "live", message: `Apollo API returned HTTP ${res.status}. Verify your API key.` };
      return { ok: true, mode: "live", message: "Connected live to Apollo.io Lead Intelligence." };
    } catch (e) {
      return { ok: false, mode: "live", message: e instanceof Error ? e.message : "Apollo test failed." };
    }
  }

  if (platform === "pexels") {
    const pexelsKey = resolveCred(connector, "apiKey", "PEXELS_API_KEY");
    const unsplashKey = resolveCred(connector, "unsplashKey", "UNSPLASH_ACCESS_KEY");
    if (!pexelsKey && !unsplashKey) {
      return { ok: true, mode: "sandbox", message: "Zero-key Openverse CC photography is active by default. Add a Pexels or Unsplash key for premium editorial photography." };
    }
    try {
      if (pexelsKey) {
        const res = await fetch("https://api.pexels.com/v1/search?query=architecture&per_page=1", {
          headers: { Authorization: pexelsKey },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return { ok: false, mode: "live", message: `Pexels API returned HTTP ${res.status}. Check your API key.` };
        return { ok: true, mode: "live", message: "Connected live to Pexels Photography API." };
      }
      const res = await fetch("https://api.unsplash.com/search/photos?query=architecture&per_page=1", {
        headers: { Authorization: `Client-ID ${unsplashKey}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return { ok: false, mode: "live", message: `Unsplash API returned HTTP ${res.status}. Check your Access Key.` };
      return { ok: true, mode: "live", message: "Connected live to Unsplash Photography API." };
    } catch (e) {
      return { ok: false, mode: "live", message: e instanceof Error ? e.message : "Photography connector test failed." };
    }
  }

  if (platform === "github_token") {
    const token = resolveCred(connector, "accessToken", "GITHUB_TOKEN");
    if (!token) {
      return { ok: true, mode: "sandbox", message: "Public GitHub sourcing works out of the box (60 req/hr). Add a Personal Access Token to raise it to 5,000 req/hr." };
    }
    try {
      const res = await fetch("https://api.github.com/user", {
        headers: { Authorization: `Bearer ${token}`, "User-Agent": "NizaamApp/2.0" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return { ok: false, mode: "live", message: `GitHub API returned HTTP ${res.status}. Check token permissions.` };
      const data = (await res.json()) as { login?: string };
      return { ok: true, mode: "live", message: `Connected live to GitHub as @${data.login || "authorized"} (5,000 req/hr).`, accountLabel: data.login ? `@${data.login}` : undefined };
    } catch (e) {
      return { ok: false, mode: "live", message: e instanceof Error ? e.message : "GitHub test failed." };
    }
  }

  if (connector.mode === "sandbox") {
    return {
      ok: true,
      mode: "sandbox",
      message: `${connector.displayName} is active in Sandbox Mode. Switch to Live Mode and paste your API credentials whenever you are ready to post to your real account.`,
      accountLabel: connector.accountHandle,
    };
  }

  try {
    if (useZernio(platform, connector)) return await zernioTest(connector, platform);

    if (platform === "linkedin") {
      const token = resolveCred(connector, "accessToken", "LINKEDIN_ACCESS_TOKEN");
      if (!token) return { ok: false, mode: "live", message: "Missing LinkedIn Access Token." };
      const res = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        return { ok: false, mode: "live", message: `LinkedIn API returned HTTP ${res.status}. Verify OAuth token & openid/w_member_social scopes.` };
      }
      const data = (await res.json()) as { name?: string };
      return { ok: true, mode: "live", message: `Connected live to LinkedIn as ${data.name || "Authorized Account"}.`, accountLabel: data.name || connector.accountHandle };
    }

    if (platform === "x") {
      const token = resolveCred(connector, "accessToken", "X_ACCESS_TOKEN");
      if (!token) return { ok: false, mode: "live", message: "Missing X (Twitter) OAuth 2.0 User Access Token." };
      const res = await fetch("https://api.twitter.com/2/users/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return { ok: false, mode: "live", message: `X API returned HTTP ${res.status}. Verify OAuth 2.0 user token with tweet.write and users.read scopes.` };
      const data = (await res.json()) as { data?: { username?: string } };
      return { ok: true, mode: "live", message: `Connected live to X as @${data.data?.username || "account"}.`, accountLabel: data.data?.username ? `@${data.data.username}` : undefined };
    }

    if (platform === "facebook") {
      const token = resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN");
      const pageId = resolveCred(connector, "pageId", "META_FACEBOOK_PAGE_ID");
      if (!token || !pageId) return { ok: false, mode: "live", message: "Missing Meta Page Access Token or Facebook Page ID." };
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}?fields=id,name&access_token=${encodeURIComponent(token)}`);
      if (!res.ok) return { ok: false, mode: "live", message: `Meta Graph API returned HTTP ${res.status}. Check Page Token.` };
      const data = (await res.json()) as { name?: string };
      return { ok: true, mode: "live", message: `Connected live to Facebook Page "${data.name || pageId}".`, accountLabel: data.name || pageId };
    }

    if (platform === "instagram") {
      const token = resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN");
      const igId = resolveCred(connector, "igUserId", "META_INSTAGRAM_ACCOUNT_ID");
      if (!token || !igId) return { ok: false, mode: "live", message: "Missing Meta Access Token or Instagram Business Account ID." };
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}?fields=id,username&access_token=${encodeURIComponent(token)}`);
      if (!res.ok) return { ok: false, mode: "live", message: `Instagram Graph API returned HTTP ${res.status}.` };
      const data = (await res.json()) as { username?: string };
      return { ok: true, mode: "live", message: `Connected live to Instagram @${data.username || igId}.`, accountLabel: data.username ? `@${data.username}` : igId };
    }

    if (platform === "whatsapp") {
      const token = resolveCred(connector, "accessToken", "WHATSAPP_ACCESS_TOKEN");
      const phoneId = resolveCred(connector, "phoneNumberId", "WHATSAPP_PHONE_NUMBER_ID");
      if (!token || !phoneId) return { ok: false, mode: "live", message: "Missing WhatsApp Cloud Access Token or Phone Number ID." };
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}?access_token=${encodeURIComponent(token)}`);
      if (!res.ok) return { ok: false, mode: "live", message: `WhatsApp Cloud API returned HTTP ${res.status}.` };
      return { ok: true, mode: "live", message: `WhatsApp Business Cloud phone ID ${phoneId} verified live.` };
    }

    if (platform === "webhook") {
      const url = resolveCred(connector, "webhookUrl", "UNIFIED_WEBHOOK_URL");
      if (!url) return { ok: false, mode: "live", message: "Missing Unified Webhook URL." };
      assertSafePublicHttpUrl(url, "Webhook URL");
      return { ok: true, mode: "live", message: `Webhook endpoint configured: ${url}` };
    }

    return { ok: true, mode: "sandbox", message: "Connector ready." };
  } catch (err) {
    return { ok: false, mode: "live", message: err instanceof Error ? err.message : "Network error testing connector." };
  }
}

/** Uploads a PNG image buffer to LinkedIn Assets API and returns the asset URN. */
async function uploadLinkedInImage(token: string, authorUrn: string, pngBuffer: Buffer): Promise<string | null> {
  try {
    const reg = await fetch("https://api.linkedin.com/v2/assets?action=registerUpload", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify({
        registerUploadRequest: {
          recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
          owner: authorUrn,
          serviceRelationships: [{ relationshipType: "OWNER", identifier: "urn:li:userGeneratedContent" }],
        },
      }),
    });
    if (!reg.ok) return null;
    const regJson = (await reg.json()) as {
      value?: {
        asset?: string;
        uploadMechanism?: {
          "com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"?: { uploadUrl?: string };
        };
      };
    };
    const uploadUrl = regJson.value?.uploadMechanism?.["com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"]?.uploadUrl;
    const assetUrn = regJson.value?.asset;
    if (!uploadUrl || !assetUrn) return null;

    const put = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "image/png",
      },
      body: new Uint8Array(pngBuffer),
    });
    return put.ok ? assetUrn : null;
  } catch {
    return null;
  }
}

export async function publishViaConnector(params: {
  approval: ApprovalItem;
  connector: Connector | null;
  imageBuffer?: Buffer | null;
}): Promise<ConnectorPublishResult> {
  const { approval, connector, imageBuffer } = params;
  const platform: ApprovalPlatform = approval.platform;
  const fullText = formatFullCopy(approval);
  const simId = `sim_${platform}_${crypto.randomBytes(4).toString("hex")}`;

  if (platform === "internal" || platform === "github") {
    return {
      success: true,
      mode: "sandbox",
      externalId: simId,
      externalUrl: null,
      message: `Deliverable approved and archived (${simId}).`,
    };
  }

  const isLive = connector?.mode === "live";

  if (!isLive) {
    const mockUrls: Record<string, string> = {
      linkedin: `https://www.linkedin.com/feed/update/urn:li:share:${simId}`,
      instagram: `https://www.instagram.com/p/${simId}/`,
      facebook: `https://www.facebook.com/permalink.php?story_fbid=${simId}`,
      x: `https://x.com/i/web/status/${simId}`,
      whatsapp: `whatsapp://message/${simId}`,
      webhook: `https://webhook.nizaam.local/${simId}`,
    };
    return {
      success: true,
      mode: "sandbox",
      externalId: simId,
      externalUrl: mockUrls[platform] || null,
      message: `Published in Sandbox Mode to ${connector?.displayName || platform}${imageBuffer ? " with your Design image attached" : ""}. Switch to Live Mode in Company -> Channels to post to your real account.`,
    };
  }

  try {
    if (useZernio(platform, connector)) return await zernioPublish({ approval, connector, imageBuffer, text: fullText });

    if (platform === "linkedin") {
      const token = resolveCred(connector, "accessToken", "LINKEDIN_ACCESS_TOKEN");
      const authorUrn = resolveCred(connector, "authorUrn", "LINKEDIN_AUTHOR_URN");
      if (!token || !authorUrn) {
        throw new Error("LinkedIn Live Mode requires Access Token and Author URN (urn:li:person:... or urn:li:organization:...).");
      }

      // Attach actual Design PNG image if available!
      const assetUrn = imageBuffer ? await uploadLinkedInImage(token, authorUrn, imageBuffer) : null;

      const shareContent = assetUrn
        ? {
            shareCommentary: { text: fullText },
            shareMediaCategory: "IMAGE",
            media: [
              {
                status: "READY",
                media: assetUrn,
                title: { text: approval.title.slice(0, 180) },
              },
            ],
          }
        : {
            shareCommentary: { text: fullText },
            shareMediaCategory: "NONE",
          };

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
          specificContent: { "com.linkedin.ugc.ShareContent": shareContent },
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
        message: assetUrn
          ? "Published LIVE to LinkedIn with your Design image attached."
          : "Published LIVE to LinkedIn via UGC Posts API.",
      };
    }

    if (platform === "x") {
      const token = resolveCred(connector, "accessToken", "X_ACCESS_TOKEN");
      if (!token) throw new Error("X Live Mode requires an OAuth 2.0 User Access Token with tweet.write scope.");
      const tweetText = fullText.slice(0, 280);
      const res = await fetch("https://api.twitter.com/2/tweets", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: tweetText }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`X API ${res.status}: ${text.slice(0, 220)}`);
      }
      const data = (await res.json()) as { data?: { id?: string } };
      const tweetId = data.data?.id || simId;
      return {
        success: true,
        mode: "live",
        externalId: tweetId,
        externalUrl: `https://x.com/i/web/status/${tweetId}`,
        message: "Published LIVE to X (Twitter) via v2 API.",
      };
    }

    if (platform === "facebook") {
      const token = resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN");
      const pageId = resolveCred(connector, "pageId", "META_FACEBOOK_PAGE_ID");
      if (!token || !pageId) throw new Error("Facebook Live Mode requires Meta Page Access Token and Page ID.");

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
        message: cardUrl ? "Published LIVE to Facebook Page with Design image." : "Published LIVE to Facebook Page.",
      };
    }

    if (platform === "instagram") {
      const token = resolveCred(connector, "accessToken", "META_PAGE_ACCESS_TOKEN");
      const igId = resolveCred(connector, "igUserId", "META_INSTAGRAM_ACCOUNT_ID");
      const imageUrl = approval.visualCardData?.imageUrl || connector?.config?.defaultImageUrl?.trim();
      if (!token || !igId) throw new Error("Instagram Live Mode requires Meta Access Token and Instagram Business Account ID.");
      if (!imageUrl) {
        throw new Error("Instagram requires a public HTTPS image URL. Set CLOUDINARY_CLOUD_NAME in .env so your Design PNG is hosted automatically, or set a Default public image URL in Channels.");
      }

      const containerRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_url: imageUrl, caption: fullText, access_token: token }),
      });
      if (!containerRes.ok) {
        const text = await containerRes.text();
        throw new Error(`Instagram container error ${containerRes.status}: ${text.slice(0, 220)}`);
      }
      const container = (await containerRes.json()) as { id?: string };

      const publishRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creation_id: container.id, access_token: token }),
      });
      if (!publishRes.ok) {
        const text = await publishRes.text();
        throw new Error(`Instagram publish error ${publishRes.status}: ${text.slice(0, 220)}`);
      }
      const published = (await publishRes.json()) as { id?: string };
      return {
        success: true,
        mode: "live",
        externalId: published.id || simId,
        externalUrl: "https://www.instagram.com/",
        message: "Published LIVE to Instagram Business with your Design image.",
      };
    }

    if (platform === "whatsapp") {
      const token = resolveCred(connector, "accessToken", "WHATSAPP_ACCESS_TOKEN");
      const phoneId = resolveCred(connector, "phoneNumberId", "WHATSAPP_PHONE_NUMBER_ID");
      const recipient = resolveCred(connector, "recipientPhone", "WHATSAPP_DEFAULT_RECIPIENT");
      if (!token || !phoneId || !recipient) {
        throw new Error("WhatsApp Live Mode requires Access Token, Phone Number ID, and Recipient Phone.");
      }
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: recipient.replace(/[^0-9]/g, ""),
          type: "text",
          text: { body: fullText },
        }),
      });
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
      assertSafePublicHttpUrl(url, "Webhook URL");
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "nizaam-ai",
          approvalId: approval.id,
          companyId: approval.companyId,
          platform: approval.platform,
          title: approval.title,
          content: fullText,
          hashtags: approval.hashtags,
          imageUrl: approval.visualCardData?.imageUrl || null,
        }),
      });
      if (!res.ok) throw new Error(`Webhook returned HTTP ${res.status}.`);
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
