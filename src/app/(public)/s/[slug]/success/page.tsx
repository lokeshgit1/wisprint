import { ReceiptCard } from "@/components/customer/ReceiptCard";
import "../../customer.css";

export default async function PublicSubmissionSuccessPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <div className="qx-cust-page">
      <div className="border-b border-[rgba(17,19,24,0.08)] bg-white/75 backdrop-blur-md">
        <div className="mx-auto flex h-11 max-w-[600px] items-center justify-between px-4 text-xs">
          <span className="font-semibold text-[#111318]">QR Xerox</span>
          <span className="font-mono text-[11px] text-[#4b5262]">Counter Receipt</span>
        </div>
      </div>

      <main className="mx-auto max-w-[600px] px-4 py-8 sm:py-10">
        <ReceiptCard slug={slug} />
      </main>
    </div>
  );
}
