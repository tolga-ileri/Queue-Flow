/**
 * Safe database connection audit — never prints full DATABASE_URL passwords.
 * Usage: npm run db:check
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

// ---------------------------------------------------------------------------
// Load .env.local then .env (mirrors Next.js priority for local dev)
// ---------------------------------------------------------------------------

function loadEnvFile(filename: string, override = false) {
  const path = resolve(process.cwd(), filename);
  if (!existsSync(path)) return false;

  const content = readFileSync(path, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (override || process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
  return true;
}

loadEnvFile(".env");
loadEnvFile(".env.local", true);

// ---------------------------------------------------------------------------
// URL parsing (password redacted)
// ---------------------------------------------------------------------------

type ParsedDbUrl = {
  provider: string;
  host: string;
  port: string;
  database: string;
  username: string;
  sslMode: string | null;
  isNeon: boolean;
  isLocalhost: boolean;
  redactedUrl: string;
  sourceVar: "DATABASE_URL" | "DIRECT_URL" | "missing";
};

function parseDatabaseUrl(raw: string | undefined, sourceVar: ParsedDbUrl["sourceVar"]): ParsedDbUrl | null {
  if (!raw) return null;

  try {
    const normalized = raw.replace(/^postgres(ql)?:\/\//, "http://");
    const url = new URL(normalized);
    const sslMode = url.searchParams.get("sslmode");

    const host = url.hostname;
    const isNeon = host.includes(".neon.tech") || host.includes(".neon.database");
    const isLocalhost = host === "localhost" || host === "127.0.0.1";

    const redacted = raw.replace(/:([^:@/]+)@/, ":***@");

    return {
      provider: "postgresql",
      host,
      port: url.port || "5432",
      database: url.pathname.replace(/^\//, "") || "(default)",
      username: decodeURIComponent(url.username) || "(none)",
      sslMode,
      isNeon,
      isLocalhost,
      redactedUrl: redacted,
      sourceVar,
    };
  } catch {
    return {
      provider: "postgresql",
      host: "(unparseable)",
      port: "?",
      database: "?",
      username: "?",
      sslMode: null,
      isNeon: raw.includes("neon.tech"),
      isLocalhost: raw.includes("localhost"),
      redactedUrl: "(could not parse — check DATABASE_URL format)",
      sourceVar,
    };
  }
}

function printConnectionReport(parsed: ParsedDbUrl) {
  console.log("\n=== Connection report (password redacted) ===\n");
  console.log(`  Source variable : ${parsed.sourceVar}`);
  console.log(`  Provider        : ${parsed.provider}`);
  console.log(`  Host            : ${parsed.host}`);
  console.log(`  Port            : ${parsed.port}`);
  console.log(`  Database name   : ${parsed.database}`);
  console.log(`  Username        : ${parsed.username}`);
  console.log(`  SSL mode        : ${parsed.sslMode ?? "(not in URL — driver default)"}`);
  console.log(`  Looks like Neon : ${parsed.isNeon ? "YES" : "NO"}`);
  console.log(`  Looks localhost : ${parsed.isLocalhost ? "YES" : "NO"}`);
  console.log(`  Redacted URL    : ${parsed.redactedUrl}`);
}

// ---------------------------------------------------------------------------
// Heuristics: QueueFlow vs apartment / wrong project
// ---------------------------------------------------------------------------

const APARTMENT_TABLE_HINTS = [
  "apartments",
  "apartment",
  "listings",
  "properties",
  "tenants",
  "leases",
  "units",
  "landlords",
];

const QUEUEFLOW_TABLES = [
  "businesses",
  "branches",
  "queues",
  "queue_tickets",
  "users",
  "qr_codes",
  "queue_sessions",
];

async function main() {
  console.log("QueueFlow — database connection check\n");
  console.log("Env files found:");
  for (const f of [".env", ".env.local", ".env.development", ".env.production"]) {
    console.log(`  ${existsSync(resolve(process.cwd(), f)) ? "✓" : "✗"} ${f}`);
  }

  const databaseUrl = process.env.DATABASE_URL;
  const directUrl = process.env.DIRECT_URL;

  if (!databaseUrl) {
    console.error("\nERROR: DATABASE_URL is not set. Create .env.local from .env.example");
    process.exit(1);
  }

  const parsed = parseDatabaseUrl(databaseUrl, "DATABASE_URL")!;
  printConnectionReport(parsed);

  if (directUrl) {
    const direct = parseDatabaseUrl(directUrl, "DIRECT_URL")!;
    console.log("\n--- DIRECT_URL (migrations) ---");
    console.log(`  Host     : ${direct.host}`);
    console.log(`  Database : ${direct.database}`);
    console.log(`  Neon     : ${direct.isNeon ? "YES" : "NO"}`);
    console.log(`  Redacted : ${direct.redactedUrl}`);
  } else {
    console.log("\n  DIRECT_URL: not set");
  }

  const prisma = new PrismaClient();

  try {
    console.log("\n=== Live connection test ===\n");

    const [dbInfo] = await prisma.$queryRaw<
      Array<{
        current_database: string;
        current_user: string;
        inet_server_addr: string | null;
        version: string;
      }>
    >`
      SELECT
        current_database(),
        current_user,
        inet_server_addr()::text AS inet_server_addr,
        version() AS version
    `;

    if (dbInfo) {
      console.log(`  current_database() : ${dbInfo.current_database}`);
      console.log(`  current_user       : ${dbInfo.current_user}`);
      console.log(
        `  inet_server_addr() : ${dbInfo.inet_server_addr ?? "(unavailable — common on Neon/serverless)"}`,
      );
      console.log(`  PostgreSQL version : ${dbInfo.version.split("\n")[0]}`);
    }

    // Table inventory
    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
    `;
    const tableNames = tables.map((t) => t.tablename);

    console.log("\n=== QueueFlow table counts ===\n");

    const counts: Record<string, number | string> = {};

    async function safeCount(table: string): Promise<number | string> {
      if (!tableNames.includes(table)) return "(table missing)";
      const result = await prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT COUNT(*)::bigint AS count FROM "${table}"`,
      );
      return Number(result[0]?.count ?? 0);
    }

    for (const table of QUEUEFLOW_TABLES) {
      counts[table] = await safeCount(table);
      console.log(`  ${table.padEnd(18)} ${counts[table]}`);
    }

    // Seed markers
    console.log("\n=== Seed record checks ===\n");

    let seedUserCount = 0;
    let seedBusinessCount = 0;
    try {
      seedUserCount = await prisma.user.count({
        where: { email: "owner@queueflow.demo" },
      });
      seedBusinessCount = await prisma.business.count({
        where: { slug: "sunrise-clinic" },
      });
    } catch {
      // tables may not exist
    }

    console.log(`  owner@queueflow.demo user : ${seedUserCount > 0 ? "FOUND" : "NOT FOUND"}`);
    console.log(`  sunrise-clinic business   : ${seedBusinessCount > 0 ? "FOUND" : "NOT FOUND"}`);

    // Apartment project detection
    console.log("\n=== Project identity heuristics ===\n");

    const apartmentHints = tableNames.filter((t) =>
      APARTMENT_TABLE_HINTS.some((hint) => t.toLowerCase().includes(hint)),
    );
    const queueflowPresent = QUEUEFLOW_TABLES.filter((t) => tableNames.includes(t));
    const queueflowMissing = QUEUEFLOW_TABLES.filter((t) => !tableNames.includes(t));

    console.log(`  QueueFlow tables present (${queueflowPresent.length}/${QUEUEFLOW_TABLES.length}):`);
    if (queueflowPresent.length > 0) {
      console.log(`    ${queueflowPresent.join(", ")}`);
    } else {
      console.log("    (none)");
    }

    if (queueflowMissing.length > 0) {
      console.log(`  QueueFlow tables missing: ${queueflowMissing.join(", ")}`);
    }

    if (apartmentHints.length > 0) {
      console.log(`  ⚠ Apartment-like tables detected: ${apartmentHints.join(", ")}`);
      console.log("    This may NOT be the QueueFlow database.");
    } else {
      console.log("  Apartment-like tables: none detected");
    }

    const looksLikeQueueFlow =
      queueflowPresent.length >= 4 && apartmentHints.length === 0;

    console.log("\n=== Summary ===\n");
    console.log(`  Connected to database : ${dbInfo?.current_database ?? parsed.database}`);
    console.log(`  Expected for QueueFlow: Neon PostgreSQL with QueueFlow schema`);
    console.log(`  Connection target     : ${parsed.isNeon ? "Neon (URL)" : parsed.isLocalhost ? "Local PostgreSQL" : parsed.host}`);
    console.log(`  QueueFlow schema OK   : ${looksLikeQueueFlow ? "YES" : "NO / INCOMPLETE"}`);
    console.log(`  Demo seed present     : ${seedUserCount > 0 && seedBusinessCount > 0 ? "YES" : "NO"}`);
    console.log(`  Likely wrong project  : ${apartmentHints.length > 0 ? "YES — apartment tables found" : parsed.isLocalhost && !looksLikeQueueFlow ? "POSSIBLE — localhost placeholder" : "NO"}`);

    if (!parsed.isNeon) {
      console.log("\n  NOTE: .env.example expects Neon URLs (*.neon.tech).");
      console.log("        Current DATABASE_URL does not point to Neon.");
    }

    console.log("\nDone.\n");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("\nCONNECTION FAILED:", message);
    console.error("\nThe app cannot reach the configured database.");
    if (parsed.isLocalhost) {
      console.error("DATABASE_URL points to localhost — start local Postgres or switch to Neon.");
    }
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
