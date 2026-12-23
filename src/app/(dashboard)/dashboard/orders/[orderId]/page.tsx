import { notFound } from "next/navigation";
import { OrderDetailView } from "@/components/orders/OrderDetailView";
import { AppError } from "@/lib/domain/errors";
import { requireDashboardAuth } from "@/server/auth/dashboardAuth";
import { getOrderDetail } from "@/server/services/ordersService";
import { getStoreProfile } from "@/server/services/storesService";

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ fileError?: string }>;
}) {
  const ctx = await requireDashboardAuth();
  const [{ orderId }, sp, profile] = await Promise.all([
    params,
    searchParams,
    getStoreProfile(ctx),
  ]);

  let detail;
  try {
    detail = await getOrderDetail(ctx, orderId, "/dashboard/orders/[orderId]");
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  return (
    <OrderDetailView
      initialDetail={detail}
      timezone={profile.timezone}
      initialFileError={sp.fileError}
    />
  );
}
