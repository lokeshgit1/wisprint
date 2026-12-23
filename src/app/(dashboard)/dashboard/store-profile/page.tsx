import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard/DashboardMotionPrimitives";
import { StoreProfileForm } from "@/components/dashboard/StoreProfileForm";
import { messages } from "@/lib/copy/messages.en";
import { hasPermission } from "@/lib/domain/permissions";
import { requireDashboardAuth } from "@/server/auth/dashboardAuth";
import { getStoreProfile } from "@/server/services/storesService";

export default async function StoreProfilePage() {
  const ctx = await requireDashboardAuth();

  if (!hasPermission(ctx.role, "store.update")) {
    return (
      <div className="qx-dash-card max-w-lg rounded-2xl p-6">
        <h1 className="qx-dash-display text-xl font-bold text-[#111318]">Access restricted</h1>
        <p className="mt-2 text-sm text-[#4b5262]">{messages.access.ownerOnly}</p>
        <Link
          href="/dashboard"
          className="mt-4 inline-block text-sm font-semibold text-[#2563EB] hover:underline"
        >
          Back to overview
        </Link>
      </div>
    );
  }

  const profile = await getStoreProfile(ctx);

  return (
    <div className="space-y-6">
      <DashboardHeader
        kicker="Store Identity"
        title={messages.profile.title}
        subtitle="Details shown to customers after they scan your shop QR code."
        rightSlot={
          <Link
            href={`/s/${profile.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.12)] bg-white px-4 py-2 text-xs font-semibold text-[#111318] shadow-xs transition-colors hover:bg-[#f2f0e9]"
          >
            <span>View public page</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <StoreProfileForm profile={profile} />
    </div>
  );
}
