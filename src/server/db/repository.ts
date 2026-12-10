import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { eq, desc, asc } from "drizzle-orm";
import { ensureSchema, getNeonDb, isNeonConfigured } from "@/server/db/client";
import * as schema from "@/server/db/schema";
import { normalizeModelId } from "@/server/ai/model-router";
import {
  buildDefaultAgentsForCompany,
  buildDefaultConnectorsForCompany,
  createInitialSeedSnapshot,
  DEFAULT_ROUTING,
} from "@/server/db/seed-data";
import { getSkillNamesForDepartment } from "@/server/skills/registry";
import { CORE_DEPARTMENTS, type Agent, type ApprovalItem, type BrandMemory, type Company, type Connector, type ConnectorPlatform, type DepartmentId, type Mission, type MissionStep, type PublishLog, type StoreSnapshot } from "@/types/domain";

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "agentorg-state.json");

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || `company-${Date.now()}`;
}

// ============================================================
// Local Sandbox JSON Persistence (used when DATABASE_URL is empty)
// ============================================================

/** Free OpenRouter models get retired. Agents still on a retired model move to the department default. */
function migrateRetiredModels(snapshot: StoreSnapshot): boolean {
  let changed = false;
  for (const agent of snapshot.agents ?? []) {
    if (normalizeModelId(agent.primaryModel) === agent.primaryModel) continue;
    const route = DEFAULT_ROUTING[agent.department];
    if (!route) continue;
    agent.primaryModel = route.primaryModel;
    agent.fallbackModels = [...route.fallbackModels];
    changed = true;
  }
  return changed;
}

function readLocalStore(): StoreSnapshot {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const seed = createInitialSeedSnapshot();
      writeLocalStore(seed);
      return seed;
    }
    const raw = fs.readFileSync(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as StoreSnapshot;
    if (migrateRetiredModels(parsed)) writeLocalStore(parsed);
    if (!parsed.companies || parsed.companies.length === 0) {
      const seed = createInitialSeedSnapshot();
      writeLocalStore(seed);
      return seed;
    }
    return parsed;
  } catch {
    const seed = createInitialSeedSnapshot();
    writeLocalStore(seed);
    return seed;
  }
}

function writeLocalStore(snapshot: StoreSnapshot): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(snapshot, null, 2), "utf-8");
}

const CORE_DEPT_SET = new Set<string>(CORE_DEPARTMENTS);

/** Ensures every company has the focused 9-agent roster with installed skills, prunes obsolete departments, and adds new connectors. */
function computeOrgSync(snap: StoreSnapshot): {
  missingAgents: Agent[];
  obsoleteAgentIds: string[];
  upgradedAgents: Agent[];
  missingConnectors: Connector[];
} {
  const missingAgents: Agent[] = [];
  const obsoleteAgentIds: string[] = [];
  const upgradedAgents: Agent[] = [];
  const missingConnectors: Connector[] = [];

  for (const company of snap.companies) {
    const companyAgents = snap.agents.filter((a) => a.companyId === company.id);
    const defaults = buildDefaultAgentsForCompany(company);
    const defaultsByDept = new Map(defaults.map((d) => [d.department, d]));
    const haveDept = new Set<string>();
    const execId = companyAgents.find((a) => a.department === "executive")?.id ?? defaults.find((d) => d.department === "executive")?.id ?? null;

    for (const existing of companyAgents) {
      if (!CORE_DEPT_SET.has(existing.department)) {
        obsoleteAgentIds.push(existing.id);
        continue;
      }
      haveDept.add(existing.department);
      const target = defaultsByDept.get(existing.department);
      if (target && !existing.systemPrompt.includes("=== INSTALLED SKILL:")) {
        upgradedAgents.push({
          ...existing,
          name: target.name,
          roleTitle: target.roleTitle,
          description: target.description,
          systemPrompt: target.systemPrompt,
          tools: target.tools,
          skills: target.skills,
        });
      }
    }

    for (const def of defaults) {
      if (haveDept.has(def.department)) continue;
      haveDept.add(def.department);
      missingAgents.push({ ...def, reportsToId: def.department === "executive" ? null : execId });
    }

    const haveConn = new Set(snap.connectors.filter((c) => c.companyId === company.id).map((c) => c.platform));
    for (const conn of buildDefaultConnectorsForCompany(company)) {
      if (haveConn.has(conn.platform)) continue;
      haveConn.add(conn.platform);
      missingConnectors.push(conn);
    }
  }

  return { missingAgents, obsoleteAgentIds, upgradedAgents, missingConnectors };
}

// Mask sensitive token fields before returning connector config to client UI
export function maskConnectorForClient(connector: Connector): Connector {
  const maskedConfig: Record<string, string> = {};
  for (const [k, v] of Object.entries(connector.config || {})) {
    if (!v) {
      maskedConfig[k] = "";
    } else if (
      k.toLowerCase().includes("token") ||
      k.toLowerCase().includes("secret") ||
      k.toLowerCase().includes("key")
    ) {
      maskedConfig[k] = v.length > 10 ? `${v.slice(0, 6)}••••${v.slice(-4)}` : "••••••••";
    } else {
      maskedConfig[k] = v;
    }
  }
  return { ...connector, config: maskedConfig };
}

// ============================================================
// Dual-Mode Repository (Neon Postgres when configured, else Local JSON)
// ============================================================

export const repo = {
  isNeon(): boolean {
    return isNeonConfigured();
  },

  async resetDemoData(): Promise<StoreSnapshot> {
    const seed = createInitialSeedSnapshot();
    const db = getNeonDb();
    if (!db) {
      writeLocalStore(seed);
      return seed;
    }

    // In Neon mode, ensure seed records exist (non-destructive if already seeded)
    for (const c of seed.companies) {
      await db
        .insert(schema.companies)
        .values({ ...c, createdAt: new Date(c.createdAt), updatedAt: new Date(c.updatedAt) })
        .onConflictDoNothing();
    }
    for (const a of seed.agents) {
      const { skills: _s, ...agentRow } = a;
      await db
        .insert(schema.agents)
        .values({ ...agentRow, createdAt: new Date(a.createdAt) })
        .onConflictDoNothing();
    }
    for (const m of seed.memories) {
      await db
        .insert(schema.brandMemories)
        .values({ ...m, createdAt: new Date(m.createdAt) })
        .onConflictDoNothing();
    }
    for (const conn of seed.connectors) {
      await db
        .insert(schema.connectors)
        .values({
          ...conn,
          lastTestedAt: conn.lastTestedAt ? new Date(conn.lastTestedAt) : null,
          updatedAt: new Date(conn.updatedAt),
        })
        .onConflictDoNothing();
    }
    for (const ap of seed.approvals) {
      await db
        .insert(schema.approvals)
        .values({
          ...ap,
          publishedAt: ap.publishedAt ? new Date(ap.publishedAt) : null,
          scheduledFor: ap.scheduledFor ? new Date(ap.scheduledFor) : null,
          createdAt: new Date(ap.createdAt),
        })
        .onConflictDoNothing();
    }
    return this.getFullSnapshot();
  },

  async getFullSnapshot(): Promise<StoreSnapshot> {
    const snap = await this.loadSnapshot();
    const { missingAgents, obsoleteAgentIds, upgradedAgents, missingConnectors } = computeOrgSync(snap);
    const hasChanges =
      missingAgents.length > 0 ||
      obsoleteAgentIds.length > 0 ||
      upgradedAgents.length > 0 ||
      missingConnectors.length > 0;

    if (hasChanges) {
      const db = getNeonDb();
      if (db) {
        if (obsoleteAgentIds.length) {
          for (const id of obsoleteAgentIds) {
            await db.delete(schema.agents).where(eq(schema.agents.id, id));
          }
        }
        if (upgradedAgents.length) {
          for (const a of upgradedAgents) {
            await db
              .update(schema.agents)
              .set({
                name: a.name,
                roleTitle: a.roleTitle,
                description: a.description,
                systemPrompt: a.systemPrompt,
                tools: a.tools,
              })
              .where(eq(schema.agents.id, a.id));
          }
        }
        if (missingAgents.length) {
          await db
            .insert(schema.agents)
            .values(missingAgents.map(({ skills: _s, ...a }) => ({ ...a, createdAt: new Date(a.createdAt) })))
            .onConflictDoNothing();
        }
        if (missingConnectors.length) {
          await db
            .insert(schema.connectors)
            .values(
              missingConnectors.map((c) => ({
                ...c,
                lastTestedAt: null,
                updatedAt: new Date(c.updatedAt),
              }))
            )
            .onConflictDoNothing();
        }
      } else {
        const store = readLocalStore();
        const obsoleteSet = new Set(obsoleteAgentIds);
        const upgradeMap = new Map(upgradedAgents.map((a) => [a.id, a]));
        store.agents = store.agents
          .filter((a) => !obsoleteSet.has(a.id))
          .map((a) => upgradeMap.get(a.id) ?? a);
        store.agents.push(...missingAgents);
        store.connectors.push(...missingConnectors);
        writeLocalStore(store);
      }

      const obsoleteSet = new Set(obsoleteAgentIds);
      const upgradeMap = new Map(upgradedAgents.map((a) => [a.id, a]));
      snap.agents = snap.agents
        .filter((a) => !obsoleteSet.has(a.id))
        .map((a) => upgradeMap.get(a.id) ?? a);
      snap.agents.push(...missingAgents);
      snap.connectors.push(...missingConnectors);
    }

    // Always attach installed skill names to every returned agent for UI display.
    snap.agents = snap.agents.map((a) => ({
      ...a,
      skills: a.skills?.length ? a.skills : getSkillNamesForDepartment(a.department),
    }));
    return snap;
  },

  async loadSnapshot(): Promise<StoreSnapshot> {
    const db = getNeonDb();
    if (!db) {
      return readLocalStore();
    }
    await ensureSchema();

    const [
      companyRows,
      agentRows,
      memoryRows,
      missionRows,
      stepRows,
      approvalRows,
      connectorRows,
      logRows,
    ] = await Promise.all([
      db.select().from(schema.companies).orderBy(asc(schema.companies.createdAt)),
      db.select().from(schema.agents).orderBy(asc(schema.agents.createdAt)),
      db.select().from(schema.brandMemories).orderBy(desc(schema.brandMemories.createdAt)),
      db.select().from(schema.missions).orderBy(desc(schema.missions.createdAt)),
      db.select().from(schema.missionSteps).orderBy(asc(schema.missionSteps.stepOrder)),
      db.select().from(schema.approvals).orderBy(desc(schema.approvals.createdAt)),
      db.select().from(schema.connectors).orderBy(asc(schema.connectors.platform)),
      db.select().from(schema.publishLogs).orderBy(desc(schema.publishLogs.createdAt)),
    ]);

    if (companyRows.length === 0) {
      await this.resetDemoData();
      return this.getFullSnapshot();
    }

    const stepsByMission = new Map<string, MissionStep[]>();
    for (const s of stepRows) {
      const list = stepsByMission.get(s.missionId) ?? [];
      list.push({
        id: s.id,
        missionId: s.missionId,
        agentId: s.agentId,
        agentName: s.agentName,
        department: s.department as DepartmentId,
        stepOrder: s.stepOrder,
        status: s.status as MissionStep["status"],
        modelUsed: s.modelUsed,
        fallbackTriggered: s.fallbackTriggered,
        promptSummary: s.promptSummary,
        outputMarkdown: s.outputMarkdown,
        artifactTitle: s.artifactTitle,
        artifactType: s.artifactType as MissionStep["artifactType"],
        tokensUsed: s.tokensUsed,
        costUsd: s.costUsd,
        durationMs: s.durationMs,
        createdAt: s.createdAt.toISOString(),
      });
      stepsByMission.set(s.missionId, list);
    }

    return {
      companies: companyRows.map((c) => ({
        ...c,
        products: c.products ?? [],
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      })),
      agents: agentRows.map((a) => ({
        ...a,
        department: a.department as DepartmentId,
        fallbackModels: a.fallbackModels ?? [],
        tools: a.tools ?? [],
        status: a.status as Agent["status"],
        createdAt: a.createdAt.toISOString(),
      })),
      memories: memoryRows.map((m) => ({
        ...m,
        category: m.category as BrandMemory["category"],
        tags: m.tags ?? [],
        createdAt: m.createdAt.toISOString(),
      })),
      missions: missionRows.map((m) => ({
        ...m,
        departments: (m.departments ?? []) as DepartmentId[],
        status: m.status as Mission["status"],
        executionMode: m.executionMode as Mission["executionMode"],
        steps: stepsByMission.get(m.id) ?? [],
        createdAt: m.createdAt.toISOString(),
        completedAt: m.completedAt ? m.completedAt.toISOString() : null,
      })),
      approvals: approvalRows.map((a) => ({
        ...a,
        department: a.department as DepartmentId,
        platform: a.platform as ApprovalItem["platform"],
        hashtags: a.hashtags ?? [],
        status: a.status as ApprovalItem["status"],
        publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
        scheduledFor: a.scheduledFor ? a.scheduledFor.toISOString() : null,
        createdAt: a.createdAt.toISOString(),
      })),
      connectors: connectorRows.map((c) => ({
        ...c,
        platform: c.platform as ConnectorPlatform,
        status: c.status as Connector["status"],
        mode: c.mode as Connector["mode"],
        config: c.config ?? {},
        lastTestedAt: c.lastTestedAt ? c.lastTestedAt.toISOString() : null,
        updatedAt: c.updatedAt.toISOString(),
      })),
      publishLogs: logRows.map((l) => ({
        ...l,
        platform: l.platform as PublishLog["platform"],
        mode: l.mode as PublishLog["mode"],
        status: l.status as PublishLog["status"],
        createdAt: l.createdAt.toISOString(),
      })),
    };
  },

  async getCompany(companyId: string): Promise<Company | null> {
    const snap = await this.getFullSnapshot();
    return snap.companies.find((c) => c.id === companyId) ?? null;
  },

  async createCompany(input: {
    name: string;
    tagline: string;
    industry: string;
    brandColor?: string;
    accentColor?: string;
    mission: string;
    targetAudience: string;
    brandVoice: string;
    prohibitedTerms?: string;
    websiteUrl?: string;
    products?: string[];
  }): Promise<{ company: Company; agents: Agent[]; connectors: Connector[] }> {
    const now = new Date().toISOString();
    const slug = `${slugify(input.name)}-${crypto.randomBytes(2).toString("hex")}`;
    const company: Company = {
      id: makeId("cmp"),
      slug,
      name: input.name.trim(),
      tagline: input.tagline.trim(),
      industry: input.industry.trim(),
      brandColor: input.brandColor || "#6366f1",
      accentColor: input.accentColor || "#06b6d4",
      mission: input.mission.trim(),
      targetAudience: input.targetAudience.trim(),
      brandVoice: input.brandVoice.trim(),
      prohibitedTerms: input.prohibitedTerms?.trim() || "",
      websiteUrl: input.websiteUrl?.trim() || "",
      products: input.products ?? [],
      createdAt: now,
      updatedAt: now,
    };

    const defaultAgents = buildDefaultAgentsForCompany(company);
    const defaultConnectors = buildDefaultConnectorsForCompany(company);
    const db = getNeonDb();

    if (!db) {
      const store = readLocalStore();
      store.companies.push(company);
      store.agents.push(...defaultAgents);
      store.connectors.push(...defaultConnectors);
      writeLocalStore(store);
      return { company, agents: defaultAgents, connectors: defaultConnectors };
    }

    await db.insert(schema.companies).values({
      ...company,
      createdAt: new Date(company.createdAt),
      updatedAt: new Date(company.updatedAt),
    });
    for (const a of defaultAgents) {
      const { skills: _s, ...agentRow } = a;
      await db.insert(schema.agents).values({ ...agentRow, createdAt: new Date(a.createdAt) });
    }
    for (const c of defaultConnectors) {
      await db.insert(schema.connectors).values({
        ...c,
        lastTestedAt: null,
        updatedAt: new Date(c.updatedAt),
      });
    }
    return { company, agents: defaultAgents, connectors: defaultConnectors };
  },

  async updateCompany(companyId: string, patch: Partial<Company>): Promise<Company | null> {
    const now = new Date().toISOString();
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      const idx = store.companies.findIndex((c) => c.id === companyId);
      if (idx === -1) return null;
      store.companies[idx] = { ...store.companies[idx], ...patch, id: companyId, updatedAt: now };
      writeLocalStore(store);
      return store.companies[idx];
    }

    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = patch;
    await db
      .update(schema.companies)
      .set({ ...rest, updatedAt: new Date(now) })
      .where(eq(schema.companies.id, companyId));
    return this.getCompany(companyId);
  },

  async createAgent(input: Omit<Agent, "id" | "createdAt">): Promise<Agent> {
    const agent: Agent = {
      ...input,
      id: makeId("agt"),
      createdAt: new Date().toISOString(),
    };
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      store.agents.push(agent);
      writeLocalStore(store);
      return agent;
    }
    const { skills: _s, ...agentRow } = agent;
    await db.insert(schema.agents).values({ ...agentRow, createdAt: new Date(agent.createdAt) });
    return agent;
  },

  async updateAgent(agentId: string, patch: Partial<Agent>): Promise<Agent | null> {
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      const idx = store.agents.findIndex((a) => a.id === agentId);
      if (idx === -1) return null;
      store.agents[idx] = { ...store.agents[idx], ...patch, id: agentId };
      writeLocalStore(store);
      return store.agents[idx];
    }
    const { id: _id, createdAt: _c, skills: _s, ...rest } = patch;
    await db.update(schema.agents).set(rest).where(eq(schema.agents.id, agentId));
    const snap = await this.getFullSnapshot();
    return snap.agents.find((a) => a.id === agentId) ?? null;
  },

  async deleteAgent(agentId: string): Promise<boolean> {
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      const before = store.agents.length;
      store.agents = store.agents.filter((a) => a.id !== agentId);
      writeLocalStore(store);
      return store.agents.length < before;
    }
    await db.delete(schema.agents).where(eq(schema.agents.id, agentId));
    return true;
  },

  async applyModelPreset(companyId: string, preset: "free" | "pro"): Promise<Agent[]> {
    const freeMap: Partial<Record<DepartmentId, string>> = {
      executive: "nvidia/nemotron-3-ultra-550b-a55b:free",
      research: "nvidia/nemotron-3-ultra-550b-a55b:free",
      design: "nvidia/nemotron-3.5-super-vl:free",
      development: "nvidia/nemotron-3-ultra-550b-a55b:free",
      social_media: "nvidia/nemotron-3.5-lightning:free",
      hr: "nvidia/nemotron-3.5-lightning:free",
    };
    // "pro" now means your own DeepSeek key for every department.
    const proMap: Partial<Record<DepartmentId, string>> = {
      executive: "deepseek:deepseek-v4-pro",
      research: "deepseek:deepseek-v4-pro",
      design: "deepseek:deepseek-v4-pro",
      development: "deepseek:deepseek-v4-pro",
      social_media: "deepseek:deepseek-v4-pro",
      hr: "deepseek:deepseek-v4-pro",
    };

    const targetMap = preset === "free" ? freeMap : proMap;
    const snap = await this.getFullSnapshot();
    const companyAgents = snap.agents.filter((a) => a.companyId === companyId);

    for (const ag of companyAgents) {
      const primaryModel = targetMap[ag.department] ?? (preset === "free" ? "nvidia/nemotron-3-ultra-550b-a55b:free" : "deepseek:deepseek-v4-pro");
      await this.updateAgent(ag.id, {
        primaryModel,
        fallbackModels:
          preset === "free"
            ? ["openrouter/free", "deepseek:deepseek-flash"]
            : ["deepseek:deepseek-flash", "nvidia/nemotron-3.5-lightning:free", "openrouter/free"],
      });
    }

    const updated = await this.getFullSnapshot();
    return updated.agents.filter((a) => a.companyId === companyId);
  },

  async createMemory(input: Omit<BrandMemory, "id" | "createdAt">): Promise<BrandMemory> {
    const mem: BrandMemory = {
      ...input,
      id: makeId("mem"),
      createdAt: new Date().toISOString(),
    };
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      store.memories.unshift(mem);
      writeLocalStore(store);
      return mem;
    }
    await db.insert(schema.brandMemories).values({ ...mem, createdAt: new Date(mem.createdAt) });
    return mem;
  },

  async deleteMemory(memoryId: string): Promise<boolean> {
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      store.memories = store.memories.filter((m) => m.id !== memoryId);
      writeLocalStore(store);
      return true;
    }
    await db.delete(schema.brandMemories).where(eq(schema.brandMemories.id, memoryId));
    return true;
  },

  async saveMission(mission: Mission): Promise<Mission> {
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      const idx = store.missions.findIndex((m) => m.id === mission.id);
      if (idx === -1) {
        store.missions.unshift(mission);
      } else {
        store.missions[idx] = mission;
      }
      writeLocalStore(store);
      return mission;
    }

    await db
      .insert(schema.missions)
      .values({
        id: mission.id,
        companyId: mission.companyId,
        title: mission.title,
        objective: mission.objective,
        departments: mission.departments,
        directAgentId: mission.directAgentId ?? null,
        status: mission.status,
        executionMode: mission.executionMode,
        totalTokens: mission.totalTokens,
        totalCostUsd: mission.totalCostUsd,
        totalDurationMs: mission.totalDurationMs,
        createdAt: new Date(mission.createdAt),
        completedAt: mission.completedAt ? new Date(mission.completedAt) : null,
      })
      .onConflictDoUpdate({
        target: schema.missions.id,
        set: {
          title: mission.title,
          departments: mission.departments,
          status: mission.status,
          executionMode: mission.executionMode,
          totalTokens: mission.totalTokens,
          totalCostUsd: mission.totalCostUsd,
          totalDurationMs: mission.totalDurationMs,
          completedAt: mission.completedAt ? new Date(mission.completedAt) : null,
        },
      });

    for (const s of mission.steps) {
      await db
        .insert(schema.missionSteps)
        .values({ ...s, createdAt: new Date(s.createdAt) })
        .onConflictDoUpdate({
          target: schema.missionSteps.id,
          set: {
            status: s.status,
            modelUsed: s.modelUsed,
            fallbackTriggered: s.fallbackTriggered,
            promptSummary: s.promptSummary,
            outputMarkdown: s.outputMarkdown,
            artifactTitle: s.artifactTitle,
            tokensUsed: s.tokensUsed,
            costUsd: s.costUsd,
            durationMs: s.durationMs,
          },
        });
    }
    return mission;
  },

  async createApproval(input: Omit<ApprovalItem, "id" | "createdAt">): Promise<ApprovalItem> {
    const item: ApprovalItem = {
      ...input,
      id: makeId("apr"),
      createdAt: new Date().toISOString(),
    };
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      store.approvals.unshift(item);
      writeLocalStore(store);
      return item;
    }
    await db.insert(schema.approvals).values({
      ...item,
      publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
      scheduledFor: item.scheduledFor ? new Date(item.scheduledFor) : null,
      createdAt: new Date(item.createdAt),
    });
    return item;
  },

  /** Removes a request and everything it produced. Used to clean up evaluation runs. */
  async deleteMission(missionId: string): Promise<void> {
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      const ids = new Set(store.approvals.filter((a) => a.missionId === missionId).map((a) => a.id));
      store.approvals = store.approvals.filter((a) => !ids.has(a.id));
      store.publishLogs = store.publishLogs.filter((l) => !ids.has(l.approvalId));
      store.missions = store.missions.filter((m) => m.id !== missionId);
      writeLocalStore(store);
      return;
    }
    const approvals = await db.select({ id: schema.approvals.id }).from(schema.approvals).where(eq(schema.approvals.missionId, missionId));
    for (const a of approvals) await db.delete(schema.publishLogs).where(eq(schema.publishLogs.approvalId, a.id));
    await db.delete(schema.approvals).where(eq(schema.approvals.missionId, missionId));
    await db.delete(schema.missions).where(eq(schema.missions.id, missionId));
  },

  async deleteApproval(approvalId: string): Promise<boolean> {
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      const before = store.approvals.length;
      store.approvals = store.approvals.filter((a) => a.id !== approvalId);
      store.publishLogs = store.publishLogs.filter((l) => l.approvalId !== approvalId);
      writeLocalStore(store);
      return store.approvals.length < before;
    }
    await db.delete(schema.publishLogs).where(eq(schema.publishLogs.approvalId, approvalId));
    await db.delete(schema.approvals).where(eq(schema.approvals.id, approvalId));
    return true;
  },

  async getApproval(approvalId: string): Promise<ApprovalItem | null> {
    const snap = await this.getFullSnapshot();
    return snap.approvals.find((a) => a.id === approvalId) ?? null;
  },

  async updateApproval(
    approvalId: string,
    patch: Partial<ApprovalItem>
  ): Promise<ApprovalItem | null> {
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      const idx = store.approvals.findIndex((a) => a.id === approvalId);
      if (idx === -1) return null;
      store.approvals[idx] = { ...store.approvals[idx], ...patch, id: approvalId };
      writeLocalStore(store);
      return store.approvals[idx];
    }

    const { id: _id, createdAt: _c, publishedAt, scheduledFor, ...rest } = patch;
    await db
      .update(schema.approvals)
      .set({
        ...rest,
        ...(scheduledFor !== undefined ? { scheduledFor: scheduledFor ? new Date(scheduledFor) : null } : {}),
        ...(publishedAt !== undefined
          ? { publishedAt: publishedAt ? new Date(publishedAt) : null }
          : {}),
      })
      .where(eq(schema.approvals.id, approvalId));
    return this.getApproval(approvalId);
  },

  async getRawConnector(
    companyId: string,
    platform: ConnectorPlatform
  ): Promise<Connector | null> {
    const snap = await this.getFullSnapshot();
    return (
      snap.connectors.find((c) => c.companyId === companyId && c.platform === platform) ?? null
    );
  },

  async updateConnector(
    connectorId: string,
    patch: Partial<Connector>
  ): Promise<Connector | null> {
    const now = new Date().toISOString();
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      const idx = store.connectors.findIndex((c) => c.id === connectorId);
      if (idx === -1) return null;
      const existing = store.connectors[idx];
      // Preserve existing secret values if masked placeholder was sent back
      const mergedConfig = { ...existing.config };
      if (patch.config) {
        for (const [k, v] of Object.entries(patch.config)) {
          if (typeof v === "string" && !v.includes("••••")) {
            mergedConfig[k] = v.trim();
          }
        }
      }
      store.connectors[idx] = {
        ...existing,
        ...patch,
        id: connectorId,
        config: mergedConfig,
        updatedAt: now,
      };
      writeLocalStore(store);
      return store.connectors[idx];
    }

    const snap = await this.getFullSnapshot();
    const existing = snap.connectors.find((c) => c.id === connectorId);
    if (!existing) return null;

    const mergedConfig = { ...existing.config };
    if (patch.config) {
      for (const [k, v] of Object.entries(patch.config)) {
        if (typeof v === "string" && !v.includes("••••")) {
          mergedConfig[k] = v.trim();
        }
      }
    }

    const { id: _id, updatedAt: _u, lastTestedAt, ...rest } = patch;
    await db
      .update(schema.connectors)
      .set({
        ...rest,
        config: mergedConfig,
        ...(lastTestedAt !== undefined
          ? { lastTestedAt: lastTestedAt ? new Date(lastTestedAt) : null }
          : {}),
        updatedAt: new Date(now),
      })
      .where(eq(schema.connectors.id, connectorId));

    const updatedSnap = await this.getFullSnapshot();
    return updatedSnap.connectors.find((c) => c.id === connectorId) ?? null;
  },

  async createPublishLog(input: Omit<PublishLog, "id" | "createdAt">): Promise<PublishLog> {
    const log: PublishLog = {
      ...input,
      id: makeId("pub"),
      createdAt: new Date().toISOString(),
    };
    const db = getNeonDb();
    if (!db) {
      const store = readLocalStore();
      store.publishLogs.unshift(log);
      writeLocalStore(store);
      return log;
    }
    await db.insert(schema.publishLogs).values({
      ...log,
      createdAt: new Date(log.createdAt),
    });
    return log;
  },
};
