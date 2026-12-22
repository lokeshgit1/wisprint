"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { messages } from "@/lib/copy/messages.en";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-background text-foreground min-h-screen font-sans antialiased">
        <main className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center px-6 py-12">
          <h1 className="text-xl font-semibold">{messages.errors.INTERNAL}</h1>
          <button
            type="button"
            onClick={() => reset()}
            className="bg-primary text-primary-foreground mt-4 rounded-lg px-4 py-2 text-sm font-medium"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
