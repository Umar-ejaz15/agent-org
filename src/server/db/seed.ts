import "dotenv/config";
import { getNeonDb, isNeonConfigured } from "./client";
import * as schema from "./schema";
import { createInitialSeedSnapshot } from "./seed-data";

async function seed() {
  if (!isNeonConfigured()) {
    console.error("DATABASE_URL is not set. Add your Neon Postgres URL to .env.local first.");
    process.exit(1);
  }

  const db = getNeonDb()!;
  const snap = createInitialSeedSnapshot();

  console.log("Seeding Neon Postgres with AgentOrg OS demo companies...");

  for (const c of snap.companies) {
    await db
      .insert(schema.companies)
      .values({
        ...c,
        createdAt: new Date(c.createdAt),
        updatedAt: new Date(c.updatedAt),
      })
      .onConflictDoNothing();
  }

  for (const a of snap.agents) {
    await db
      .insert(schema.agents)
      .values({
        ...a,
        createdAt: new Date(a.createdAt),
      })
      .onConflictDoNothing();
  }

  for (const m of snap.memories) {
    await db
      .insert(schema.brandMemories)
      .values({
        ...m,
        createdAt: new Date(m.createdAt),
      })
      .onConflictDoNothing();
  }

  for (const mission of snap.missions) {
    await db
      .insert(schema.missions)
      .values({
        id: mission.id,
        companyId: mission.companyId,
        title: mission.title,
        objective: mission.objective,
        departments: mission.departments,
        status: mission.status,
        executionMode: mission.executionMode,
        totalTokens: mission.totalTokens,
        totalCostUsd: mission.totalCostUsd,
        totalDurationMs: mission.totalDurationMs,
        createdAt: new Date(mission.createdAt),
        completedAt: mission.completedAt ? new Date(mission.completedAt) : null,
      })
      .onConflictDoNothing();

    for (const s of mission.steps) {
      await db
        .insert(schema.missionSteps)
        .values({
          ...s,
          createdAt: new Date(s.createdAt),
        })
        .onConflictDoNothing();
    }
  }

  for (const ap of snap.approvals) {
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

  for (const conn of snap.connectors) {
    await db
      .insert(schema.connectors)
      .values({
        ...conn,
        lastTestedAt: conn.lastTestedAt ? new Date(conn.lastTestedAt) : null,
        updatedAt: new Date(conn.updatedAt),
      })
      .onConflictDoNothing();
  }

  console.log(
    `Seeded ${snap.companies.length} companies, ${snap.agents.length} agents, ${snap.connectors.length} connectors, and ${snap.approvals.length} approvals.`
  );
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
