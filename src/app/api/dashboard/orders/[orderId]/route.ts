import { NextResponse } from "next/server";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { getOrderDetail } from "@/server/services/ordersService";

export const dynamic = "force-dynamic";

export const GET = withApi<{ orderId: string }>(
  "GET /api/dashboard/orders/[orderId]",
  async (_req, { params, requestContext }) => {
    const ctx = await getAuthContext();
    const { orderId } = await params;
    const detail = await getOrderDetail(
      ctx,
      orderId,
      "GET /api/dashboard/orders/[orderId]",
      requestContext.requestId,
    );

    return NextResponse.json(detail, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  },
);
