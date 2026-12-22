"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { messages } from "@/lib/copy/messages.en";
import { QrSvgMarkup } from "@/components/qr/QrSvgMarkup";

export function PosterSheet({
  storeName,
  logoUrl,
  qrUrl,
  svg,
  size,
}: {
  storeName: string;
  logoUrl: string | null;
  qrUrl: string;
  svg: string;
  size: "a4" | "a5";
}) {
  const isA5 = size === "a5";

  return (
    <div className="min-h-screen bg-neutral-100 py-6 print:bg-white print:py-0">
      <style jsx global>{`
        @page {
          size: ${isA5 ? "A5 portrait" : "A4 portrait"};
          margin: 12mm;
        }
      `}</style>

      <div className="no-print mx-auto mb-6 flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 shadow-sm">
        <Link
          href="/dashboard/qr"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to QR page</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/qr/poster?size=a4"
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              !isA5 ? "bg-primary text-primary-foreground" : "border-border border"
            }`}
          >
            A4
          </Link>
          <Link
            href="/dashboard/qr/poster?size=a5"
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              isA5 ? "bg-primary text-primary-foreground" : "border-border border"
            }`}
          >
            A5
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="bg-primary text-primary-foreground inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      <article
        className={`mx-auto flex flex-col items-center justify-between bg-white text-center text-black shadow-md print:shadow-none ${
          isA5 ? "min-h-[186mm] w-[124mm] px-4 py-5" : "min-h-[270mm] w-[186mm] px-8 py-10"
        }`}
      >
        <div className="w-full space-y-2">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt=""
              width={64}
              height={64}
              className="mx-auto mb-2 h-14 w-14 object-contain"
            />
          ) : null}
          <h1
            className={`font-bold tracking-tight text-balance ${
              isA5 ? "text-3xl leading-tight" : "text-5xl leading-tight"
            }`}
          >
            {storeName}
          </h1>
          <p className={isA5 ? "text-base font-medium" : "text-xl font-medium"}>
            {messages.poster.headline}
          </p>
        </div>

        <div className="my-4 flex items-center justify-center">
          <QrSvgMarkup
            svg={svg}
            className={
              isA5
                ? "h-[64mm] w-[64mm] [&>svg]:h-full [&>svg]:w-full"
                : "h-[95mm] w-[95mm] [&>svg]:h-full [&>svg]:w-full"
            }
          />
        </div>

        <div className="w-full space-y-5">
          <div className={`grid grid-cols-3 gap-3 text-center ${isA5 ? "text-xs" : "text-base"}`}>
            <div>
              <p className="font-bold">1. Scan</p>
              <p>with your phone camera</p>
            </div>
            <div>
              <p className="font-bold">2. Upload</p>
              <p>PDF, JPG or PNG files</p>
            </div>
            <div>
              <p className="font-bold">3. Show</p>
              <p>your order number</p>
            </div>
          </div>

          <p className={`font-mono break-all ${isA5 ? "text-[11px]" : "text-sm"}`}>
            Or open: {qrUrl}
          </p>

          <div className="space-y-1 border-t border-black/20 pt-3">
            <p className={isA5 ? "text-[11px]" : "text-xs"}>{messages.poster.retention}</p>
            <p className="text-[10px] text-neutral-700">{messages.poster.poweredBy}</p>
          </div>
        </div>
      </article>
    </div>
  );
}
