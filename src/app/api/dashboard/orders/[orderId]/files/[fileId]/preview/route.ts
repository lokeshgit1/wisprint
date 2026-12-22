import { NextResponse } from "next/server";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { getPreviewUrl } from "@/server/services/filesService";

export const dynamic = "force-dynamic";

export const GET = withApi<{ orderId: string; fileId: string }>(
  "GET /api/dashboard/orders/[orderId]/files/[fileId]/preview",
  async (_req, { params, requestContext }) => {
    const ctx = await getAuthContext();
    const { orderId, fileId } = await params;
    const preview = await getPreviewUrl(ctx, orderId, fileId, requestContext.requestId);

    return NextResponse.json(preview, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  },
);
