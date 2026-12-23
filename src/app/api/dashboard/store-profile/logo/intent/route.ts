import { NextResponse } from "next/server";
import { AppError } from "@/lib/domain/errors";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { createLogoUploadIntent } from "@/server/services/storesService";

export const dynamic = "force-dynamic";

export const POST = withApi("POST /api/dashboard/store-profile/logo/intent", async (req) => {
  const ctx = await getAuthContext();
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError("VALIDATION_FAILED");
  }

  const intent = await createLogoUploadIntent(ctx, body);

  return NextResponse.json(intent, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
});
