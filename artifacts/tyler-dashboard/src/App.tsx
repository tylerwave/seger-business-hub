import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import { useAuth } from "@workspace/replit-auth-web";
import NotFound from "@/pages/not-found";
import Shell from "@/components/layout/Shell";
import Dashboard from "@/pages/Dashboard";
import Inbox from "@/pages/Inbox";
import Calendar from "@/pages/Calendar";
import Contacts from "@/pages/Contacts";
import Calls from "@/pages/Calls";
import Projects from "@/pages/Projects";
import Builds from "@/pages/Builds";
import Documents from "@/pages/Documents";
import Invoices from "@/pages/Invoices";
import InvoiceBuilder from "@/pages/InvoiceBuilder";
import ProductionBoard from "@/pages/ProductionBoard";
import Inventory from "@/pages/Inventory";
import Secretary from "@/pages/Secretary";
import Settings from "@/pages/Settings";
import UserGuide from "@/pages/UserGuide";
import Trash from "@/pages/Trash";
import Login from "@/pages/Login";
import QuoteApproval from "@/pages/QuoteApproval";
import AccessDenied from "@/pages/AccessDenied";
import { DemoBanner } from "@/components/layout/DemoBanner";

function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isAuthenticated, isOwner, isDemoMode } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (!isAuthenticated || !user) return <Login />;
  if (!isOwner) return <AccessDenied user={user} />;
  return (
    <>
      {isDemoMode && <DemoBanner />}
      {children}
    </>
  );
}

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
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Switch>
              <Route path="/review-quote" component={QuoteApproval} />
              <Route>
            <AuthGate>
              <Shell>
                <Switch>
                  <Route path="/" component={Dashboard} />
                  <Route path="/inbox" component={Inbox} />
                  <Route path="/calendar" component={Calendar} />
                  <Route path="/contacts" component={Contacts} />
                  <Route path="/calls" component={Calls} />
                  <Route path="/projects" component={Projects} />
                  <Route path="/builds" component={Builds} />
                  <Route path="/documents" component={Documents} />
                  <Route path="/invoices" component={Invoices} />
                  <Route path="/invoices/new" component={InvoiceBuilder} />
                  <Route path="/invoices/:id" component={InvoiceBuilder} />
                  <Route path="/production" component={ProductionBoard} />
                  <Route path="/inventory" component={Inventory} />
                  <Route path="/secretary" component={Secretary} />
                  <Route path="/settings" component={Settings} />
                  <Route path="/guide" component={UserGuide} />
                  <Route path="/trash" component={Trash} />
                  <Route component={NotFound} />
                </Switch>
              </Shell>
            </AuthGate>
              </Route>
            </Switch>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
