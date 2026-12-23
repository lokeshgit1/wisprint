import { NextResponse } from "next/server";
import { AppError } from "@/lib/domain/errors";
import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { finalizeLogoUpload } from "@/server/services/storesService";

export const dynamic = "force-dynamic";

export const POST = withApi("POST /api/dashboard/store-profile/logo/finalize", async (req) => {
  const ctx = await getAuthContext();
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError("VALIDATION_FAILED");
  }

  const logoUrl = await finalizeLogoUpload(ctx, body);

  return NextResponse.json(
    { logoUrl },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
});
