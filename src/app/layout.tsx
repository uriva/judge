import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BASE_URL || "https://judge.uriv.me"),
  title: "The Judge — Settle any argument with one verdict",
  description:
    "Paste a WhatsApp chat, a screenshot, or just describe the argument. The AI Judge reads the receipts, rules who's right, and explains why.",
  openGraph: {
    title: "The Judge — Settle any argument with one verdict",
    description:
      "Paste a chat or a screenshot. Get a binary verdict on who's right — and why.",
    images: ["/api/og"],
  },
  twitter: {
    card: "summary_large_image",
    title: "The Judge — Settle any argument with one verdict",
    description:
      "Paste a chat or a screenshot. Get a binary verdict on who's right — and why.",
    images: ["/api/og"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-background text-foreground font-sans antialiased">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
