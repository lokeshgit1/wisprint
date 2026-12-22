import { NextResponse } from "next/server";
import { AppError } from "@/lib/domain/errors";
import { withApi } from "@/server/infra/withApi";
import { finalizeSubmission } from "@/server/services/submissionsService";

export const dynamic = "force-dynamic";

export const POST = withApi<{ submissionId: string }>(
  "POST /api/public/submissions/[submissionId]/finalize",
  async (req, { params, requestContext }) => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      throw new AppError("VALIDATION_FAILED");
    }

    const { submissionId } = await params;
    const result = await finalizeSubmission(submissionId, body, requestContext);

    return NextResponse.json(
      { receipt: result.receipt },
      {
        status: result.httpStatus,
        headers: { "Cache-Control": "no-store" },
      },
    );
  },
);
