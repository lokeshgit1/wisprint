import { NextResponse } from "next/server";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { getDashboardStats } from "@/server/services/ordersService";

export const dynamic = "force-dynamic";

export const GET = withApi("GET /api/dashboard/stats", async () => {
  const ctx = await getAuthContext();
  const stats = await getDashboardStats(ctx);

  return NextResponse.json(stats, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
});
