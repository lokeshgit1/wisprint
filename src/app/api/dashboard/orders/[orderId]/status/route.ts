import { NextResponse } from "next/server";
import { AppError } from "@/lib/domain/errors";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { transitionOrderStatus } from "@/server/services/ordersService";

export const dynamic = "force-dynamic";

export const PATCH = withApi<{ orderId: string }>(
  "PATCH /api/dashboard/orders/[orderId]/status",
  async (req, { params, requestContext }) => {
    const ctx = await getAuthContext();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new AppError("VALIDATION_FAILED");
    }

    const { orderId } = await params;
    const order = await transitionOrderStatus(ctx, orderId, body, requestContext.requestId);

    return NextResponse.json({ order }, { status: 200, headers: { "Cache-Control": "no-store" } });
  },
);
