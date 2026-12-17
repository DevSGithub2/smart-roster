// [FRONTEND · page]
// What: Root layout: the <html> and <body> of every page, fonts (Geist), dark-mode provider,
//       tooltips and toast messages.
// Why:  Next.js needs one root layout. Things every page shares are set up once here.

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { APP_NAME } from "@/lib/config";
import "./globals.css";

// Load the Geist fonts. next/font downloads them at build time and serves them from our own site,
// and exposes each as a CSS variable.
const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// The page <title> and description. `template` turns a page title such as "Employees" into
// "Employees · Smart Roster".
export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description:
    "Plan, generate and validate monthly rosters across brands, processes and pods, with coverage-gap and conflict detection.",
};

// The HTML shell around every page. The providers inside <body> make dark mode, tooltips and toast
// messages work everywhere.
export default function RootLayout({ children }: LayoutProps<"/">): React.ReactElement {
  return (
    // suppressHydrationWarning: next-themes sets the `dark` class before React hydrates.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
          {/* Where toast pop-ups appear. richColors: green for success, red for errors, orange
              for warnings. */}
          <Toaster richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
