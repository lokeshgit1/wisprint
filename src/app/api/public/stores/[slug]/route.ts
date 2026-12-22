import { NextResponse } from "next/server";
import { withApi } from "@/server/infra/withApi";
import { getPublicStore } from "@/server/services/publicStoreService";
import { checkRateLimit, getRateLimitConfig } from "@/server/services/rateLimitService";

export const dynamic = "force-dynamic";

export const GET = withApi<{ slug: string }>(
  "GET /api/public/stores/[slug]",
  async (_req, { params, requestContext }) => {
    const { lookupPerIp } = getRateLimitConfig();
    await checkRateLimit({
      key: `lookup:ip:${requestContext.ipHash}`,
      windowSeconds: 60,
      maxRequests: lookupPerIp,
      scope: "lookup.ip",
      ipHash: requestContext.ipHash,
      requestId: requestContext.requestId,
    });

    const { slug } = await params;
    const payload = await getPublicStore(slug);

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30",
      },
    });
  },
);
