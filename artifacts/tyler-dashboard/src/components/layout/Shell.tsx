import { ReactNode } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

interface ShellProps {
  children: ReactNode;
}

export default function Shell({ children }: ShellProps) {
  const year = new Date().getFullYear();
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0">
        <Topbar />
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          {children}
        </main>
        <footer className="border-t bg-card px-6 py-3 text-xs text-muted-foreground text-center no-print">
          © {year} Yellow Rose Swag & Design, LLC. All rights reserved.
        </footer>
      </div>
    </div>
  );
}
