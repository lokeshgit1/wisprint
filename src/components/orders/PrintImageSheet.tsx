"use client";

import { useRef } from "react";

export function PrintImageSheet({ url, name }: { url: string; name: string }) {
  const printedRef = useRef(false);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-white p-0">
      <style jsx global>{`
        @page {
          margin: 10mm;
        }
      `}</style>
      <div className="no-print fixed top-4 right-4 z-10 flex gap-2 rounded-lg border bg-white p-2 shadow-sm">
        <button
          type="button"
          onClick={() => window.print()}
          className="bg-primary text-primary-foreground rounded-md px-3 py-1.5 text-xs font-semibold"
        >
          Print
        </button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={name}
        onLoad={() => {
          if (!printedRef.current) {
            printedRef.current = true;
            window.print();
          }
        }}
        className="max-h-screen max-w-full object-contain"
      />
    </main>
  );
}
