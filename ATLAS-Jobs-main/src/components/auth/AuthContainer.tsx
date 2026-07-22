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
  const { login } = useAuth(); // Cast custom hook login helper

  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [staySignedIn, setStaySignedIn] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Sync mode state when initialMode changes
  useEffect(() => {
    setMode(initialMode);
    setError("");
    setSuccessMsg("");
  }, [initialMode]);

  // Pre-populate fields from query params on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const emailParam = params.get("email");
      const nameParam = params.get("name");
      if (emailParam) setEmail(emailParam);
      if (nameParam) setName(nameParam);
    }
  }, []);

  // Helper to render the Google GSI button safely
  const renderGoogleButton = () => {
    if (typeof window === "undefined" || !window.google || !window.google.accounts || !window.google.accounts.id) return;
    const btnElem = document.getElementById("google-signin-btn");
    if (!btnElem) return;
    try {
      window.google.accounts.id.renderButton(
        btnElem,
        {
          theme: "filled_blue",
          size: "large",
          width: "380",
          text: "continue_with",
          shape: "rectangular"
        }
      );
    } catch (err) {
      console.warn("Failed to render Google button:", err);
    }
  };

  // Load Google Identity Services script dynamically for direct Google OAuth popup (runs once on mount)
  useEffect(() => {
    const initializeGoogle = () => {
      if (!window.google) return;
      try {
        window.google.accounts.id.initialize({
          client_id: "812488854214-rhhf1u79r7ip1jae1h78tusr5igt2prh.apps.googleusercontent.com",
          callback: handleGoogleCallback,
          auto_select: false,
          cancel_on_tap_outside: true
        });
        renderGoogleButton();
      } catch (err) {
        console.error("Failed to initialize Google One Tap:", err);
      }
    };

    if (window.google) {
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
  }, []);

  // Re-render Google sign-in button whenever authentication mode changes
  useEffect(() => {
    const timer = setTimeout(() => {
      renderGoogleButton();
    }, 100);
    return () => clearTimeout(timer);
  }, [mode]);

  // Helper to query users table by email with localStorage fallback
  const findUserByEmail = async (userEmail: string) => {
    let dbUser: any = null;
    try {
      const res = await fetch(`/api/supabase/rest/v1/users?email=eq.${encodeURIComponent(userEmail)}&limit=1`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) dbUser = data[0];
      }
    } catch (e) {
      console.warn("Supabase check email failed, using localStorage fallback:", e);
    }

    let localUser: any = null;
    try {
      const localUsers = JSON.parse(localStorage.getItem("local_users") || "[]");
      localUser = localUsers.find((u: any) => u && u.email && u.email.toLowerCase() === userEmail.toLowerCase()) || null;
    } catch (e) {
      console.error("Local storage query failed:", e);
    }

    if (dbUser) {
      return localUser ? { ...localUser, ...dbUser } : dbUser;
    }
    return localUser;
  };

  // Helper to query users table by clerk_id (Google ID) with localStorage fallback
  const findUserByClerkId = async (clerkId: string) => {
    let dbUser: any = null;
    try {
      const res = await fetch(`/api/supabase/rest/v1/users?clerk_id=eq.${encodeURIComponent(clerkId)}&limit=1`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) dbUser = data[0];
      }
    } catch (e) {
      console.warn("Supabase check clerk ID failed, using localStorage fallback:", e);
    }

    let localUser: any = null;
    try {
      const localUsers = JSON.parse(localStorage.getItem("local_users") || "[]");
      localUser = localUsers.find((u: any) => u && u.clerk_id === clerkId) || null;
    } catch (e) {
      console.error("Local storage query failed:", e);
    }

    if (dbUser) {
      return localUser ? { ...localUser, ...dbUser } : dbUser;
    }
    return localUser;
  };

  // Helper to register/sync user record to Supabase & localStorage
  const registerUserRecord = async (userRecord: any) => {
    // Always sync locally in localStorage first, including password
    const localUsers = JSON.parse(localStorage.getItem("local_users") || "[]");
    const filtered = localUsers.filter((u: any) => u.clerk_id !== userRecord.clerk_id);
    filtered.push(userRecord);
    localStorage.setItem("local_users", JSON.stringify(filtered));

    // Construct a schema-compliant record for Supabase to avoid 400 Bad Request column errors
    const supabaseRecord = {
      id: userRecord.clerk_id,
      clerk_id: userRecord.clerk_id,
      email: userRecord.email,
      name: userRecord.name || "User",
      created_at: userRecord.created_at || Date.now(),
      creation_time: userRecord.creation_time || Date.now()
    };

    try {
      await fetch("/api/supabase/rest/v1/users?on_conflict=clerk_id", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Prefer": "resolution=merge-duplicates" },
        body: JSON.stringify([supabaseRecord])
      });
    } catch (e) {
      console.warn("Supabase register failed, saved locally only:", e);
    }
    return true;
  };

  const handleGoogleCallback = async (response: any) => {
    setError("");
    setLoading(true);
    try {
      // Decode credential manually
      const base64Url = response.credential.split(".")[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        window
          .atob(base64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      const payload = JSON.parse(jsonPayload);
      const googleUserId = `g_${payload.sub}`;

      const existingUser = await findUserByClerkId(googleUserId);

      if (mode === "signin") {
        if (!existingUser) {
          setError("No account found with this Google account. Redirecting to sign up...");
          const query = `?email=${encodeURIComponent(payload.email || "")}&name=${encodeURIComponent(payload.name || "User")}`;
          setTimeout(() => {
            router.push(`/sign-up${query}`);
            setError("");
          }, 2000);
          return;
        }

        // Log in existing user
        login({
          id: googleUserId,
          name: existingUser.name || payload.name,
          email: existingUser.email || payload.email,
          picture: payload.picture
        }, staySignedIn);

        setSuccessMsg("Logged in successfully!");
        setTimeout(() => {
          router.push("/dashboard");
          router.refresh();
        }, 800);
      } else {
        // Sign up mode: Insert new Google user record
        const syncRecord = {
          clerk_id: googleUserId,
          email: payload.email,
          name: payload.name || "User",
          created_at: Date.now(),
          creation_time: Date.now()
        };

        await registerUserRecord(syncRecord);

        login({
          id: googleUserId,
          name: payload.name,
          email: payload.email,
          picture: payload.picture
        }, staySignedIn);

        setSuccessMsg("Account registered successfully!");
        setTimeout(() => {
          router.push("/onboarding");
          router.refresh();
        }, 800);
      }
    } catch (err: any) {
      console.error("handleGoogleCallback crash error:", err);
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
      const existingUser = await findUserByEmail(email);
      if (!existingUser) {
        setError("No account found with this email. Redirecting you to sign up...");
        const query = `?email=${encodeURIComponent(email)}`;
        setTimeout(() => {
          router.push(`/sign-up${query}`);
          setError("");
        }, 2000);
        return;
      }

      if (existingUser.password !== password) {
        setError("Invalid email or password.");
        return;
      }

      login({
        id: existingUser.clerk_id,
        name: existingUser.name,
        email: existingUser.email
      }, staySignedIn);

      setSuccessMsg("Logged in successfully!");
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 800);
    } catch (err: any) {
      console.error("handleEmailSignIn crash error:", err);
      setError(`Unable to complete sign-in. Error: ${err.message || err}`);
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
      const existingUser = await findUserByEmail(email);
      if (existingUser) {
        setError("A user with this email address already exists.");
        setLoading(false);
        return;
      }

      const newUserId = "em_" + Math.random().toString(36).substring(2, 10);
      const newUserRecord = {
        clerk_id: newUserId,
        email: email,
        name: name || "User",
        password: password,
        created_at: Date.now(),
        creation_time: Date.now()
      };

      await registerUserRecord(newUserRecord);

      login({
        id: newUserId,
        name: name,
        email: email
      }, staySignedIn);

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

            {/* Custom Designed Google Button with Invisible GSI Overlay */}
            <div className="relative w-full overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] hover:border-white/[0.15] active:scale-[0.98] transition-all duration-300 min-h-[46px] flex items-center justify-center cursor-pointer group shadow-lg shadow-black/20">
              {/* Google Button Content */}
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
                </svg>
                <span className="text-white text-xs font-semibold tracking-wide group-hover:text-white/90 transition-colors">
                  Continue with Google
                </span>
              </div>

              {/* Invisible Google GSI Button Container Overlay */}
              <div
                id="google-signin-btn"
                className="absolute inset-0 w-full h-full opacity-[0.01] [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:absolute [&_iframe]:inset-0 cursor-pointer z-20"
              />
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
                      suppressHydrationWarning={true}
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
                    suppressHydrationWarning={true}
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
                    suppressHydrationWarning={true}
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
                      suppressHydrationWarning={true}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.02] focus:bg-white/[0.05] text-white text-xs placeholder-white/25 focus:border-[#5b73ff] focus:ring-1 focus:ring-[#5b73ff] transition-all outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Stay Signed In Checkbox */}
              {mode === "signin" && (
                <div className="flex items-center justify-between mt-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={staySignedIn}
                      onChange={(e) => setStaySignedIn(e.target.checked)}
                      suppressHydrationWarning={true}
                      className="w-3.5 h-3.5 rounded border-white/[0.08] bg-white/[0.02] text-[#5b73ff] focus:ring-0 focus:ring-offset-0 outline-none accent-[#5b73ff] cursor-pointer"
                    />
                    <span className="text-[11px] text-white/45 hover:text-white/60 transition-colors font-medium">
                      Stay signed in
                    </span>
                  </label>
                </div>
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={loading}
                suppressHydrationWarning={true}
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
                  <Link
                    href="/sign-up"
                    className="text-[#5b73ff] font-semibold hover:underline"
                  >
                    Sign Up
                  </Link>
                </span>
              ) : (
                <span className="text-white/35">
                  Already have an account?{" "}
                  <Link
                    href="/sign-in"
                    className="text-[#5b73ff] font-semibold hover:underline"
                  >
                    Sign In
                  </Link>
                </span>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
