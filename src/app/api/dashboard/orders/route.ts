import { NextResponse } from "next/server";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { listOrders } from "@/server/services/ordersService";

export const dynamic = "force-dynamic";

export const GET = withApi("GET /api/dashboard/orders", async (req) => {
  const ctx = await getAuthContext();
  const url = new URL(req.url);
  const rawQuery: Record<string, string | undefined> = {};
  for (const [k, v] of url.searchParams.entries()) {
    rawQuery[k] = v;
  }

  const result = await listOrders(ctx, rawQuery);
  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
});
