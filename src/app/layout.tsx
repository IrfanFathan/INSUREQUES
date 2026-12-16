import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Malayalam } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/NavBar";
import { OfflineRegister } from "@/components/OfflineRegister";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ui",
  display: "swap",
  fallback: [
    "system-ui",
    "-apple-system",
    "BlinkMacSystemFont",
    "Segoe UI",
    "sans-serif",
  ],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: "500",
  variable: "--font-mono",
  display: "swap",
  fallback: [
    "ui-monospace",
    "SFMono-Regular",
    "Menlo",
    "Monaco",
    "Consolas",
    "monospace",
  ],
});

const notoMalayalam = Noto_Sans_Malayalam({
  subsets: ["malayalam"],
  weight: ["400", "500"],
  variable: "--font-ml",
  display: "swap",
  fallback: [
    "Noto Sans Malayalam",
    "Kartika",
    "Meera",
    "system-ui",
    "sans-serif",
  ],
});

export const metadata: Metadata = {
  title: "InsureQues Malayalam — Insurance Exam Prep",
  description:
    "Practice 278 Malayalam insurance exam MCQs with spaced repetition, timed mock exams, and source page verification.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} ${notoMalayalam.variable}`}
    >
      <body className="min-h-screen bg-[var(--color-bg)] text-[var(--color-ink)] antialiased">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <OfflineRegister />
        <NavBar />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-4xl px-3 py-4 focus:outline-none sm:px-6 sm:py-6"
        >
          {children}
        </main>
      </body>
    </html>
  );
}

