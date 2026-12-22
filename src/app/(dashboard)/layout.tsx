import { ClerkProvider } from "@clerk/nextjs";
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { redirect } from "next/navigation";
import { Toaster } from "sonner";
import { AppShell } from "@/components/dashboard/AppShell";
import { DashboardRealtimeProvider } from "@/components/dashboard/DashboardRealtimeProvider";
import { CLERK_PROVIDER_ROUTES } from "@/lib/auth/clerkRoutes";
import { AppError } from "@/lib/domain/errors";
import { getAuthContext } from "@/server/auth/authContext";
import { getFeatureFlags } from "@/server/services/featureFlagsService";
import { getDashboardStats } from "@/server/services/ordersService";
import { getStoreProfile } from "@/server/services/storesService";
import "./dashboard.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-dash-display",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-dash-body",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dash-mono",
  display: "swap",
});

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  let ctx;
  try {
    ctx = await getAuthContext();
  } catch (err) {
    if (err instanceof AppError) {
      if (err.code === "UNAUTHENTICATED") {
        redirect("/sign-in");
      }
      if (err.code === "NO_ACTIVE_MEMBERSHIP") {
        redirect("/onboarding");
      }
    }
    throw err;
  }

  const [profile, stats] = await Promise.all([getStoreProfile(ctx), getDashboardStats(ctx)]);
  const flags = getFeatureFlags();

  return (
    <ClerkProvider {...CLERK_PROVIDER_ROUTES}>
      <div
        className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
      >
        <DashboardRealtimeProvider
          storeId={ctx.storeId}
          storeName={profile.name}
          realtimeEnabled={flags.realtime}
          initialNewUnviewed={stats.newUnviewed}
        >
          <AppShell storeName={profile.name} storeStatus={profile.status} role={ctx.role}>
            {children}
          </AppShell>
        </DashboardRealtimeProvider>
        <Toaster position="bottom-right" richColors />
      </div>
    </ClerkProvider>
  );
}
