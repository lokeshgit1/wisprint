import type { Metadata } from "next";
import "./globals.css";
import { messages } from "@/lib/copy/messages.en";

export const metadata: Metadata = {
  title: messages.brand.name,
  description: "Scan a shop QR code, upload documents, and print faster.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-background text-foreground min-h-screen font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
