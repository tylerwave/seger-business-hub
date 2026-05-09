import { Button } from "@/components/ui/button";
import { useAuth } from "@workspace/replit-auth-web";
import { Lock, Sparkles } from "lucide-react";

export default function Login() {
  const { login } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted px-6">
      <div className="max-w-md w-full bg-card border rounded-3xl shadow-xl p-10 text-center space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <Sparkles className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Yellow Rose Swag & Design, LLC</h1>
          <p className="text-muted-foreground">
            Private operations dashboard for Seger L. Tyler. Sign in to view your inbox,
            calendar, calls, and AI secretary.
          </p>
        </div>
        <Button size="lg" onClick={login} className="w-full">
          <Lock className="w-4 h-4 mr-2" />
          Sign in with Replit
        </Button>
        <p className="text-xs text-muted-foreground">
          Access is limited to the registered owner email.
        </p>
      </div>
    </div>
  );
}
