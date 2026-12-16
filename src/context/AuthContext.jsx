// Supabase Authentication Context for EduLang 2.0 (100% JavaScript)
import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase, SUPABASE_URL } from "@/integrations/supabase/client.js";

const AuthContext = createContext({
  user: null,
  session: null,
  isLoading: true,
  isGuest: false,
  signIn: async () => {},
  signUp: async () => {},
  signOut: async () => {},
  continueAsGuest: () => {},
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    // Check active session from Supabase
    const initAuth = async () => {
      try {
        const { data: { session: existingSession } } = await supabase.auth.getSession();
        if (existingSession) {
          setSession(existingSession);
          setUser(existingSession.user);
          setIsGuest(false);
        } else {
          // Check if guest preference saved
          const guestPref = localStorage.getItem("edulang_guest_mode");
          if (guestPref === "true") {
            setIsGuest(true);
          }
        }
      } catch (err) {
        console.warn("Auth initialization note:", err.message);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      if (currentSession) {
        setIsGuest(false);
        localStorage.removeItem("edulang_guest_mode");
      }
      setIsLoading(false);
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, []);

  const signIn = async (email, password) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setUser(data.user);
      setSession(data.session);
      setIsGuest(false);
      localStorage.removeItem("edulang_guest_mode");
      return data;
    } catch (err) {
      if (err.name === 'AuthRetryableFetchError' || (err.message && err.message.toLowerCase().includes('fetch'))) {
        throw new Error(
          `Unable to reach Supabase authentication server (${SUPABASE_URL}). Host is unreachable or request was blocked. Please verify network access and VITE_SUPABASE_URL in .env.`
        );
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const signUp = async (email, password, fullName = "") => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
        },
      });
      if (error) throw error;
      if (data.user) {
        setUser(data.user);
        setSession(data.session);
      }
      return data;
    } catch (err) {
      if (err.name === 'AuthRetryableFetchError' || (err.message && err.message.toLowerCase().includes('fetch'))) {
        throw new Error(
          `Unable to reach Supabase authentication server (${SUPABASE_URL}). Host is unreachable or request was blocked. Please verify network access and VITE_SUPABASE_URL in .env.`
        );
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = async () => {
    setIsLoading(true);
    try {
      await supabase.auth.signOut();
      setUser(null);
      setSession(null);
      setIsGuest(false);
      localStorage.removeItem("edulang_guest_mode");
    } finally {
      setIsLoading(false);
    }
  };

  const continueAsGuest = () => {
    setIsGuest(true);
    setUser(null);
    setSession(null);
    localStorage.setItem("edulang_guest_mode", "true");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isGuest,
        signIn,
        signUp,
        signOut,
        continueAsGuest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
