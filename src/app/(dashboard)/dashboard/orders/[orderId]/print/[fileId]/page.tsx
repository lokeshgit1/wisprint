import { notFound } from "next/navigation";
import { PrintImageSheet } from "@/components/orders/PrintImageSheet";
import { AppError } from "@/lib/domain/errors";
import { requireDashboardAuth } from "@/server/auth/dashboardAuth";
import { getPreviewUrl } from "@/server/services/filesService";

export default async function PrintOrderImagePage({
  params,
}: {
  params: Promise<{ orderId: string; fileId: string }>;
}) {
  const ctx = await requireDashboardAuth();
  const { orderId, fileId } = await params;

  let preview;
  try {
    preview = await getPreviewUrl(ctx, orderId, fileId);
  } catch (err) {
    if (err instanceof AppError && (err.code === "NOT_FOUND" || err.code === "FILE_EXPIRED")) {
      notFound();
    }
    throw err;
  }

  return <PrintImageSheet url={preview.url} name={preview.name} />;
}
