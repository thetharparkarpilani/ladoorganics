import "server-only";
import { createHash } from "node:crypto";
import { Pool } from "pg";

const isProduction = process.env.NODE_ENV === "production";
let poolInstance: Pool | null = null;
let poolKey = "";

function normalizeConnectionString(databaseUrl: string): string {
  // node-postgres lets SSL query parameters in the URL override the ssl
  // object. Remove them so the explicitly trusted CA below is always used.
  const url = new URL(databaseUrl);
  ["sslmode", "sslcert", "sslkey", "sslrootcert"].forEach((key) => {
    url.searchParams.delete(key);
  });
  return url.toString();
}

function getPool(): Pool {
  const databaseUrl = process.env.DATABASE_URL;
  const supabaseCaCert = process.env.SUPABASE_CA_CERT?.replace(/\\n/g, "\n").trim();

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not configured for this deployment.");
  }
  // Validate at query time, not module import time: Next.js imports API
  // route modules during build-time page-data collection.
  if (isProduction && !supabaseCaCert) {
    throw new Error("SUPABASE_CA_CERT is not configured for this production deployment.");
  }

  const nextKey = createHash("sha256")
    .update(`${databaseUrl}|${supabaseCaCert || ""}`)
    .digest("hex");
  if (!poolInstance || poolKey !== nextKey) {
    const previousPool = poolInstance;
    const newPool = new Pool({
      connectionString: normalizeConnectionString(databaseUrl),
      max: 3,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      statement_timeout: 15000,
      query_timeout: 20000,
      application_name: "lado-organics-web",
      ssl: isProduction
        ? { ca: supabaseCaCert, rejectUnauthorized: true }
        : undefined,
    });
    newPool.on("error", (error) => {
      // Do not let an idle pooled-client error crash a serverless invocation.
      console.error("Unexpected PostgreSQL pool error:", error);
    });
    poolInstance = newPool;
    poolKey = nextKey;
    if (previousPool) {
      void previousPool.end().catch((error) => {
        console.error("Failed to close previous PostgreSQL pool:", error);
      });
    }
  }

  return poolInstance;
}

export const db = {
  query: async (text: string, params?: readonly (string | number | boolean | Date | null | readonly string[])[]) => {
    return getPool().query(text, params as unknown as (string | number | boolean | Date | null)[]);
  },
  getClient: async () => {
    return getPool().connect();
  },
};
