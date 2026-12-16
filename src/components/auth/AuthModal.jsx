import React, { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog.jsx";
import { Button } from "@/components/ui/button.jsx";
import { Input } from "@/components/ui/input.jsx";
import { Label } from "@/components/ui/label.jsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.jsx";
import { useAuth } from "@/context/AuthContext.jsx";
import { useToast } from "@/hooks/use-toast.js";
import { Lock, Mail, User, Loader2, Sparkles, UserCheck, AlertTriangle } from "lucide-react";
import { isSupabaseConfigured } from "@/integrations/supabase/client.js";

export const AuthModal = ({ isOpen, onClose }) => {
  const { signIn, signUp, continueAsGuest } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      toast({
        title: "Missing fields",
        description: "Please provide both email and password.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      if (tab === "signin") {
        await signIn(email, password);
        toast({
          title: "Welcome back!",
          description: "Successfully signed in to your study workspace.",
        });
      } else {
        await signUp(email, password, fullName);
        toast({
          title: "Account created!",
          description: "Welcome to EduLang 2.0. Your workspace is ready.",
        });
      }
      onClose();
    } catch (err) {
      toast({
        title: tab === "signin" ? "Sign in failed" : "Sign up failed",
        description: err.message || "Authentication error",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuest = () => {
    continueAsGuest();
    toast({
      title: "Guest Workspace",
      description: "You are exploring in demo mode. Sessions will be saved locally.",
    });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md bg-card/95 backdrop-blur border-border/80 shadow-2xl">
        <DialogHeader className="text-center sm:text-center pb-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-tr from-primary to-purple-600 flex items-center justify-center mb-2 shadow-lg shadow-primary/20">
            <Sparkles className="w-6 h-6 text-primary-foreground" />
          </div>
          <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
            EduLang 2.0 Workspace
          </DialogTitle>
          <DialogDescription>
            Secure, personalized AI-powered learning environment
          </DialogDescription>
          {!isSupabaseConfigured() && (
            <div className="mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs flex items-start gap-2 text-left">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Supabase credentials are not connected or unreachable. You can continue as <strong>Guest (Demo Mode)</strong> below to explore all features locally.
              </span>
            </div>
          )}
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="signin">Sign In</TabsTrigger>
            <TabsTrigger value="signup">Create Account</TabsTrigger>
          </TabsList>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="fullname">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="fullname"
                    placeholder="Jane Doe"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="student@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                  required
                />
              </div>
            </div>

            <Button type="submit" className="w-full gap-2 mt-2 shadow-md" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {tab === "signin" ? "Signing In..." : "Creating Account..."}
                </>
              ) : (
                <>
                  <UserCheck className="w-4 h-4" />
                  {tab === "signin" ? "Sign In to Workspace" : "Register & Get Started"}
                </>
              )}
            </Button>
          </form>
        </Tabs>

        <div className="relative my-2">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">Or</span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full border-dashed"
          onClick={handleGuest}
        >
          Continue as Guest (Demo Mode)
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default AuthModal;
