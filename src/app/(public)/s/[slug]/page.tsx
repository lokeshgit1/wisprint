import { ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { StatePanel } from "@/components/customer/StatePanel";
import { StoreHeader } from "@/components/customer/StoreHeader";
import { UploadForm } from "@/components/customer/UploadForm";
import { AppError } from "@/lib/domain/errors";
import { getFeatureFlags } from "@/server/services/featureFlagsService";
import { getPublicStore } from "@/server/services/publicStoreService";
import "../customer.css";

export const dynamic = "force-dynamic";

export default async function PublicStoreUploadPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let payload;
  try {
    payload = await getPublicStore(slug);
  } catch (err) {
    if (err instanceof AppError && err.code === "STORE_NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  const { store } = payload;
  const flags = getFeatureFlags();

  return (
    <div className="qx-cust-page">
      <div className="border-b border-[rgba(17,19,24,0.08)] bg-white/75 backdrop-blur-md">
        <div className="mx-auto flex h-11 max-w-[600px] items-center justify-between px-4 text-xs">
          <span className="inline-flex items-center gap-2 font-semibold tracking-tight text-[#111318]">
            <span
              className="grid h-4 w-4 grid-cols-2 grid-rows-2 gap-0.5 rounded-[3px] bg-[#0a0d12] p-0.5"
              aria-hidden="true"
            >
              <span className="rounded-[1px] border border-white/80" />
              <span className="rounded-[1px] border border-white/80" />
              <span className="rounded-[1px] border border-white/80" />
              <span className="rounded-[1px] bg-[#2563EB]" />
            </span>
            <span>QR Xerox</span>
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#4b5262]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>Direct Counter Drop</span>
          </span>
        </div>
      </div>

      <main className="mx-auto max-w-[600px] space-y-5 px-4 py-6 sm:py-8">
        {store.availability === "unavailable" ? (
          <StatePanel variant="unavailable" />
        ) : store.availability === "paused" ? (
          <StatePanel variant="paused" storeName={store.name} address={store.address} />
        ) : (
          <>
            <StoreHeader store={store} />
            <UploadForm
              storeSlug={store.slug}
              storeName={store.name ?? "this shop"}
              showPrintPreferences={flags.printPreferences}
            />
          </>
        )}
      </main>
    </div>
  );
}
