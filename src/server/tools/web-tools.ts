import "server-only";
import crypto from "node:crypto";
import sharp from "sharp";
import { repo } from "@/server/db/repository";
import type { LeadRecord, SourcedCandidate } from "@/types/domain";

const APP_UA = "NizaamApp/2.0 (+https://nizaam.ai)";

export interface CompanyToolKeys {
  serperApiKey: string;
  apolloApiKey: string;
  pexelsApiKey: string;
  unsplashAccessKey: string;
  githubToken: string;
  tavilyApiKey: string;
  braveApiKey: string;
}

/** Reads per-company sourcing connector credentials first, falling back to .env variables. */
export async function resolveCompanyToolKeys(companyId: string): Promise<CompanyToolKeys> {
  const [serper, apollo, pexels, gh] = await Promise.all([
    repo.getRawConnector(companyId, "serper").catch(() => null),
    repo.getRawConnector(companyId, "apollo").catch(() => null),
    repo.getRawConnector(companyId, "pexels").catch(() => null),
    repo.getRawConnector(companyId, "github_token").catch(() => null),
  ]);

  const pick = (val?: string | null, env?: string) => {
    const clean = val?.trim();
    if (clean && !clean.includes("••••")) return clean;
    return env?.trim() || "";
  };

  return {
    serperApiKey: pick(serper?.config?.apiKey, process.env.SERPER_API_KEY),
    apolloApiKey: pick(apollo?.config?.apiKey, process.env.APOLLO_API_KEY),
    pexelsApiKey: pick(pexels?.config?.apiKey, process.env.PEXELS_API_KEY),
    unsplashAccessKey: pick(pexels?.config?.unsplashKey, process.env.UNSPLASH_ACCESS_KEY),
    githubToken: pick(gh?.config?.accessToken, process.env.GITHUB_TOKEN),
    tavilyApiKey: process.env.TAVILY_API_KEY?.trim() || "",
    braveApiKey: process.env.BRAVE_SEARCH_API_KEY?.trim() || "",
  };
}

export interface WebSearchHit {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

export interface VerifiedImage {
  url: string;
  thumbUrl?: string;
  alt: string;
  width: number;
  height: number;
  source: string;
  credit: string;
}

// ============================================================================
// 1. LIVE WEB SEARCH (Serper -> Tavily -> Brave -> HN/Wikipedia zero-key)
// ============================================================================

export async function searchWeb(
  query: string,
  keys: CompanyToolKeys,
  limit = 10
): Promise<{ hits: WebSearchHit[]; provider: string }> {
  const q = query.trim();
  if (!q) return { hits: [], provider: "none" };

  // 1. Serper.dev (Google Search)
  if (keys.serperApiKey) {
    try {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "X-API-KEY": keys.serperApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ q, num: Math.min(20, limit) }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          organic?: Array<{ title?: string; link?: string; snippet?: string }>;
        };
        const hits = (data.organic ?? [])
          .filter((x) => x.link && x.title)
          .slice(0, limit)
          .map((x) => ({
            title: String(x.title ?? "").trim(),
            url: String(x.link ?? "").trim(),
            snippet: String(x.snippet ?? "").trim(),
            source: "Google (Serper)",
          }));
        if (hits.length) return { hits, provider: "Google (Serper)" };
      }
    } catch (e) {
      console.warn("[web-tools] Serper search failed:", e);
    }
  }

  // 2. Tavily
  if (keys.tavilyApiKey) {
    try {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: keys.tavilyApiKey,
          query: q,
          max_results: Math.min(15, limit),
          search_depth: "basic",
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ title?: string; url?: string; content?: string }>;
        };
        const hits = (data.results ?? [])
          .filter((x) => x.url && x.title)
          .slice(0, limit)
          .map((x) => ({
            title: String(x.title ?? "").trim(),
            url: String(x.url ?? "").trim(),
            snippet: String(x.content ?? "").slice(0, 260).trim(),
            source: "Tavily",
          }));
        if (hits.length) return { hits, provider: "Tavily" };
      }
    } catch (e) {
      console.warn("[web-tools] Tavily search failed:", e);
    }
  }

  // 3. Brave Search API
  if (keys.braveApiKey) {
    try {
      const res = await fetch(
        `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(q)}&count=${Math.min(20, limit)}`,
        {
          headers: {
            Accept: "application/json",
            "X-Subscription-Token": keys.braveApiKey,
          },
          signal: AbortSignal.timeout(10000),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          web?: { results?: Array<{ title?: string; url?: string; description?: string }> };
        };
        const hits = (data.web?.results ?? [])
          .filter((x) => x.url && x.title)
          .slice(0, limit)
          .map((x) => ({
            title: String(x.title ?? "").trim(),
            url: String(x.url ?? "").trim(),
            snippet: String(x.description ?? "").trim(),
            source: "Brave Search",
          }));
        if (hits.length) return { hits, provider: "Brave Search" };
      }
    } catch (e) {
      console.warn("[web-tools] Brave search failed:", e);
    }
  }

  // 4. Zero-key live fallback: HackerNews Algolia + Wikipedia Search (real public web intelligence)
  const cleanQ = q.replace(/site:\S+/gi, "").replace(/["']/g, "").trim();
  const hits: WebSearchHit[] = [];
  await Promise.all([
    fetch(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(cleanQ)}&hitsPerPage=${Math.min(6, limit)}`, {
      headers: { "User-Agent": APP_UA },
      signal: AbortSignal.timeout(6000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { hits?: Array<{ title?: string; url?: string; story_text?: string; objectID?: string }> } | null) => {
        for (const h of d?.hits ?? []) {
          const url = h.url || (h.objectID ? `https://news.ycombinator.com/item?id=${h.objectID}` : "");
          if (h.title && url) {
            hits.push({
              title: h.title,
              url,
              snippet: (h.story_text || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 220),
              source: "Hacker News",
            });
          }
        }
      })
      .catch(() => null),
    fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQ)}&srlimit=3&format=json`,
      { headers: { "User-Agent": APP_UA }, signal: AbortSignal.timeout(6000) }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { query?: { search?: Array<{ title?: string; snippet?: string }> } } | null) => {
        for (const item of d?.query?.search ?? []) {
          if (!item.title) continue;
          hits.push({
            title: item.title,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, "_"))}`,
            snippet: (item.snippet || "").replace(/<[^>]+>/g, "").trim(),
            source: "Wikipedia",
          });
        }
      })
      .catch(() => null),
  ]);

  return { hits: hits.slice(0, limit), provider: hits.length ? "Public Web APIs" : "none" };
}

// ============================================================================
// 2. REAL IMAGE SOURCING & VERIFICATION (Zero broken images!)
// ============================================================================

export async function verifyImageUrl(url: string): Promise<boolean> {
  if (!/^https:\/\//i.test(url)) return false;
  try {
    const res = await fetch(url, {
      method: "HEAD",
      headers: { "User-Agent": APP_UA },
      redirect: "follow",
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const ct = res.headers.get("content-type") || "";
      if (ct.startsWith("image/")) return true;
    }
    // Some CDNs reject HEAD; fallback to tiny ranged GET
    const resGet = await fetch(url, {
      method: "GET",
      headers: { "User-Agent": APP_UA, Range: "bytes=0-1024" },
      redirect: "follow",
      signal: AbortSignal.timeout(5000),
    });
    const ct2 = resGet.headers.get("content-type") || "";
    return resGet.ok && ct2.startsWith("image/");
  } catch {
    return false;
  }
}

/** Downloads a verified image and converts it to a compact base64 JPEG data URI for SVG design embedding. */
export async function fetchImageAsDataUri(url: string, maxDim = 900): Promise<string | null> {
  if (!/^https:\/\//i.test(url)) return null;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": APP_UA },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (!ct.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1500 || buf.length > 15_000_000) return null;
    const jpeg = await sharp(buf)
      .resize(maxDim, maxDim, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * Finds real, high-resolution, HTTP-verified photography for websites and designs.
 * Priority: Serper Google Images -> Pexels -> Unsplash -> Openverse (zero-key public CC photography).
 */
export async function searchVerifiedImages(
  queries: string[],
  keys: CompanyToolKeys,
  desiredCount = 5
): Promise<VerifiedImage[]> {
  const candidates: VerifiedImage[] = [];
  const seen = new Set<string>();
  const add = (img: VerifiedImage) => {
    if (!img.url || !/^https:\/\//i.test(img.url) || seen.has(img.url)) return;
    if (/\.(svg|gif|ico)(\?|$)/i.test(img.url)) return;
    seen.add(img.url);
    candidates.push(img);
  };

  for (const rawQ of queries.slice(0, 4)) {
    const q = rawQ.trim();
    if (!q || candidates.length >= desiredCount * 3) continue;

    // 1. Serper Google Images
    if (keys.serperApiKey) {
      try {
        const res = await fetch("https://google.serper.dev/images", {
          method: "POST",
          headers: { "X-API-KEY": keys.serperApiKey, "Content-Type": "application/json" },
          body: JSON.stringify({ q, num: 8 }),
          signal: AbortSignal.timeout(7000),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            images?: Array<{ imageUrl?: string; thumbnailUrl?: string; title?: string; imageWidth?: number; imageHeight?: number; source?: string }>;
          };
          for (const im of data.images ?? []) {
            if ((im.imageWidth ?? 800) < 500) continue;
            add({
              url: im.imageUrl ?? "",
              thumbUrl: im.thumbnailUrl,
              alt: (im.title || q).slice(0, 120),
              width: im.imageWidth ?? 1200,
              height: im.imageHeight ?? 800,
              source: "Google Images",
              credit: im.source || "Web",
            });
          }
        }
      } catch {}
    }

    // 2. Pexels API
    if (keys.pexelsApiKey && candidates.length < desiredCount * 2) {
      try {
        const res = await fetch(
          `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=6&orientation=landscape`,
          { headers: { Authorization: keys.pexelsApiKey }, signal: AbortSignal.timeout(7000) }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            photos?: Array<{ width: number; height: number; alt?: string; photographer?: string; src?: { large2x?: string; large?: string; medium?: string } }>;
          };
          for (const p of data.photos ?? []) {
            add({
              url: p.src?.large2x || p.src?.large || "",
              thumbUrl: p.src?.medium,
              alt: (p.alt || q).slice(0, 120),
              width: p.width || 1400,
              height: p.height || 900,
              source: "Pexels",
              credit: p.photographer ? `Photo by ${p.photographer} on Pexels` : "Pexels",
            });
          }
        }
      } catch {}
    }

    // 3. Unsplash API
    if (keys.unsplashAccessKey && candidates.length < desiredCount * 2) {
      try {
        const res = await fetch(
          `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=6&orientation=landscape`,
          { headers: { Authorization: `Client-ID ${keys.unsplashAccessKey}` }, signal: AbortSignal.timeout(7000) }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            results?: Array<{ width: number; height: number; alt_description?: string; user?: { name?: string }; urls?: { regular?: string; small?: string } }>;
          };
          for (const u of data.results ?? []) {
            add({
              url: u.urls?.regular || "",
              thumbUrl: u.urls?.small,
              alt: (u.alt_description || q).slice(0, 120),
              width: u.width || 1200,
              height: u.height || 800,
              source: "Unsplash",
              credit: u.user?.name ? `Photo by ${u.user.name} on Unsplash` : "Unsplash",
            });
          }
        }
      } catch {}
    }

    // 4. Openverse Public CC Photography API (zero-key, StockSnap/WordPress/Rawpixel = fast 200 image/jpeg CDNs!)
    if (candidates.length < desiredCount * 3) {
      const ovQueries = [q, q.split(/\s+/).slice(0, 2).join(" ")].filter(Boolean);
      for (const ovQ of Array.from(new Set(ovQueries))) {
        if (candidates.length >= desiredCount * 3) break;
        try {
          const res = await fetch(
            `https://api.openverse.org/v1/images/?q=${encodeURIComponent(ovQ)}&source=stocksnap,wordpress,rawpixel&page_size=10&mature=false`,
            { headers: { "User-Agent": APP_UA }, signal: AbortSignal.timeout(7500) }
          );
          if (res.ok) {
            const data = (await res.json()) as {
              results?: Array<{ url?: string; thumbnail?: string; title?: string; width?: number; height?: number; creator?: string; source?: string }>;
            };
            for (const im of data.results ?? []) {
              const w = im.width ?? 960;
              const h = im.height ?? 640;
              if (w < 500 || h < 320) continue;
              add({
                url: im.url ?? "",
                thumbUrl: im.thumbnail,
                alt: (im.title || ovQ).replace(/\.[a-z0-9]{2,4}$/i, "").slice(0, 120),
                width: w,
                height: h,
                source: im.source === "stocksnap" ? "StockSnap" : "Openverse",
                credit: im.creator ? `${im.creator} (${im.source || "Openverse"})` : "Openverse CC",
              });
            }
          }
        } catch {}
      }
    }
  }

  // Verify URLs in parallel so ZERO broken images ever enter a generated website!
  const verified: VerifiedImage[] = [];
  const batch = candidates.slice(0, desiredCount * 3);
  const checks = await Promise.all(
    batch.map(async (img) => {
      const ok = await verifyImageUrl(img.url);
      if (ok) return img;
      if (img.thumbUrl && (await verifyImageUrl(img.thumbUrl))) {
        return { ...img, url: img.thumbUrl };
      }
      return null;
    })
  );
  for (const item of checks) {
    if (item && verified.length < desiredCount) verified.push(item);
  }
  return verified;
}

// ============================================================================
// 3. LIVE HR CANDIDATE FETCHING (Real public people rendered in the app!)
// ============================================================================

function githubHeaders(token?: string): Record<string, string> {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": APP_UA,
  };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

function inferTechKeywords(role: string): string[] {
  const lower = role.toLowerCase();
  const map: Array<[RegExp, string]> = [
    [/react|next\.?js|frontend|front end/i, "react"],
    [/node|backend|back end|express/i, "nodejs"],
    [/full\s*stack/i, "javascript"],
    [/python|django|fastapi|ml|machine learning|ai|data/i, "python"],
    [/typescript|ts\b/i, "typescript"],
    [/flutter|dart/i, "flutter"],
    [/mobile|ios|android|react native/i, "mobile"],
    [/devops|cloud|kubernetes|aws/i, "devops"],
    [/ui|ux|design|figma|product design/i, "design"],
    [/php|laravel|wordpress/i, "php"],
    [/java\b|spring/i, "java"],
    [/golang|\bgo\b/i, "go"],
    [/rust/i, "rust"],
    [/qa|test|automation/i, "testing"],
  ];
  const matched = map.filter(([re]) => re.test(lower)).map(([, kw]) => kw);
  if (matched.length) return matched;
  return role
    .replace(/\b(senior|junior|lead|head of|principal|mid|staff|hire|hiring|need|find|a|an)\b/gi, "")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 2);
}

function parseProfileFromSearchHit(hit: WebSearchHit, defaultCity: string): SourcedCandidate | null {
  const url = hit.url;
  const lower = url.toLowerCase();
  let source: SourcedCandidate["source"] = "Web";
  if (lower.includes("linkedin.com/in/")) source = "LinkedIn";
  else if (lower.includes("github.com/")) source = "GitHub";
  else if (lower.includes("behance.net/")) source = "Behance";
  else if (lower.includes("dribbble.com/")) source = "Dribbble";
  else if (lower.includes("dev.to/")) source = "Dev.to";
  else return null;

  // LinkedIn titles usually look like: "Ali Hassan - Senior React Developer - Systems Ltd | LinkedIn"
  const rawTitle = hit.title.replace(/\s*\|\s*(LinkedIn|Behance|Dribbble|GitHub).*$/i, "").trim();
  const parts = rawTitle.split(/\s+[-–—|]\s+/).map((p) => p.trim()).filter(Boolean);
  const name = parts[0] || "";
  if (!name || name.length < 2 || /^(log in|sign in|linkedin|jobs|people|profiles)$/i.test(name)) return null;

  const headline = parts[1] || hit.snippet.slice(0, 90) || "Public profile";
  const company = parts[2] || "";

  return {
    id: `cand_${crypto.createHash("md5").update(url).digest("hex").slice(0, 10)}`,
    name: name.slice(0, 60),
    headline: headline.slice(0, 110),
    company: company.slice(0, 70),
    location: defaultCity,
    source,
    profileUrl: url,
    bio: hit.snippet.slice(0, 240),
    skills: [],
    matchScore: 76,
    verdict: "Good Fit",
    fitSummary: hit.snippet.slice(0, 160) || `Public ${source} profile matching search criteria.`,
    outreachHook: `Saw your ${source} profile (${headline.slice(0, 50)}) and would love to discuss an open role.`,
    verified: true,
  };
}

export async function sourceCandidatesLive(params: {
  role: string;
  cities: string[];
  keys: CompanyToolKeys;
  limit?: number;
}): Promise<{
  candidates: SourcedCandidate[];
  sourcesUsed: string[];
  searchQueries: string[];
}> {
  const limit = params.limit ?? 15;
  const cities = params.cities.length ? params.cities.slice(0, 3) : ["Lahore", "Karachi", "Islamabad"];
  const keywords = inferTechKeywords(params.role);
  const primaryKw = keywords[0] || params.role.split(" ")[0] || "developer";
  const candidates: SourcedCandidate[] = [];
  const seenUrls = new Set<string>();
  const sourcesUsed = new Set<string>();
  const searchQueries: string[] = [];

  const pushUnique = (c: SourcedCandidate) => {
    const key = c.profileUrl.toLowerCase().replace(/\/+$/, "");
    if (!key || seenUrls.has(key)) return;
    seenUrls.add(key);
    candidates.push(c);
  };

  // A. Live Google/Web Profile Dorking (when Serper / Tavily / Brave is configured!)
  if (params.keys.serperApiKey || params.keys.tavilyApiKey || params.keys.braveApiKey) {
    const isDesign = /design|ui|ux|graphic|brand|creative/i.test(params.role);
    const dorks = cities.flatMap((city) => {
      const list = [`site:linkedin.com/in "${params.role}" "${city}"`];
      if (isDesign) list.push(`site:behance.net "${params.role}" "${city}"`);
      return list;
    });
    for (const q of dorks.slice(0, 4)) {
      searchQueries.push(q);
      const { hits, provider } = await searchWeb(q, params.keys, 10);
      if (hits.length) sourcesUsed.add(`${provider} Profile Dorking`);
      for (const h of hits) {
        const parsed = parseProfileFromSearchHit(h, cities[0]);
        if (parsed) pushUnique(parsed);
      }
    }
  }

  // B. GitHub Live Candidate Fetching (Works ZERO-KEY right now + hydrates full profile data!)
  const ghHeaders = githubHeaders(params.keys.githubToken);
  const perCity = Math.max(4, Math.ceil(limit / Math.max(1, cities.length)));
  const ghLogins: Array<{ login: string; city: string; html_url: string; avatar_url: string }> = [];

  for (const city of cities) {
    const q = `${primaryKw} location:"${city}" type:user`;
    searchQueries.push(`GitHub: ${q}`);
    try {
      const res = await fetch(
        `https://api.github.com/search/users?q=${encodeURIComponent(q)}&sort=followers&order=desc&per_page=${perCity}`,
        { headers: ghHeaders, signal: AbortSignal.timeout(8000) }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          items?: Array<{ login: string; html_url: string; avatar_url: string }>;
        };
        if (data.items?.length) sourcesUsed.add("GitHub Public Profiles");
        for (const item of data.items ?? []) {
          ghLogins.push({ login: item.login, city, html_url: item.html_url, avatar_url: item.avatar_url });
        }
      }
    } catch (e) {
      console.warn("[hr] GitHub search failed:", e);
    }
  }

  // Fallback broader GitHub query if city+keyword returned few results
  if (ghLogins.length < 4) {
    const broadCity = cities[0];
    const q = `location:"${broadCity}" type:user`;
    searchQueries.push(`GitHub: ${q}`);
    try {
      const res = await fetch(
        `https://api.github.com/search/users?q=${encodeURIComponent(q)}&sort=followers&order=desc&per_page=8`,
        { headers: ghHeaders, signal: AbortSignal.timeout(8000) }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          items?: Array<{ login: string; html_url: string; avatar_url: string }>;
        };
        if (data.items?.length) sourcesUsed.add("GitHub Public Profiles");
        for (const item of data.items ?? []) {
          if (!ghLogins.some((x) => x.login === item.login)) {
            ghLogins.push({ login: item.login, city: broadCity, html_url: item.html_url, avatar_url: item.avatar_url });
          }
        }
      }
    } catch {}
  }

  // Hydrate top GitHub users in parallel to get REAL name, bio, company, email, blog, followers, repos!
  const hydrated = await Promise.all(
    ghLogins.slice(0, 12).map(async (u) => {
      try {
        const res = await fetch(`https://api.github.com/users/${encodeURIComponent(u.login)}`, {
          headers: ghHeaders,
          signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) {
          return {
            id: `gh_${u.login}`,
            name: u.login,
            headline: `${params.role} on GitHub`,
            company: "",
            location: u.city,
            source: "GitHub" as const,
            profileUrl: u.html_url,
            avatarUrl: u.avatar_url,
            bio: "",
            skills: keywords,
            matchScore: 72,
            verdict: "Review" as const,
            fitSummary: `Active GitHub developer located in ${u.city}.`,
            outreachHook: `Came across your GitHub profile (${u.login}) while sourcing for a ${params.role} in ${u.city}.`,
            verified: true,
          };
        }
        const p = (await res.json()) as {
          login: string;
          name?: string | null;
          bio?: string | null;
          company?: string | null;
          location?: string | null;
          email?: string | null;
          blog?: string | null;
          twitter_username?: string | null;
          public_repos?: number;
          followers?: number;
          avatar_url?: string;
          html_url?: string;
        };
        const bio = (p.bio || "").replace(/\s+/g, " ").trim();
        const blog = p.blog?.trim() ? (/^https?:\/\//i.test(p.blog) ? p.blog.trim() : `https://${p.blog.trim()}`) : "";
        const followers = p.followers ?? 0;
        const repos = p.public_repos ?? 0;
        const textMatch = `${bio} ${p.company || ""}`.toLowerCase();
        const kwHits = keywords.filter((k) => textMatch.includes(k.toLowerCase())).length;
        const baseScore = Math.min(
          96,
          62 + kwHits * 10 + Math.min(14, Math.floor(repos / 5)) + Math.min(10, Math.floor(followers / 15))
        );
        return {
          id: `gh_${p.login}`,
          name: (p.name || p.login).trim(),
          headline: bio ? bio.slice(0, 95) : `${params.role} (${repos} public repos)`,
          company: (p.company || "").replace(/^@/, "").trim(),
          location: (p.location || u.city).trim(),
          source: "GitHub" as const,
          profileUrl: p.html_url || u.html_url,
          avatarUrl: p.avatar_url || u.avatar_url,
          email: p.email?.trim() || undefined,
          website: blog || undefined,
          bio,
          skills: keywords.filter((k) => textMatch.includes(k.toLowerCase())).length
            ? keywords.filter((k) => textMatch.includes(k.toLowerCase()))
            : [primaryKw],
          followers,
          repos,
          matchScore: baseScore,
          verdict: baseScore >= 82 ? ("Strong Match" as const) : baseScore >= 70 ? ("Good Fit" as const) : ("Review" as const),
          fitSummary: bio
            ? `${bio.slice(0, 120)} (${repos} public repos, ${followers} followers).`
            : `Public GitHub contributor in ${p.location || u.city} with ${repos} repositories and ${followers} followers.`,
          outreachHook: `Saw your work on GitHub${p.company ? ` and experience at ${p.company.replace(/^@/, "")}` : ""} and wanted to share a ${params.role} role we are hiring for.`,
          verified: true,
        };
      } catch {
        return null;
      }
    })
  );

  for (const c of hydrated) {
    if (c) pushUnique(c);
  }

  // C. Dev.to live authors (great for writers, marketers, engineers, designers)
  if (candidates.length < limit) {
    try {
      const tag = primaryKw.toLowerCase().replace(/[^a-z0-9]/g, "") || "webdev";
      searchQueries.push(`Dev.to: tag=${tag}`);
      const res = await fetch(`https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&per_page=8`, {
        headers: { "User-Agent": APP_UA },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const articles = (await res.json()) as Array<{
          title?: string;
          user?: { name?: string; username?: string; profile_image?: string; github_username?: string; website_url?: string };
        }>;
        if (articles.length) sourcesUsed.add("Dev.to Community Profiles");
        for (const a of articles.slice(0, 5)) {
          if (!a.user?.username || !a.user?.name) continue;
          pushUnique({
            id: `devto_${a.user.username}`,
            name: a.user.name,
            headline: `Author: ${(a.title || params.role).slice(0, 80)}`,
            company: "",
            location: "Remote / Global",
            source: "Dev.to",
            profileUrl: `https://dev.to/${a.user.username}`,
            avatarUrl: a.user.profile_image,
            website: a.user.website_url || undefined,
            bio: `Published technical article: ${a.title || ""}`,
            skills: [primaryKw],
            matchScore: 70,
            verdict: "Good Fit",
            fitSummary: `Published practitioner writing on ${primaryKw}: "${(a.title || "").slice(0, 90)}".`,
            outreachHook: `Read your Dev.to piece "${(a.title || "").slice(0, 60)}" and thought you might be interested in our ${params.role} opening.`,
            verified: true,
          });
        }
      }
    } catch {}
  }

  candidates.sort((a, b) => b.matchScore - a.matchScore);
  return {
    candidates: candidates.slice(0, limit),
    sourcesUsed: [...sourcesUsed],
    searchQueries,
  };
}

// ============================================================================
// 4. LIVE LEAD GENERATION & WEBSITE CONTACT ENRICHMENT
// ============================================================================

const BLOCKED_EMAIL_DOMAINS = new Set([
  "example.com",
  "domain.com",
  "email.com",
  "yoursite.com",
  "sentry.io",
  "wixpress.com",
  "w3.org",
  "schema.org",
  "googleapis.com",
  "cloudflare.com",
]);

function isSafePublicUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h.endsWith(".local") ||
      h.endsWith(".internal") ||
      /^127\.|^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\.|^0\.|^\[?::1\]?/.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function enrichWebsiteContact(rawUrl: string): Promise<{
  email: string;
  phone: string;
  linkedinUrl: string;
  socialUrls: string[];
  description: string;
}> {
  const empty = { email: "", phone: "", linkedinUrl: "", socialUrls: [] as string[], description: "" };
  const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  if (!isSafePublicUrl(url)) return empty;

  const extractFromHtml = (html: string) => {
    const emails = [
      ...(html.match(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi) || []).map((m) => m.replace(/^mailto:/i, "")),
      ...(html.match(/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,8}\b/g) || []),
    ]
      .map((e) => e.toLowerCase().trim())
      .filter((e) => {
        const domain = e.split("@")[1] || "";
        if (!domain || BLOCKED_EMAIL_DOMAINS.has(domain)) return false;
        if (/\.(png|jpg|jpeg|gif|svg|webp|css|js)$/i.test(e)) return false;
        return true;
      });

    const phones = (html.match(/(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b|\+\d{1,3}[\s.-]?\d{2,4}[\s.-]?\d{6,8}\b/g) || [])
      .map((p) => p.trim())
      .filter((p) => p.replace(/\D/g, "").length >= 9 && p.replace(/\D/g, "").length <= 15);

    const linkedin = (html.match(/https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9._-]+/i) || [""])[0];
    const socials = Array.from(
      new Set(
        (html.match(/https?:\/\/(?:www\.)?(?:linkedin\.com\/(?:company|in)|instagram\.com|facebook\.com|x\.com|twitter\.com)\/[a-zA-Z0-9._-]+/gi) || []).slice(0, 5)
      )
    );
    const metaDesc =
      (html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{10,260})["']/i) ||
        html.match(/<meta[^>]+content=["']([^"']{10,260})["'][^>]+name=["']description["']/i) ||
        [])[1] || "";

    return {
      email: emails[0] || "",
      phone: phones[0] || "",
      linkedinUrl: linkedin,
      socialUrls: socials,
      description: metaDesc.replace(/\s+/g, " ").trim(),
    };
  };

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": APP_UA, Accept: "text/html,*/*" },
      redirect: "follow",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return empty;
    const html = (await res.text()).slice(0, 120_000);
    const home = extractFromHtml(html);
    if (home.email) return home;

    // Try /contact quickly if homepage had no email
    const contactUrl = new URL("/contact", url).toString();
    if (isSafePublicUrl(contactUrl)) {
      const res2 = await fetch(contactUrl, {
        headers: { "User-Agent": APP_UA, Accept: "text/html,*/*" },
        redirect: "follow",
        signal: AbortSignal.timeout(4000),
      }).catch(() => null);
      if (res2?.ok) {
        const html2 = (await res2.text()).slice(0, 80_000);
        const sub = extractFromHtml(html2);
        return {
          email: home.email || sub.email,
          phone: home.phone || sub.phone,
          linkedinUrl: home.linkedinUrl || sub.linkedinUrl,
          socialUrls: Array.from(new Set([...home.socialUrls, ...sub.socialUrls])).slice(0, 5),
          description: home.description || sub.description,
        };
      }
    }
    return home;
  } catch {
    return empty;
  }
}

// ----------------------------------------------------------------------------
// Zero-key local business discovery: Photon (OpenStreetMap search) + OSM contact tags
// ----------------------------------------------------------------------------
type PhotonFeature = {
  properties: {
    osm_id?: number;
    osm_type?: string;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
    extent?: number[];
  };
  geometry?: { coordinates?: number[] };
};

const PHOTON_SKIP_KEYS = new Set(["place", "highway", "boundary", "landuse", "natural", "waterway", "railway", "building"]);

async function photonSearch(q: string, extra: string, limit: number): Promise<PhotonFeature[]> {
  try {
    const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=${limit}&lang=en${extra}`, {
      headers: { "User-Agent": APP_UA },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { features?: PhotonFeature[] };
    return data.features ?? [];
  } catch {
    return [];
  }
}

/** The bounding box of a city or country, as Photon's bbox parameter (minLon,minLat,maxLon,maxLat). */
async function photonAreaBox(location: string): Promise<string> {
  if (!location.trim()) return "";
  const [place] = await photonSearch(location, "&osm_tag=place", 1);
  if (!place) return "";
  const e = place.properties.extent;
  if (e && e.length === 4) {
    return `&bbox=${Math.min(e[0], e[2])},${Math.min(e[1], e[3])},${Math.max(e[0], e[2])},${Math.max(e[1], e[3])}`;
  }
  const c = place.geometry?.coordinates;
  if (c && c.length === 2) return `&bbox=${c[0] - 0.25},${c[1] - 0.25},${c[0] + 0.25},${c[1] + 0.25}`;
  return "";
}

/** Reads website, phone and email tags for OSM objects in batches from the public OSM API. */
async function osmContactTags(items: Array<{ type: string; id: number }>): Promise<Map<string, Record<string, string>>> {
  const out = new Map<string, Record<string, string>>();
  const groups: Record<string, number[]> = { node: [], way: [], relation: [] };
  for (const it of items) groups[it.type]?.push(it.id);
  await Promise.all(
    Object.entries(groups)
      .filter(([, ids]) => ids.length)
      .map(async ([type, ids]) => {
        try {
          const res = await fetch(`https://api.openstreetmap.org/api/0.6/${type}s.json?${type}s=${ids.join(",")}`, {
            headers: { "User-Agent": APP_UA },
            signal: AbortSignal.timeout(8000),
          });
          if (!res.ok) return;
          const data = (await res.json()) as { elements?: Array<{ type: string; id: number; tags?: Record<string, string> }> };
          for (const el of data.elements ?? []) out.set(`${el.type}/${el.id}`, el.tags ?? {});
        } catch {
          /* contact tags are a bonus; the lead still stands without them */
        }
      })
  );
  return out;
}

async function discoverPhotonBusinesses(industry: string, location: string, keywords: string, want: number): Promise<LeadRecord[]> {
  const box = await photonAreaBox(location);
  const base = industry.trim();
  const singular = base.replace(/ies\b/i, "y").replace(/(?<![s])s\b/i, "");
  const queries = Array.from(new Set([base, singular, keywords.trim() ? `${keywords.trim()} ${singular}` : ""].filter(Boolean)));

  const typeName: Record<string, string> = { N: "node", W: "way", R: "relation" };
  const found = new Map<string, PhotonFeature>();
  const batches = await Promise.all(queries.map((q) => photonSearch(location && !box ? `${q} ${location}` : q, box, 20)));
  for (const f of batches.flat()) {
    const p = f.properties;
    if (!p.name || !p.osm_id || !p.osm_type || PHOTON_SKIP_KEYS.has(p.osm_key || "")) continue;
    const key = `${typeName[p.osm_type] ?? "node"}/${p.osm_id}`;
    if (!found.has(key)) found.set(key, f);
  }
  const picked = [...found.entries()].slice(0, Math.max(want, 10));
  const tags = await osmContactTags(picked.map(([k]) => ({ type: k.split("/")[0], id: Number(k.split("/")[1]) })));

  return picked.map(([key, f]) => {
    const p = f.properties;
    const t = tags.get(key) ?? {};
    const rawSite = (t.website || t["contact:website"] || t.url || "").trim();
    const website = rawSite ? (/^https?:\/\//i.test(rawSite) ? rawSite : `https://${rawSite}`) : "";
    const email = (t.email || t["contact:email"] || "").trim();
    const phone = (t.phone || t["contact:phone"] || t["contact:mobile"] || "").trim();
    const socials = [t["contact:facebook"], t["contact:instagram"], t.facebook, t.instagram]
      .filter((s): s is string => Boolean(s && /^https?:\/\//i.test(s)));
    const linkedin = (t["contact:linkedin"] || "").trim();
    let fitScore = 70;
    if (website) fitScore += 8;
    if (phone) fitScore += 6;
    if (email) fitScore += 6;
    const place = [p.street ? `${p.housenumber ? `${p.housenumber} ` : ""}${p.street}` : "", p.district, p.city, p.state, p.country]
      .filter(Boolean)
      .join(", ");
    return {
      id: `lead_photon_${key.replace("/", "_")}`,
      companyName: p.name!.split(/\s+\|\s+/)[0].trim().slice(0, 80),
      contactName: "",
      roleTitle: "Owner / Manager",
      industry: p.osm_value && p.osm_value !== "yes" ? p.osm_value.replace(/_/g, " ") : industry,
      location: place || location || "",
      website,
      email,
      phone,
      linkedinUrl: /^https?:\/\//i.test(linkedin) ? linkedin : "",
      socialUrls: socials,
      description: `${p.name}${place ? `, ${place}` : ""}`.slice(0, 220),
      fitScore,
      priority: fitScore >= 84 ? "Hot" : fitScore >= 76 ? "Warm" : "Research",
      buyingSignal: `Active ${industry} business listed on OpenStreetMap${location ? ` in ${location}` : ""}${website ? " with a live website" : ""}.`,
      outreachAngle: "",
      source: "OpenStreetMap",
      sourceUrl: `https://www.openstreetmap.org/${key}`,
      verified: true,
    } satisfies LeadRecord;
  });
}

export async function generateLeadsLive(params: {
  industry: string;
  location: string;
  keywords: string;
  keys: CompanyToolKeys;
  limit?: number;
}): Promise<{
  leads: LeadRecord[];
  sourcesUsed: string[];
}> {
  const limit = params.limit ?? 18;
  const leads: LeadRecord[] = [];
  const seen = new Set<string>();
  const sourcesUsed = new Set<string>();

  const pushLead = (l: LeadRecord) => {
    const key = (l.website || l.companyName).toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "").trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    leads.push(l);
  };

  // 1. Apollo.io Organization Search (when connected)
  if (params.keys.apolloApiKey) {
    try {
      const res = await fetch("https://api.apollo.io/v1/mixed_companies/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Api-Key": params.keys.apolloApiKey,
        },
        body: JSON.stringify({
          q_organization_keyword_tags: [params.industry, params.keywords].filter(Boolean),
          organization_locations: params.location ? [params.location] : undefined,
          per_page: Math.min(15, limit),
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          organizations?: Array<{
            id?: string;
            name?: string;
            website_url?: string;
            linkedin_url?: string;
            phone?: string;
            industry?: string;
            city?: string;
            country?: string;
            short_description?: string;
          }>;
        };
        if (data.organizations?.length) sourcesUsed.add("Apollo.io");
        for (const o of data.organizations ?? []) {
          if (!o.name) continue;
          pushLead({
            id: `lead_apollo_${o.id || crypto.randomBytes(4).toString("hex")}`,
            companyName: o.name,
            contactName: "",
            roleTitle: "Decision Maker",
            industry: o.industry || params.industry,
            location: [o.city, o.country].filter(Boolean).join(", ") || params.location || "Global",
            website: o.website_url || "",
            email: "",
            phone: o.phone || "",
            linkedinUrl: o.linkedin_url || "",
            socialUrls: o.linkedin_url ? [o.linkedin_url] : [],
            description: (o.short_description || "").slice(0, 220),
            fitScore: 84,
            priority: "Hot",
            buyingSignal: `Matched Apollo B2B directory for ${params.industry}${params.location ? ` in ${params.location}` : ""}.`,
            outreachAngle: "",
            source: "Apollo.io",
            sourceUrl: o.linkedin_url || o.website_url || "https://app.apollo.io",
            verified: true,
          });
        }
      }
    } catch (e) {
      console.warn("[leads] Apollo search failed:", e);
    }
  }

  // 2. Serper / Tavily / Brave Google Lead Search (when connected)
  if (params.keys.serperApiKey || params.keys.tavilyApiKey || params.keys.braveApiKey) {
    const queries = [
      `${params.industry} ${params.location} ${params.keywords}`.trim(),
      `${params.industry} companies ${params.location} contact email`.trim(),
    ];
    for (const q of queries) {
      const { hits, provider } = await searchWeb(q, params.keys, 10);
      if (hits.length) sourcesUsed.add(provider);
      for (const h of hits) {
        if (/wikipedia\.org|yelp\.com|clutch\.co|goodfirms|linkedin\.com\/jobs|indeed\.com|glassdoor/i.test(h.url)) continue;
        const host = (() => {
          try {
            return new URL(h.url).origin;
          } catch {
            return h.url;
          }
        })();
        const companyName = h.title.split(/\s+[-–—|:]\s+/)[0]?.trim() || new URL(host).hostname.replace(/^www\./, "");
        pushLead({
          id: `lead_web_${crypto.createHash("md5").update(host).digest("hex").slice(0, 8)}`,
          companyName: companyName.slice(0, 70),
          contactName: "",
          roleTitle: "Founder / Head of Operations",
          industry: params.industry,
          location: params.location || "Global",
          website: host,
          email: "",
          phone: "",
          linkedinUrl: "",
          socialUrls: [],
          description: h.snippet.slice(0, 220),
          fitScore: 78,
          priority: "Warm",
          buyingSignal: `Active web presence matching "${params.industry}"${params.location ? ` in ${params.location}` : ""}.`,
          outreachAngle: "",
          source: provider,
          sourceUrl: h.url,
          verified: true,
        });
      }
    }
  }

  // 3a. Zero-key local business discovery inside the target city: Photon + OpenStreetMap contact tags.
  if (leads.length < limit) {
    try {
      const local = await discoverPhotonBusinesses(params.industry, params.location, params.keywords, limit - leads.length + 6);
      if (local.length) sourcesUsed.add("OpenStreetMap (Photon)");
      for (const l of local) pushLead(l);
    } catch (e) {
      console.warn("[leads] Photon failed:", e);
    }
  }

  // 3. Zero-key Live Local & Commercial Business Discovery: OpenStreetMap Nominatim
  if (leads.length < limit) {
    try {
      const q = `${params.industry}${params.location ? ` in ${params.location}` : ""}`.trim();
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&extratags=1&limit=12`,
        { headers: { "User-Agent": APP_UA }, signal: AbortSignal.timeout(8000) }
      );
      if (res.ok) {
        const places = (await res.json()) as Array<{
          place_id?: number;
          name?: string;
          display_name?: string;
          type?: string;
          extratags?: Record<string, string>;
        }>;
        if (places.length) sourcesUsed.add("OpenStreetMap Directory");
        for (const p of places) {
          const name = (p.name || p.display_name?.split(",")[0] || "").trim();
          if (!name || name.length < 2) continue;
          const tags = p.extratags || {};
          const website = tags.website || tags["contact:website"] || tags.url || "";
          const email = tags.email || tags["contact:email"] || "";
          const phone = tags.phone || tags["contact:phone"] || "";
          pushLead({
            id: `lead_osm_${p.place_id || crypto.randomBytes(4).toString("hex")}`,
            companyName: name,
            contactName: "",
            roleTitle: "Owner / Manager",
            industry: p.type && p.type !== "yes" ? p.type.replace(/_/g, " ") : params.industry,
            location: p.display_name?.split(",").slice(1, 4).join(",").trim() || params.location || "",
            website,
            email,
            phone,
            linkedinUrl: "",
            socialUrls: [],
            description: p.display_name?.slice(0, 180) || "",
            fitScore: website || email || phone ? 78 : 66,
            priority: website && (email || phone) ? "Hot" : "Warm",
            buyingSignal: `Verified active business listed in ${params.location || "target area"}${website ? " with live website" : ""}.`,
            outreachAngle: "",
            source: "OpenStreetMap",
            sourceUrl: website || `https://www.openstreetmap.org/search?query=${encodeURIComponent(name)}`,
            verified: true,
          });
        }
      }
    } catch (e) {
      console.warn("[leads] Nominatim failed:", e);
    }
  }

  // 4. Zero-key Live Tech / SaaS / Agency Discovery: GitHub Organizations API + /orgs/{login}
  if (leads.length < limit) {
    try {
      const ghHeaders = githubHeaders(params.keys.githubToken);
      const ghQuery = [
        "type:org",
        params.location ? `location:"${params.location}"` : "",
        params.keywords ? params.keywords.split(/\s+/).slice(0, 2).join(" ") : params.industry.split(/\s+/)[0],
      ]
        .filter(Boolean)
        .join(" ");
      const res = await fetch(
        `https://api.github.com/search/users?q=${encodeURIComponent(ghQuery)}&per_page=10`,
        { headers: ghHeaders, signal: AbortSignal.timeout(8000) }
      );
      if (res.ok) {
        const data = (await res.json()) as { items?: Array<{ login: string; html_url: string }> };
        if (data.items?.length) sourcesUsed.add("GitHub Organizations");
        const orgDetails = await Promise.all(
          (data.items ?? []).slice(0, 8).map(async (item) => {
            try {
              const r2 = await fetch(`https://api.github.com/orgs/${encodeURIComponent(item.login)}`, {
                headers: ghHeaders,
                signal: AbortSignal.timeout(5000),
              });
              if (!r2.ok) return null;
              return (await r2.json()) as {
                login: string;
                name?: string | null;
                description?: string | null;
                blog?: string | null;
                email?: string | null;
                location?: string | null;
                twitter_username?: string | null;
                html_url?: string;
                public_repos?: number;
              };
            } catch {
              return null;
            }
          })
        );
        for (const org of orgDetails) {
          if (!org) continue;
          const website = org.blog?.trim()
            ? /^https?:\/\//i.test(org.blog.trim())
              ? org.blog.trim()
              : `https://${org.blog.trim()}`
            : "";
          pushLead({
            id: `lead_ghorg_${org.login}`,
            companyName: (org.name || org.login).trim(),
            contactName: "",
            roleTitle: "CTO / Engineering Lead",
            industry: params.industry,
            location: (org.location || params.location || "Global").trim(),
            website,
            email: org.email?.trim() || "",
            phone: "",
            linkedinUrl: "",
            socialUrls: org.twitter_username ? [`https://x.com/${org.twitter_username}`] : [],
            description: (org.description || `Active organization on GitHub with ${org.public_repos ?? 0} public repositories.`).slice(0, 220),
            fitScore: org.email || website ? 82 : 70,
            priority: org.email && website ? "Hot" : "Warm",
            buyingSignal: `Active engineering organization (${org.public_repos ?? 0} public repos)${org.location ? ` in ${org.location}` : ""}.`,
            outreachAngle: "",
            source: "GitHub Orgs",
            sourceUrl: org.html_url || `https://github.com/${org.login}`,
            verified: true,
          });
        }
      }
    } catch (e) {
      console.warn("[leads] GitHub orgs failed:", e);
    }
  }

  // 5. Enrich discovered leads that have a live website in parallel to extract REAL emails, phones, LinkedIn URLs!
  const toEnrich = leads.filter((l) => l.website && (!l.email || !l.phone || !l.linkedinUrl)).slice(0, 12);
  await Promise.all(
    toEnrich.map(async (lead) => {
      const info = await enrichWebsiteContact(lead.website);
      if (info.email && !lead.email) lead.email = info.email;
      if (info.phone && !lead.phone) lead.phone = info.phone;
      if (info.linkedinUrl && !lead.linkedinUrl) lead.linkedinUrl = info.linkedinUrl;
      if (info.socialUrls.length) {
        lead.socialUrls = Array.from(new Set([...lead.socialUrls, ...info.socialUrls])).slice(0, 5);
      }
      if (info.description && lead.description.length < 40) lead.description = info.description;
      // Boost verified fit score when direct contact details are confirmed on their live website
      let score = lead.fitScore;
      if (lead.email) score = Math.min(98, score + 10);
      if (lead.phone) score = Math.min(98, score + 4);
      if (lead.linkedinUrl) score = Math.min(98, score + 4);
      lead.fitScore = score;
      lead.priority = score >= 84 ? "Hot" : score >= 70 ? "Warm" : "Research";
    })
  );

  leads.sort((a, b) => b.fitScore - a.fitScore);
  return {
    leads: leads.slice(0, limit),
    sourcesUsed: [...sourcesUsed],
  };
}
