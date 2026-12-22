import { NextResponse } from "next/server";
import { withApi } from "@/server/infra/withApi";
import { checkDatabaseHealth } from "@/server/services/healthService";

export const dynamic = "force-dynamic";

export const GET = withApi("GET /api/health", async () => {
  const dbOk = await checkDatabaseHealth();
  const payload = {
    status: dbOk ? "ok" : "error",
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    time: new Date().toISOString(),
    checks: {
      db: dbOk ? "ok" : "error",
    },
  };

  return NextResponse.json(payload, {
    status: dbOk ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
});
