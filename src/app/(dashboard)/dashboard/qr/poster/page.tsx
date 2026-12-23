import { notFound } from "next/navigation";
import { PosterSheet } from "@/components/qr/PosterSheet";
import { requireDashboardAuth } from "@/server/auth/dashboardAuth";
import { recordAuditEvent } from "@/server/services/auditService";
import { getFeatureFlags } from "@/server/services/featureFlagsService";
import { getQrSvg, getStoreQrUrl } from "@/server/services/qrService";
import { getStoreProfile } from "@/server/services/storesService";

export default async function DashboardQrPosterPage({
  searchParams,
}: {
  searchParams: Promise<{ size?: string }>;
}) {
  const flags = getFeatureFlags();
  if (!flags.poster) {
    notFound();
  }

  const ctx = await requireDashboardAuth();
  const params = await searchParams;
  const size = params.size === "a5" ? "a5" : "a4";

  const [profile, svg] = await Promise.all([getStoreProfile(ctx), getQrSvg(ctx)]);

  await recordAuditEvent({
    actorType: "staff",
    actorClerkUserId: ctx.userId,
    action: "qr.poster_viewed",
    storeId: ctx.storeId,
    metadata: { size },
  });

  return (
    <PosterSheet
      storeName={profile.name}
      logoUrl={profile.logoUrl}
      qrUrl={getStoreQrUrl(profile.slug)}
      svg={svg}
      size={size}
    />
  );
}
