import { NextResponse } from "next/server";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { markOrderViewed } from "@/server/services/ordersService";

export const dynamic = "force-dynamic";

export const POST = withApi<{ orderId: string }>(
  "POST /api/dashboard/orders/[orderId]/viewed",
  async (_req, { params }) => {
    const ctx = await getAuthContext();
    const { orderId } = await params;
    const firstView = await markOrderViewed(ctx, orderId);

    return NextResponse.json(
      { firstView },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  },
);
