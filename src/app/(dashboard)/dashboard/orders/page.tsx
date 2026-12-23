import { DashboardHeader } from "@/components/dashboard/DashboardMotionPrimitives";
import { OrdersWorkspace } from "@/components/orders/OrdersWorkspace";
import { OrderStatusFilterSchema } from "@/lib/validation/dashboard";
import { requireDashboardAuth } from "@/server/auth/dashboardAuth";
import { getDashboardStats, listOrders } from "@/server/services/ordersService";

export default async function DashboardOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const ctx = await requireDashboardAuth();
  const params = await searchParams;
  const parsedStatus = OrderStatusFilterSchema.safeParse(params.status);
  const initialStatus = parsedStatus.success ? parsedStatus.data : "active";
  const initialQuery = params.q?.trim() ?? "";

  const [ordersPage, stats] = await Promise.all([
    listOrders(ctx, {
      status: initialStatus,
      ...(initialQuery ? { q: initialQuery } : {}),
    }),
    getDashboardStats(ctx),
  ]);

  return (
    <div className="space-y-6">
      <DashboardHeader
        kicker="Live Queue"
        title="Orders"
        subtitle="New uploads arrive automatically without refreshing."
      />
      <OrdersWorkspace
        initialOrders={ordersPage.orders}
        initialNextCursor={ordersPage.nextCursor}
        initialStats={stats}
        initialStatus={initialStatus}
        initialQuery={initialQuery}
      />
    </div>
  );
}
