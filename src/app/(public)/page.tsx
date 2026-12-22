import type { Metadata } from "next";
import Link from "next/link";
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { ArrowRight, Hash, MessageSquareOff, Smartphone, Trash2 } from "lucide-react";
import { ComparisonSlider } from "@/components/public/ComparisonSlider";
import { FaqAccordion } from "@/components/public/FaqAccordion";
import { HeroCounterPreview } from "@/components/public/HeroCounterPreview";
import { HowItWorksFlow } from "@/components/public/HowItWorksFlow";
import { KineticHeadline, MorphingPhrase, SpecTicker } from "@/components/public/KineticPrimitives";
import { ClipReveal, MotionHeader, ScrollReveal } from "@/components/public/MotionChrome";
import { RetentionTimeline } from "@/components/public/RetentionTimeline";
import {
  MAX_FILES_PER_ORDER,
  MAX_FILE_BYTES,
  MAX_ORDER_BYTES,
  PII_SCRUB_DAYS,
  RETENTION_ACTIVE_CAP_HOURS,
  RETENTION_CANCELLED_HOURS,
  RETENTION_COMPLETED_HOURS,
} from "@/lib/constants";
import { messages } from "@/lib/copy/messages.en";
import "./home.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-home-display",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-home-body",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-home-mono",
  display: "swap",
});

const MAX_FILE_MB = Math.round(MAX_FILE_BYTES / (1024 * 1024));
const MAX_ORDER_MB = Math.round(MAX_ORDER_BYTES / (1024 * 1024));
const ACTIVE_CAP_DAYS = Math.round(RETENTION_ACTIVE_CAP_HOURS / 24);

export const metadata: Metadata = {
  title: "QR Xerox — Receive Print Shop Files via QR Code, Not WhatsApp",
  description:
    "Customers scan your shop QR poster, upload PDFs or photos right in their phone browser, and you print from your counter screen with automatic file deletion.",
  openGraph: {
    title: "QR Xerox — Receive Print Shop Files via QR Code",
    description:
      "Replace messy WhatsApp chats at your print counter with a permanent shop QR poster and live order queue.",
    type: "website",
  },
};

const PAIN_PHRASES = [
  "WhatsApp forwards",
  "compressed photos",
  "unnamed numbers",
  "buried instructions",
] as const;

const TICKER_ITEMS = [
  "PDF, JPG, PNG uploads",
  `Up to ${MAX_FILES_PER_ORDER} files per order`,
  `${MAX_FILE_MB} MB per file`,
  `${MAX_ORDER_MB} MB max total`,
  "Permanent A4 and A5 QR poster",
  `Auto-deleted ${RETENTION_COMPLETED_HOURS}h after printing`,
  "Zero customer app required",
] as const;

const SHOP_BENEFITS = [
  {
    icon: MessageSquareOff,
    title: "No customer numbers cluttering your WhatsApp",
    body: "Keep personal chats separate from daily print jobs.",
  },
  {
    icon: Hash,
    title: "Every order has a name, phone and order number",
    body: "Match each stack of pages to an XR reference at pickup.",
  },
  {
    icon: Trash2,
    title: "Files are deleted automatically after printing",
    body: "Sensitive PDFs and ID scans clear on a fixed schedule with no manual cleanup.",
  },
  {
    icon: Smartphone,
    title: "Works on any phone browser, no app to install",
    body: "Walk-in customers scan once and send immediately over mobile data.",
  },
] as const;

const FAQS = [
  {
    question: "Do customers need an app or an account?",
    answer:
      "No. Customers scan the QR code and upload directly in their mobile browser without signing up.",
  },
  {
    question: "Which files can customers send?",
    answer: `PDF, JPG and PNG files — up to ${MAX_FILES_PER_ORDER} files, ${MAX_FILE_MB} MB each, and ${MAX_ORDER_MB} MB total per order.`,
  },
  {
    question: "Does it print automatically?",
    answer:
      "No. You review every order on your counter screen and print manually using your shop's existing printer.",
  },
  {
    question: "How long are files kept?",
    answer: `Files are deleted automatically ${RETENTION_COMPLETED_HOURS} hours after completion, ${RETENTION_CANCELLED_HOURS} hours after cancellation, and ${ACTIVE_CAP_DAYS} days after submission at the latest.`,
  },
] as const;

function FooterBrandMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0 text-[#F5F6F8]"
      fill="none"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="14.5" y="14.5" width="6" height="6" rx="1.25" fill="#3B82F6" />
    </svg>
  );
}

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: messages.brand.name,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description:
          "Browser-based QR print counter queue enabling walk-in customers to upload PDF, JPG, and PNG files without WhatsApp.",
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQS.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };

  return (
    <div
      className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable} qx-home min-h-screen`}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <MotionHeader brandName={messages.brand.name} />

      <main>
        {/* 1. Dark Obsidian 3D Architectural Hero */}
        <section
          id="hero-stage"
          className="qx-stage-obsidian relative overflow-hidden pt-24 pb-20 sm:pt-28 sm:pb-24 lg:pt-28 lg:pb-32"
        >
          {/* Studio 3D Hardware Backdrop integrated seamlessly into #0A0D12 */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/home/hero-counter-3d.jpg"
              alt=""
              width={1600}
              height={900}
              className="h-full w-full object-cover object-right opacity-65"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(90deg, #0A0D12 0%, rgba(10,13,18,0.88) 42%, rgba(10,13,18,0.28) 100%), linear-gradient(180deg, rgba(10,13,18,0.4) 0%, transparent 25%, #0A0D12 100%)",
              }}
            />
          </div>

          <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-5">
                <KineticHeadline
                  lines={["Get print files", "from customers", "by QR code,", "not WhatsApp"]}
                  className="text-[40px] leading-[1.03] font-semibold tracking-[-0.035em] text-[#F5F6F8] sm:text-[50px] lg:text-[58px]"
                />

                <p className="qx-enter-soft mt-6 max-w-[33rem] text-[17px] leading-[1.6] text-[#B4BCC9] sm:text-[18px]">
                  Replace <MorphingPhrase phrases={PAIN_PHRASES} /> with one permanent counter QR.
                  Customers upload in any browser and orders land straight on your screen.
                </p>

                <div
                  className="qx-enter-soft mt-8 flex flex-wrap items-center gap-x-6 gap-y-4"
                  style={{ animationDelay: "180ms" }}
                >
                  <Link
                    href="/sign-up"
                    className="group inline-flex h-12 items-center gap-2 rounded-[10px] bg-[#2563EB] px-6 text-[15px] font-medium text-white transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#1D4ED8] focus-visible:ring-2 focus-visible:ring-[#60A5FA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0D12] focus-visible:outline-none active:scale-[0.97]"
                  >
                    <span>Create store account</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                  <Link
                    href="/sign-in"
                    className="inline-flex h-11 items-center rounded-md text-[15px] font-medium text-[#B4BCC9] underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-[#60A5FA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0D12] focus-visible:outline-none"
                  >
                    Store owner? Sign in
                  </Link>
                </div>
              </div>

              <div className="qx-curtain-stage lg:col-span-7">
                <HeroCounterPreview />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Kinetic Spec Ticker Band */}
        <SpecTicker items={TICKER_ITEMS} />

        {/* 3. Interactive Workflow Stage (How it works) */}
        <section id="how-it-works" className="qx-stage-paper scroll-mt-28 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <ScrollReveal>
              <div className="max-w-2xl">
                <h2 className="qx-display text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-[#111318] sm:text-[42px]">
                  How it works
                </h2>
                <p className="mt-3 text-[16px] leading-relaxed text-pretty text-[#4C525E] sm:text-[17px]">
                  Set up once at your counter. Every walk-in customer uses the same permanent QR.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal className="mt-10" delayMs={80}>
              <HowItWorksFlow />
            </ScrollReveal>
          </div>
        </section>

        {/* 4. Interactive Before / After Comparison Slider */}
        <section
          id="compare"
          className="qx-stage-paper scroll-mt-28 border-t border-[#111318]/10 py-20 sm:py-28"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <ScrollReveal>
              <div className="max-w-2xl">
                <h2 className="qx-display text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-[#111318] sm:text-[42px]">
                  Compare the counter experience
                </h2>
                <p className="mt-3 text-[16px] leading-relaxed text-pretty text-[#4C525E] sm:text-[17px]">
                  Drag across to see the difference between taking files on personal WhatsApp versus
                  a dedicated counter queue.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal className="mt-10" delayMs={80}>
              <ComparisonSlider />
            </ScrollReveal>
          </div>
        </section>

        {/* 5. Real-World Shop Counter Proof + Retention Scrubber */}
        <section
          id="why-shops"
          className="qx-stage-paper scroll-mt-28 border-t border-[#111318]/10 py-20 sm:py-28"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
              <ScrollReveal className="space-y-8 lg:col-span-5">
                <div>
                  <h2 className="qx-display text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-[#111318] sm:text-[42px]">
                    Why shops use it
                  </h2>
                  <p className="mt-3 text-[16px] leading-relaxed text-[#4C525E] sm:text-[17px]">
                    Built specifically for counter print workflows, without changing the printer you
                    already own.
                  </p>
                </div>

                {/* Editorial Architectural Counter Image with Clip-Path Scroll Reveal */}
                <ClipReveal className="overflow-hidden rounded-2xl border border-[#111318]/12 bg-white shadow-[0_12px_32px_-16px_rgba(17,19,24,0.12)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/home/shop-counter-photo.jpg"
                    alt="Clean sunlit neighborhood print shop counter with crisp stacks of paper and compact laser printer"
                    width={1200}
                    height={900}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </ClipReveal>
              </ScrollReveal>

              <ScrollReveal className="space-y-8 lg:col-span-7" delayMs={80}>
                <ul className="divide-y divide-[#111318]/8 overflow-hidden rounded-2xl border border-[#111318]/10 bg-white shadow-[0_8px_24px_-14px_rgba(17,19,24,0.08)]">
                  {SHOP_BENEFITS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li
                        key={item.title}
                        className="group flex items-start gap-4 p-6 transition-colors duration-150 hover:bg-[#FAF9F6]"
                      >
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#ECEAE2] text-[#4C525E] transition-colors duration-150 group-hover:bg-[#111318] group-hover:text-white">
                          <Icon
                            className="h-[18px] w-[18px]"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[16px] leading-snug font-semibold text-[#111318]">
                            {item.title}
                          </p>
                          <p className="mt-1 text-[14px] leading-relaxed text-[#4C525E]">
                            {item.body}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <RetentionTimeline
                  completedHours={RETENTION_COMPLETED_HOURS}
                  cancelledHours={RETENTION_CANCELLED_HOURS}
                  activeCapDays={ACTIVE_CAP_DAYS}
                  piiScrubDays={PII_SCRUB_DAYS}
                  maxFiles={MAX_FILES_PER_ORDER}
                  maxOrderMb={MAX_ORDER_MB}
                />
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* 6. Questions */}
        <section
          id="questions"
          className="qx-stage-paper scroll-mt-28 border-t border-[#111318]/10 py-20 sm:py-28"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12">
            <ScrollReveal className="lg:col-span-4">
              <h2 className="qx-display text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-[#111318] sm:text-[42px]">
                Questions
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[#4C525E]">
                Straight answers before you put the QR poster on your counter.
              </p>
            </ScrollReveal>

            <ScrollReveal className="lg:col-span-8" delayMs={80}>
              <FaqAccordion items={FAQS} />
            </ScrollReveal>
          </div>
        </section>

        {/* 7. Dark Obsidian Closing Stage */}
        <section className="qx-stage-obsidian qx-draft-grid-dark border-t border-white/10 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <ScrollReveal>
              <div className="qx-crop-dark flex flex-col justify-between gap-8 rounded-2xl border border-white/14 bg-[#121721] px-6 py-10 sm:px-10 sm:py-14 lg:flex-row lg:items-center lg:px-14">
                <div className="max-w-xl">
                  <h2 className="qx-display text-[30px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-[#F5F6F8] sm:text-[40px]">
                    Ready to move print jobs off WhatsApp
                  </h2>
                  <p className="mt-3 text-[16px] leading-relaxed text-[#B4BCC9]">
                    Create your store account, print your permanent QR poster, and start receiving
                    orders on your counter screen.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 lg:shrink-0">
                  <Link
                    href="/sign-up"
                    className="group inline-flex h-12 items-center gap-2 rounded-[10px] bg-white px-6 text-[15px] font-medium text-[#0A0D12] transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#E5E7EB] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#121721] focus-visible:outline-none active:scale-[0.97]"
                  >
                    <span>Create store account</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                  <Link
                    href="/sign-in"
                    className="inline-flex h-11 items-center rounded-md px-2 text-[15px] font-medium text-[#B4BCC9] transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#121721] focus-visible:outline-none"
                  >
                    Sign in
                  </Link>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </main>

      {/* 8. Minimal Architectural Footer */}
      <footer className="border-t border-white/10 bg-[#0A0D12] text-[#B4BCC9]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-[14px] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
            <span className="qx-display inline-flex items-center gap-2 font-medium text-[#F5F6F8]">
              <FooterBrandMark />
              {messages.brand.name}
            </span>
            <span className="hidden h-3.5 w-px bg-white/15 sm:inline-block" aria-hidden="true" />
            <span>Sending files to a shop? Scan the QR code at the counter.</span>
          </div>

          <Link
            href="/privacy"
            className="w-fit rounded-md font-medium text-[#93C5FD] underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-[#60A5FA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0D12] focus-visible:outline-none"
          >
            Privacy &amp; retention details
          </Link>
        </div>
      </footer>
    </div>
  );
}
