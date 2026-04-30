import { useState } from "react";
import { useLocation } from "wouter";
import { Search, Plus, Moon, Sun, Monitor, Check } from "lucide-react";
import { useTheme } from "next-themes";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import QuickAddDialogs, { type QuickAddKind } from "./QuickAddDialogs";

export default function Topbar() {
  const [location] = useLocation();
  const { theme, setTheme } = useTheme();
  const [quickAdd, setQuickAdd] = useState<QuickAddKind>(null);

  const getPageTitle = () => {
    if (location === "/") return "Dashboard";
    const path = location.split("/")[1];
    return path.charAt(0).toUpperCase() + path.slice(1);
  };

  return (
    <header className="h-16 border-b bg-card flex items-center justify-between px-6 shrink-0">
      <h1 className="text-xl font-semibold tracking-tight">{getPageTitle()}</h1>

      <div className="flex items-center gap-4">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search everything..."
            className="pl-9 bg-muted/50 border-none focus-visible:ring-1"
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="default" size="sm" className="gap-2">
              <Plus className="w-4 h-4" />
              Quick Add
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() => setQuickAdd("event")}
              data-testid="quickadd-event"
            >
              New Event
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => setQuickAdd("contact")}
              data-testid="quickadd-contact"
            >
              New Contact
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => setQuickAdd("call")}
              data-testid="quickadd-call"
            >
              Log Call
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => setQuickAdd("note")}
              data-testid="quickadd-note"
            >
              New Note
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <QuickAddDialogs open={quickAdd} onClose={() => setQuickAdd(null)} />

        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" data-testid="button-theme-toggle">
                  <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                  <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                  <span className="sr-only">Change theme</span>
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>Change theme</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={() => setTheme("light")}>
              <Sun className="w-4 h-4 mr-2" />
              Light
              {theme === "light" && <Check className="w-4 h-4 ml-auto" />}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("dark")}>
              <Moon className="w-4 h-4 mr-2" />
              Dark
              {theme === "dark" && <Check className="w-4 h-4 ml-auto" />}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("system")}>
              <Monitor className="w-4 h-4 mr-2" />
              System
              {theme === "system" && <Check className="w-4 h-4 ml-auto" />}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
