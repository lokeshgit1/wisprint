import "../customer.css";

export default function PublicStoreLoading() {
  return (
    <div className="qx-cust-page">
      <div className="border-b border-[rgba(17,19,24,0.08)] bg-white/75">
        <div className="mx-auto flex h-11 max-w-[600px] items-center px-4 text-xs">
          <span className="font-semibold text-[#111318]">QR Xerox</span>
        </div>
      </div>
      <main className="mx-auto max-w-[600px] space-y-5 px-4 py-6 sm:py-8" aria-busy="true">
        <div className="h-36 animate-pulse rounded-2xl bg-[#0a0d12]/90" />
        <div className="qx-cust-card space-y-5 rounded-2xl p-6">
          <div className="h-6 w-48 animate-pulse rounded-lg bg-[#eceae2]" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-[#f3f1ea]" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-[#f3f1ea]" />
          <div className="h-32 w-full animate-pulse rounded-2xl bg-[#f3f1ea]" />
        </div>
      </main>
    </div>
  );
}
