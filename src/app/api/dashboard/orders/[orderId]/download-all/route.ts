import { NextResponse } from "next/server";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { getDownloadAllManifest } from "@/server/services/filesService";

export const dynamic = "force-dynamic";

export const GET = withApi<{ orderId: string }>(
  "GET /api/dashboard/orders/[orderId]/download-all",
  async (_req, { params, requestContext }) => {
    const ctx = await getAuthContext();
    const { orderId } = await params;
    const manifest = await getDownloadAllManifest(ctx, orderId, requestContext.requestId);

    return NextResponse.json(manifest, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  },
);
