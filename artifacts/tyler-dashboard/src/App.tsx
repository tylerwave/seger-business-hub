import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import NotFound from "@/pages/not-found";
import Shell from "@/components/layout/Shell";
import Dashboard from "@/pages/Dashboard";
import Inbox from "@/pages/Inbox";
import Calendar from "@/pages/Calendar";
import Contacts from "@/pages/Contacts";
import Calls from "@/pages/Calls";
import Projects from "@/pages/Projects";
import Secretary from "@/pages/Secretary";
import Settings from "@/pages/Settings";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Shell>
              <Switch>
                <Route path="/" component={Dashboard} />
                <Route path="/inbox" component={Inbox} />
                <Route path="/calendar" component={Calendar} />
                <Route path="/contacts" component={Contacts} />
                <Route path="/calls" component={Calls} />
                <Route path="/projects" component={Projects} />
                <Route path="/secretary" component={Secretary} />
                <Route path="/settings" component={Settings} />
                <Route component={NotFound} />
              </Switch>
            </Shell>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
