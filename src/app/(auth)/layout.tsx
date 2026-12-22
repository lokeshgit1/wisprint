import Link from "next/link";
import { ClerkProvider } from "@clerk/nextjs";
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { ArrowLeft } from "lucide-react";
import { AuthShowcasePanel } from "@/components/auth/AuthShowcasePanel";
import { messages } from "@/lib/copy/messages.en";
import "./auth.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-auth-display",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-auth-body",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-auth-mono",
  display: "swap",
});

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <div
        className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable} qx-auth-studio flex min-h-screen flex-col lg:flex-row`}
      >
        <AuthShowcasePanel />

        <div className="qx-auth-workbench flex min-h-screen flex-1 flex-col">
          {/* Mobile Header Bar */}
          <div className="flex items-center justify-between border-b border-[rgba(17,19,24,0.08)] bg-white/80 px-5 py-3.5 backdrop-blur-md lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2">
              <span
                className="grid h-6 w-6 grid-cols-2 grid-rows-2 gap-0.5 rounded-md bg-[#0a0d12] p-1"
                aria-hidden="true"
              >
                <span className="rounded-[1px] border border-white/80" />
                <span className="rounded-[1px] border border-white/80" />
                <span className="rounded-[1px] border border-white/80" />
                <span className="rounded-[1px] bg-[#2563EB]" />
              </span>
              <span className="qx-auth-display text-sm font-bold text-[#111318]">
                {messages.brand.name}
              </span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full border border-[rgba(17,19,24,0.12)] bg-white px-3 py-1 text-xs font-semibold text-[#111318]"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              <span>Home</span>
            </Link>
          </div>

          {/* Right Auth Form Stage */}
          <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
            <div className="qx-auth-enter w-full max-w-md">{children}</div>
          </div>
        </div>
      </div>
    </ClerkProvider>
  );
}
