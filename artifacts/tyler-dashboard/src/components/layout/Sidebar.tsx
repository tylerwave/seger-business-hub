import { Link, useLocation } from "wouter";
import { useGetProfile } from "@workspace/api-client-react";
import { useAuth } from "@workspace/replit-auth-web";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Inbox,
  Calendar,
  Users,
  Phone,
  FolderOpen,
  Hammer,
  FileText,
  Receipt,
  Factory,
  Boxes,
  MessageSquare,
  Settings,
  BookOpen,
  Trash2,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/calls", label: "Calls", icon: Phone },
  { href: "/projects", label: "Projects", icon: FolderOpen },
  { href: "/builds", label: "Builds", icon: Hammer },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/invoices", label: "Invoice Ticketing", icon: Receipt },
  { href: "/production", label: "Production Board", icon: Factory },
  { href: "/inventory", label: "Inventory", icon: Boxes },
  { href: "/secretary", label: "Secretary", icon: MessageSquare },
  { href: "/trash", label: "Recycle Bin", icon: Trash2 },
  { href: "/guide", label: "User Guide", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const [location] = useLocation();
  const { data: profile } = useGetProfile();
  const { user } = useAuth();
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.email ||
    profile?.ownerName ||
    "Signed in";
  const displayEmail = user?.email || profile?.email || "";
  const initial = (displayName.charAt(0) || "?").toUpperCase();

  return (
    <aside className="w-64 bg-sidebar border-r flex flex-col transition-all duration-300 h-full min-h-0">
      <div className="p-4 flex items-center justify-center shrink-0">
        <div className="bg-white rounded-xl p-3 ring-1 ring-amber-200/70 shadow-md w-full flex items-center justify-center">
          <img
            src={`${import.meta.env.BASE_URL}tyler-ai-logo.png`}
            alt="Yellow Rose Swag & Design Logo"
            className="w-36 h-auto drop-shadow-[0_3px_10px_rgba(202,138,4,0.25)]"
          />
        </div>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto px-4 space-y-1 pb-2">
        {NAV_ITEMS.map((item) => {
          const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href} className="block">
              <span
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/50"
                )}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {(user || profile) && (
        <div className="p-4 border-t border-sidebar-border shrink-0">
          <div className="flex items-center gap-3">
            {user?.profileImageUrl ? (
              <img
                src={user.profileImageUrl}
                alt={displayName}
                className="w-10 h-10 rounded-full object-cover ring-1 ring-sidebar-border"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-semibold">
                {initial}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-medium text-sidebar-foreground truncate">
                {displayName}
              </span>
              <span className="text-xs text-sidebar-foreground/70 truncate">
                {displayEmail}
              </span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
