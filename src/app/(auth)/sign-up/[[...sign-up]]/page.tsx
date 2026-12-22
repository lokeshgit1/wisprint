import { SignUp } from "@clerk/nextjs";

const CLERK_APPEARANCE = {
  variables: {
    colorPrimary: "#2563EB",
    colorBackground: "#ffffff",
    colorText: "#111318",
    colorTextSecondary: "#4b5262",
    colorInputBackground: "#faf9f6",
    colorInputText: "#111318",
    borderRadius: "0.875rem",
  },
  elements: {
    card: "border border-[rgba(17,19,24,0.1)] shadow-[0_18px_40px_-18px_rgba(10,13,18,0.16)] rounded-2xl",
    headerTitle: "font-bold tracking-tight text-[#111318]",
    headerSubtitle: "text-[#4b5262]",
    socialButtonsBlockButton:
      "border border-[rgba(17,19,24,0.12)] bg-[#faf9f6] hover:bg-[#f2f0e9] text-[#111318] rounded-xl",
    formFieldInput: "border border-[rgba(17,19,24,0.14)] bg-[#faf9f6] focus:bg-white rounded-xl",
    formButtonPrimary:
      "bg-[#111318] hover:bg-[#2563EB] text-white rounded-full font-semibold shadow-xs transition-colors",
    footerActionLink: "text-[#2563EB] hover:text-[#1d4ed8] font-semibold",
  },
} as const;

export default function SignUpPage() {
  return (
    <main className="flex flex-col items-center">
      <SignUp fallbackRedirectUrl="/onboarding" appearance={CLERK_APPEARANCE} />
    </main>
  );
}
