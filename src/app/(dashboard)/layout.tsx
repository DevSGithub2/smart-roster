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
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
