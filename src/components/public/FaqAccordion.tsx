"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export type FaqItem = {
  question: string;
  answer: string;
};

export function FaqAccordion({ items }: { items: readonly FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="divide-y divide-[#111318]/8 overflow-hidden rounded-2xl border border-[#111318]/10 bg-white shadow-[0_8px_24px_-14px_rgba(17,19,24,0.08)]">
      {items.map((faq, idx) => {
        const isOpen = openIndex === idx;
        const panelId = `faq-panel-${idx}`;
        const buttonId = `faq-button-${idx}`;

        return (
          <div
            key={faq.question}
            className={`transition-colors duration-200 ${isOpen ? "bg-[#F9FAFB]" : "bg-white"}`}
          >
            <button
              id={buttonId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-4 px-6 py-4 text-left text-[15px] font-medium text-[#111318] transition-colors duration-150 hover:bg-[#FAF9F6] focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:outline-none focus-visible:ring-inset"
            >
              <span>{faq.question}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#636975] transition-transform duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isOpen ? "rotate-180 text-[#1D4ED8]" : ""
                }`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              data-open={isOpen ? "true" : "false"}
              className="qx-accordion-panel"
            >
              <div className="qx-accordion-inner">
                <p className="px-6 pt-0 pb-5 text-[15px] leading-relaxed text-[#4C525E]">
                  {faq.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
