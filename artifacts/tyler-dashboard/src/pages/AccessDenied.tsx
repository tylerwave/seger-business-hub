import { Button } from "@/components/ui/button";
import { useAuth, type AuthUser } from "@workspace/replit-auth-web";
import { ShieldAlert } from "lucide-react";

export default function AccessDenied({ user }: { user: AuthUser }) {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted px-6">
      <div className="max-w-md w-full bg-card border rounded-3xl shadow-xl p-10 text-center space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">This dashboard is private</h1>
          <p className="text-muted-foreground">
            You signed in as <span className="font-medium">{user.email ?? user.id}</span>, which is
            not the registered owner of this workspace.
          </p>
        </div>
        <Button variant="outline" onClick={logout} className="w-full">
          Sign out
        </Button>
      </div>
    </div>
  );
}
