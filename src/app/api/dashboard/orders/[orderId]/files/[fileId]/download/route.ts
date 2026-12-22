import { NextResponse } from "next/server";
import { AppError } from "@/lib/domain/errors";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { getDownloadUrl } from "@/server/services/filesService";

export const dynamic = "force-dynamic";

export const GET = withApi<{ orderId: string; fileId: string }>(
  "GET /api/dashboard/orders/[orderId]/files/[fileId]/download",
  async (req, { params, requestContext }) => {
    const ctx = await getAuthContext();
    const { orderId, fileId } = await params;
    const acceptsHtml = (req.headers.get("accept") ?? "").includes("text/html");

    try {
      const signedUrl = await getDownloadUrl(ctx, orderId, fileId, requestContext.requestId);
      return NextResponse.redirect(signedUrl, {
        status: 302,
        headers: {
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        },
      });
    } catch (err) {
      if (acceptsHtml && err instanceof AppError) {
        const redirectUrl = new URL(
          `/dashboard/orders/${encodeURIComponent(orderId)}?fileError=${encodeURIComponent(err.code)}`,
          req.url,
        );
        return NextResponse.redirect(redirectUrl, {
          status: 302,
          headers: { "Cache-Control": "no-store" },
        });
      }
      throw err;
    }
  },
);
