import { NextResponse } from "next/server";
import { withApi } from "@/server/infra/withApi";
import { assertCronAuthorized, runRetention } from "@/server/services/retentionJobs";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export const GET = withApi("GET /api/cron/retention", async (req) => {
  assertCronAuthorized(req.headers.get("authorization"));

  const result = await runRetention();
  const status = result.status === "failed" ? 500 : 200;

  return NextResponse.json(result, { status });
});
