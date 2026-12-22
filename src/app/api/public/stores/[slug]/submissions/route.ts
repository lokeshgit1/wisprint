import { NextResponse } from "next/server";
import { withApi } from "@/server/infra/withApi";
import { createSubmissionIntent } from "@/server/services/submissionsService";
import { AppError } from "@/lib/domain/errors";

export const dynamic = "force-dynamic";

export const POST = withApi<{ slug: string }>(
  "POST /api/public/stores/[slug]/submissions",
  async (req, { params, requestContext }) => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new AppError("VALIDATION_FAILED");
    }

    const { slug } = await params;
    const result = await createSubmissionIntent(slug, body, requestContext);

    return NextResponse.json(result.body, {
      status: result.httpStatus,
      headers: { "Cache-Control": "no-store" },
    });
  },
);
