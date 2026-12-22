import { getAuthContext } from "@/server/auth/authContext";
import { withApi } from "@/server/infra/withApi";
import { getQrPng } from "@/server/services/qrService";

export const dynamic = "force-dynamic";

export const GET = withApi("GET /api/dashboard/qr.png", async (req, { requestContext }) => {
  const ctx = await getAuthContext();
  const url = new URL(req.url);
  const sizeParam = Number(url.searchParams.get("size") ?? "2048");
  const download = url.searchParams.get("download") === "1";

  const { buffer, filename } = await getQrPng(ctx, {
    size: Number.isFinite(sizeParam) ? sizeParam : undefined,
    download,
    requestId: requestContext.requestId,
  });

  const headers: Record<string, string> = {
    "Content-Type": "image/png",
    "Cache-Control": "private, max-age=86400",
  };
  if (download) {
    headers["Content-Disposition"] = `attachment; filename="${filename}"`;
  }

  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers,
  });
});
