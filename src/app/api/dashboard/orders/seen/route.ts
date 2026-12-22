import { NextResponse } from "next/server";
import { AppError } from "@/lib/domain/errors";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { markOrdersSeen } from "@/server/services/ordersService";

export const dynamic = "force-dynamic";

export const POST = withApi("POST /api/dashboard/orders/seen", async (req) => {
  const ctx = await getAuthContext();
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError("VALIDATION_FAILED");
  }

  const updated = await markOrdersSeen(ctx, body);
  return NextResponse.json({ updated }, { status: 200, headers: { "Cache-Control": "no-store" } });
});
