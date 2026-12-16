import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Malayalam } from "next/font/google";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import "./globals.css";
import { NavBar } from "@/components/NavBar";
import { OfflineRegister } from "@/components/OfflineRegister";
import { getServerSession } from "@/lib/server-session";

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
  themeColor: "#1c1c1c",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = await headers();
  const pathname = headersList.get("x-pathname") ?? "/";
  const isPublicRoute = pathname === "/login" || pathname === "/signup";
  const session = await getServerSession();

  if (!isPublicRoute && !session) {
    redirect("/login");
  }

  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} ${notoMalayalam.variable}`}
    >
      <body className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] antialiased">
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <OfflineRegister />
        <div className="min-h-screen md:flex">
          <NavBar user={session?.user ?? null} />
          <main
            id="main"
            tabIndex={-1}
            className="min-w-0 flex-1 bg-[var(--bg-app)] p-4 focus:outline-none md:p-6"
          >
            <div className="mx-auto w-full max-w-4xl">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}

