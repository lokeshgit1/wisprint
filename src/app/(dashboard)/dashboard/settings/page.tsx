import { SignOutButton } from "@clerk/nextjs";
import { Clock, LogOut, Shield, Trash2 } from "lucide-react";
import { AvailabilityControl } from "@/components/dashboard/AvailabilityControl";
import { DashboardHeader } from "@/components/dashboard/DashboardMotionPrimitives";
import { SoundToggle } from "@/components/dashboard/SoundToggle";
import { messages } from "@/lib/copy/messages.en";
import { hasPermission } from "@/lib/domain/permissions";
import { requireDashboardAuth } from "@/server/auth/dashboardAuth";
import { getStoreProfile } from "@/server/services/storesService";

export default async function SettingsPage() {
  const ctx = await requireDashboardAuth();
  const profile = await getStoreProfile(ctx);
  const canEditStore = hasPermission(ctx.role, "store.update");

  return (
    <div className="space-y-6">
      <DashboardHeader
        kicker="Store Preferences"
        title={messages.settings.title}
        subtitle={`${profile.name} · Counter configuration`}
      />

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-5">
          <AvailabilityControl initialStatus={profile.status} canEdit={canEditStore} />
          <SoundToggle variant="card" />
        </div>

        <div className="space-y-5">
          <section className="qx-dash-card rounded-2xl p-6">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[rgba(17,19,24,0.1)] bg-[#f2f0e9] text-[#111318]">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="flex-1">
                <h2 className="qx-dash-display text-base font-semibold text-[#111318]">
                  File retention
                </h2>
                <p className="mt-1 text-sm text-[#4b5262]">{messages.settings.retention}</p>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-2.5 text-center">
                    <p className="qx-dash-mono text-sm font-bold text-[#111318]">24h</p>
                    <p className="mt-0.5 text-[11px] text-[#666d7d]">Cancelled</p>
                  </div>
                  <div className="rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-2.5 text-center">
                    <p className="qx-dash-mono text-sm font-bold text-[#111318]">72h</p>
                    <p className="mt-0.5 text-[11px] text-[#666d7d]">Completed</p>
                  </div>
                  <div className="rounded-xl border border-[rgba(17,19,24,0.08)] bg-[#faf9f6] p-2.5 text-center">
                    <p className="qx-dash-mono flex items-center justify-center gap-1 text-sm font-bold text-[#111318]">
                      <Clock className="h-3 w-3 text-[#2563EB]" aria-hidden="true" />
                      <span>7d</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#666d7d]">Max cap</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="qx-dash-card flex items-center justify-between gap-4 rounded-2xl p-6">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[rgba(17,19,24,0.1)] bg-[#f2f0e9] text-[#111318]">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="qx-dash-display text-base font-semibold text-[#111318]">Account</h2>
                <p className="mt-1 text-sm text-[#4b5262]">
                  Role:{" "}
                  <span className="qx-dash-mono rounded-md bg-[#f2f0e9] px-2 py-0.5 text-xs font-semibold text-[#111318] capitalize">
                    {ctx.role}
                  </span>
                </p>
              </div>
            </div>
            <SignOutButton>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,24,0.14)] bg-white px-4 py-2 text-xs font-semibold text-[#111318] shadow-xs transition-colors hover:bg-[#f2f0e9]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </SignOutButton>
          </section>
        </div>
      </div>
    </div>
  );
}
