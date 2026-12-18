// [FRONTEND · page]
// What: Wraps every dashboard page in the left Sidebar and the top Header (month picker + Generate
//       · Validate · Publish).
// Why:  One shared frame, so navigation and roster actions are on every page (CLAUDE.md §12).

import { Suspense } from "react";
import { AssistantChat } from "@/components/assistant/AssistantChat";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";

// Route group "(dashboard)": shares the sidebar + header without adding "/dashboard" to URLs.
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="flex min-h-screen">
      {/* Left: the sidebar (desktop only). Right: the header on top, and the page itself inside
          <main>. */}
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1">{children}</main>
      </div>
      {/* The roster assistant's "Ask" button, on every page. It reads the month from the URL, so
          it waits in Suspense like the header's month picker. */}
      <Suspense fallback={null}>
        <AssistantChat />
      </Suspense>
    </div>
  );
}
