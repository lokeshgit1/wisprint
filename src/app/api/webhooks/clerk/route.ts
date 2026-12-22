import { NextResponse } from "next/server";
import { withApi } from "@/server/infra/withApi";
import { handleClerkWebhookRequest } from "@/server/services/webhooksService";

export const dynamic = "force-dynamic";

export const POST = withApi("POST /api/webhooks/clerk", async (req, { requestContext }) => {
  await handleClerkWebhookRequest(req, requestContext.requestId);
  return NextResponse.json({ received: true }, { status: 200 });
});
