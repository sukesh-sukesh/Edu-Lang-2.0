import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button.jsx";
import {
  Languages,
  ScanText,
  Brain,
  Home,
  History,
  GraduationCap,
  Sparkles,
  User,
  LogOut,
  LogIn,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext.jsx";
import AuthModal from "@/components/auth/AuthModal.jsx";

const Navigation = () => {
  const location = useLocation();
  const { user, signOut, isGuest } = useAuth();
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  const isActive = (path) => location.pathname === path;

  return (
    <>
      <nav className="border-b bg-card/60 backdrop-blur-md sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center shadow-md shadow-primary/20">
                <GraduationCap className="w-5 h-5 text-primary-foreground" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-xl font-extrabold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
                    EduLang
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-primary/10 text-primary border border-primary/20">
                    2.0
                  </span>
                </div>
              </div>
            </Link>

            {/* Main Navigation Links */}
            <div className="flex items-center gap-1 sm:gap-2">
              <Link to="/">
                <Button
                  variant={isActive("/") ? "secondary" : "ghost"}
                  size="sm"
                  className="gap-1.5 h-8 px-2.5"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span className="hidden md:inline text-xs">Home</span>
                </Button>
              </Link>

              {/* V2 SMART STUDY - Highlighted */}
              <Link to="/study">
                <Button
                  variant={isActive("/study") ? "default" : "outline"}
                  size="sm"
                  className={`gap-1.5 h-8 px-3 text-xs font-semibold ${
                    !isActive("/study") ? "border-primary/40 text-primary hover:bg-primary/10" : "shadow-md"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Smart Study</span>
                </Button>
              </Link>

              {/* Preserved V1 Tools */}
              <Link to="/ocr">
                <Button
                  variant={isActive("/ocr") ? "secondary" : "ghost"}
                  size="sm"
                  className="gap-1.5 h-8 px-2.5"
                >
                  <ScanText className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline text-xs">OCR</span>
                </Button>
              </Link>

              <Link to="/translate">
                <Button
                  variant={isActive("/translate") ? "secondary" : "ghost"}
                  size="sm"
                  className="gap-1.5 h-8 px-2.5"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline text-xs">Translate</span>
                </Button>
              </Link>

              <Link to="/qna">
                <Button
                  variant={isActive("/qna") ? "secondary" : "ghost"}
                  size="sm"
                  className="gap-1.5 h-8 px-2.5"
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span className="hidden md:inline text-xs">Legacy Q&A</span>
                </Button>
              </Link>

              <Link to="/history">
                <Button
                  variant={isActive("/history") ? "secondary" : "ghost"}
                  size="sm"
                  className="gap-1.5 h-8 px-2.5"
                >
                  <History className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline text-xs">History</span>
                </Button>
              </Link>

              {/* User / Auth Action */}
              <div className="ml-1 pl-1 border-l">
                {user ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground hidden lg:inline max-w-[120px] truncate">
                      {user.email}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => signOut()}
                      className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                      title="Sign Out"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsAuthOpen(true)}
                    className="h-8 px-2.5 text-xs gap-1"
                  >
                    <LogIn className="w-3.5 h-3.5 text-primary" />
                    <span className="hidden sm:inline">Sign In</span>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Global Auth Modal */}
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </>
  );
};

export default Navigation;
