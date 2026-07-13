"use client";

import React, { useState, useEffect, useContext } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useUser, authenticateWithGoogleCredential } from "./custom-auth";
import { motion, AnimatePresence } from "motion/react";
import PixelBlast from "@/components/ui/PixelBlast";
import ThemeToggle from "@/components/ui/ThemeToggle";
import Link from "next/link";
import {
  Sparkles,
  ArrowRight,
  Lock,
  Mail,
  User,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronLeft,
} from "lucide-react";

declare global {
  interface Window {
    google?: any;
    accounts?: any;
  }
}

interface AuthContainerProps {
  mode: "signin" | "signup";
}

export default function AuthContainer({ mode: initialMode }: AuthContainerProps) {
  const router = useRouter();
  const { login } = useAuth() as any; // Cast custom hook login helper

  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Sync mode state when initialMode changes
  useEffect(() => {
    setMode(initialMode);
    setError("");
    setSuccessMsg("");
  }, [initialMode]);

  // Load Google Identity Services script dynamically for direct Google OAuth popup
  useEffect(() => {
    const initializeGoogle = () => {
      if (!window.google) return;
      try {
        window.google.accounts.id.initialize({
          client_id: "205779233558-vorkc3pt8i4cv79g71lre1915gvcejto.apps.googleusercontent.com",
          callback: handleGoogleCallback,
          auto_select: false,
          cancel_on_tap_outside: true
        });

        window.google.accounts.id.renderButton(
          document.getElementById("google-signin-btn"),
          {
            theme: "filled_blue",
            size: "large",
            width: "360",
            text: "continue_with",
            shape: "rectangular"
          }
        );
      } catch (err) {
        console.error("Failed to initialize Google One Tap:", err);
      }
    };

    if (document.getElementById("google-identity-script")) {
      initializeGoogle();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.id = "google-identity-script";
    script.async = true;
    script.defer = true;
    script.onload = initializeGoogle;
    document.body.appendChild(script);

    return () => {
      // Cleanup if necessary
    };
  }, [mode]);

  const handleGoogleCallback = async (response: any) => {
    setError("");
    setLoading(true);
    try {
      const decodedUser = await authenticateWithGoogleCredential(response.credential, login);
      
      // Sync user inside the local Supabase DB structure directly
      const syncRecord = {
        clerk_id: decodedUser.id,
        email: decodedUser.email,
        name: decodedUser.name || "User",
        created_at: Date.now(),
        creation_time: Date.now()
      };

      await fetch("/api/supabase/rest/v1/users?on_conflict=clerk_id", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Prefer": "resolution=merge-duplicates"
        },
        body: JSON.stringify([syncRecord])
      });

      setSuccessMsg("Logged in successfully via Google!");
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 800);
    } catch (err: any) {
      setError(err.message || "Failed to log in with Google.");
    } finally {
      setLoading(false);
    }
  };

  // Direct Supabase Rest-based Email Sign In
  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`/api/supabase/rest/v1/users?email=eq.${encodeURIComponent(email)}&password=eq.${encodeURIComponent(password)}&limit=1`);
      if (!res.ok) {
        setError("Invalid email or password.");
        return;
      }
      const data = await res.json();
      if (!data || data.length === 0) {
        setError("Invalid email or password.");
        return;
      }

      const matchUser = data[0];
      login({
        id: matchUser.clerk_id,
        name: matchUser.name,
        email: matchUser.email
      });

      setSuccessMsg("Logged in successfully!");
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 800);
    } catch (err: any) {
      setError("Unable to complete sign-in. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  // Direct Supabase Rest-based Email Sign Up
  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      // Check if user exists
      const checkRes = await fetch(`/api/supabase/rest/v1/users?email=eq.${encodeURIComponent(email)}&limit=1`);
      const checkData = await checkRes.json();
      if (checkData && checkData.length > 0) {
        setError("A user with this email address already exists.");
        setLoading(false);
        return;
      }

      // Generate mock clerk ID
      const newUserId = "em_" + Math.random().toString(36).substring(2, 10);
      const newUserRecord = {
        clerk_id: newUserId,
        email: email,
        name: name || "User",
        password: password,
        created_at: Date.now(),
        creation_time: Date.now()
      };

      // Register new user
      const registerRes = await fetch("/api/supabase/rest/v1/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([newUserRecord])
      });

      if (!registerRes.ok) {
        setError("Registration failed. Please check details.");
        return;
      }

      login({
        id: newUserId,
        name: name,
        email: email
      });

      setSuccessMsg("Account registered successfully!");
      setTimeout(() => {
        router.push("/onboarding");
        router.refresh();
      }, 800);
    } catch (err: any) {
      setError("An unexpected error occurred during signup.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center bg-[#070708] overflow-hidden text-white font-sans">
      {/* ── PixelBlast Interactive Particle Background ── */}
      <div className="fixed inset-0 pointer-events-none w-full h-full opacity-40">
        <PixelBlast
          variant="circle"
          pixelSize={6}
          color="#5b73ff"
          patternScale={3}
          patternDensity={1.2}
          pixelSizeJitter={0.5}
          enableRipples={false}
          speed={0.4}
          edgeFade={0.15}
          transparent={true}
        />
      </div>

      {/* Header with logo & theme toggle */}
      <header className="fixed top-0 left-0 w-full z-50 px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <svg className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(91,115,255,0.2)] group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none">
            <defs>
              <linearGradient id="logo-grad-auth" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#5b73ff" />
                <stop offset="100%" stopColor="#00c781" />
              </linearGradient>
            </defs>
            <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#logo-grad-auth)" />
            <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#logo-grad-auth)" />
            <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#logo-grad-auth)" />
          </svg>
          <span className="font-display font-bold text-lg text-white tracking-tight">
            ATLAS
          </span>
        </Link>
        <ThemeToggle />
      </header>

      {/* Auth Card Container */}
      <div className="relative z-10 w-full max-w-md px-6 py-12 md:py-16">
        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="relative p-8 rounded-2xl border border-white/[0.08] bg-[#0c0c0e]/75 backdrop-blur-xl shadow-2xl shadow-black/80 overflow-hidden"
          >
            {/* Premium Glow effect */}
            <div className="absolute -top-12 -left-12 w-32 h-32 bg-[#5b73ff]/10 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -bottom-12 -right-12 w-32 h-32 bg-[#00c781]/10 rounded-full blur-2xl pointer-events-none" />

            {/* Title Header */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-white/[0.06] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#38bdf8] mb-3">
                <Sparkles className="w-3 h-3" /> Secure Gateway
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                {mode === "signin" ? "Welcome back to Atlas" : "Create your account"}
              </h2>
              <p className="text-xs text-white/45 mt-1.5">
                {mode === "signin"
                  ? "Enter your credentials to manage your pipeline"
                  : "Join the opportunity core of the future"}
              </p>
            </div>

            {/* Success / Error notification */}
            {error && (
              <div className="mb-5 flex items-start gap-2.5 p-3 rounded-lg border border-red-500/20 bg-red-500/5 text-xs text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="mb-5 flex items-start gap-2.5 p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Native Google Identity Client Button */}
            <div className="w-full flex justify-center py-1.5 px-4 rounded-xl border border-white/[0.08] bg-white/[0.03] overflow-hidden hover:bg-white/[0.05] transition-colors relative min-h-[46px] items-center">
              <div id="google-signin-btn" className="z-10" />
            </div>

            {/* Separator */}
            <div className="flex items-center gap-3 my-6">
              <div className="flex-1 h-[1px] bg-white/[0.06]" />
              <span className="text-[10px] font-mono tracking-widest text-white/20 uppercase">OR</span>
              <div className="flex-1 h-[1px] bg-white/[0.06]" />
            </div>

            {/* Email Form */}
            <form onSubmit={mode === "signin" ? handleEmailSignIn : handleEmailSignUp} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-white/40">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="John Doe"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.02] focus:bg-white/[0.05] text-white text-xs placeholder-white/25 focus:border-[#5b73ff] focus:ring-1 focus:ring-[#5b73ff] transition-all outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase tracking-wider text-white/40">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.02] focus:bg-white/[0.05] text-white text-xs placeholder-white/25 focus:border-[#5b73ff] focus:ring-1 focus:ring-[#5b73ff] transition-all outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase tracking-wider text-white/40">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.02] focus:bg-white/[0.05] text-white text-xs placeholder-white/25 focus:border-[#5b73ff] focus:ring-1 focus:ring-[#5b73ff] transition-all outline-none"
                  />
                </div>
              </div>

              {mode === "signup" && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-white/40">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.02] focus:bg-white/[0.05] text-white text-xs placeholder-white/25 focus:border-[#5b73ff] focus:ring-1 focus:ring-[#5b73ff] transition-all outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 mt-6 rounded-xl bg-gradient-to-r from-[#5b73ff] to-[#7c8bff] hover:opacity-95 active:scale-[0.98] text-white text-xs font-semibold transition-all select-none shadow-lg shadow-indigo-600/10 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : mode === "signin" ? (
                  <>
                    Sign In <ArrowRight className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    Sign Up <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>

            {/* Toggle Mode Footer */}
            <div className="text-center mt-6 text-xs">
              {mode === "signin" ? (
                <span className="text-white/35">
                  New to Atlas?{" "}
                  <button
                    onClick={() => setMode("signup")}
                    className="text-[#5b73ff] font-semibold hover:underline"
                  >
                    Sign Up
                  </button>
                </span>
              ) : (
                <span className="text-white/35">
                  Already have an account?{" "}
                  <button
                    onClick={() => setMode("signin")}
                    className="text-[#5b73ff] font-semibold hover:underline"
                  >
                    Sign In
                  </button>
                </span>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
