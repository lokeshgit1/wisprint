import { DashboardHeader } from "@/components/dashboard/DashboardMotionPrimitives";
import { QrPreview } from "@/components/qr/QrPreview";
import { messages } from "@/lib/copy/messages.en";
import { requireDashboardAuth } from "@/server/auth/dashboardAuth";
import { getFeatureFlags } from "@/server/services/featureFlagsService";
import { getQrSvg, getStoreQrUrl, isTestQrEnvironment } from "@/server/services/qrService";
import { getStoreProfile } from "@/server/services/storesService";

export default async function DashboardQrPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const ctx = await requireDashboardAuth();
  const [profile, svg, flags, params] = await Promise.all([
    getStoreProfile(ctx),
    getQrSvg(ctx),
    Promise.resolve(getFeatureFlags()),
    searchParams,
  ]);

  return (
    <div className="space-y-6">
      <DashboardHeader
        kicker="QR Studio"
        title={messages.qr.title}
        subtitle={messages.qr.instruction}
      />

      <QrPreview
        storeName={profile.name}
        qrUrl={getStoreQrUrl(profile.slug)}
        svg={svg}
        isTestEnv={isTestQrEnvironment()}
        showPoster={flags.poster}
        isWelcome={params.welcome === "1"}
      />
    </div>
  );
}
