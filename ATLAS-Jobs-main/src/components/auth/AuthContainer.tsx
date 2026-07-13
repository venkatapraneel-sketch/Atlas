"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSignIn, useSignUp } from "@clerk/nextjs";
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

interface AuthContainerProps {
  mode: "signin" | "signup";
}

export default function AuthContainer({ mode: initialMode }: AuthContainerProps) {
  const router = useRouter();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();

  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");

  // Verification state
  const [pendingVerification, setPendingVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationError, setVerificationError] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Sync mode state when initialMode changes
  useEffect(() => {
    setMode(initialMode);
    setError("");
    setSuccessMsg("");
  }, [initialMode]);

  // Google OAuth popup sign in/up
  const handleGoogleAuth = async () => {
    setError("");
    if (!signIn || !signUp) return;
    try {
      // Open a blank popup window first to prevent browser popup blockers
      const popup = window.open("about:blank", "Google Sign In", "width=600,height=800");
      if (!popup) {
        setError("Failed to open login popup. Please check your popup blocker settings.");
        return;
      }

      if (mode === "signin") {
        await signIn.sso({
          strategy: "oauth_google",
          redirectUrl: "/sso-callback",
          redirectCallbackUrl: "/sso-callback",
          popup,
        });
      } else {
        await signUp.sso({
          strategy: "oauth_google",
          redirectUrl: "/sso-callback",
          redirectCallbackUrl: "/sso-callback",
          popup,
        });
      }
    } catch (err: any) {
      setError(err.message || "Failed to initialize Google login.");
    }
  };

  // Email Sign In
  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setError("");
    setLoading(true);

    try {
      const result = await signIn.create({
        identifier: email,
        password: password,
      });

      if (result.error) {
        setError(result.error.message || "Failed to sign in. Please verify your credentials.");
        return;
      }

      if (signIn.status === "complete") {
        const finalizeResult = await signIn.finalize();
        if (finalizeResult.error) {
          setError(finalizeResult.error.message || "Failed to finalize session.");
          return;
        }
        setSuccessMsg("Logged in successfully!");
        setTimeout(() => router.push("/"), 800);
      } else {
        setError(`Sign in status: ${signIn.status}. Additional verification needed.`);
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred during sign in.");
    } finally {
      setLoading(false);
    }
  };

  // Email Sign Up
  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const result = await signUp.create({
        emailAddress: email,
        password: password,
        firstName: name,
      });

      if (result.error) {
        setError(result.error.message || "Failed to sign up.");
        return;
      }

      const codeResult = await signUp.verifications.sendEmailCode();
      if (codeResult.error) {
        setError(codeResult.error.message || "Failed to send verification code.");
        return;
      }

      setPendingVerification(true);
      setSuccessMsg("Verification code sent to your email!");
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred during sign up.");
    } finally {
      setLoading(false);
    }
  };

  // Verify email code
  const handleVerificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;
    setVerificationError("");
    setLoading(true);

    try {
      const result = await signUp.verifications.verifyEmailCode({
        code: verificationCode,
      });

      if (result.error) {
        setVerificationError(result.error.message || "Invalid verification code.");
        return;
      }

      if (signUp.status === "complete") {
        const finalizeResult = await signUp.finalize();
        if (finalizeResult.error) {
          setVerificationError(finalizeResult.error.message || "Failed to finalize session.");
          return;
        }
        setSuccessMsg("Email verified! Redirecting...");
        setTimeout(() => router.push("/"), 800);
      } else {
        setVerificationError(`Verification status: ${signUp.status}. Please check details.`);
      }
    } catch (err: any) {
      setVerificationError(err.message || "An unexpected error occurred during verification.");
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
          {!pendingVerification ? (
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

              {/* OAuth Google Button at Top */}
              <button
                onClick={handleGoogleAuth}
                type="button"
                className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-white text-xs font-semibold select-none active:scale-[0.98] transition-all cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                </svg>
                Continue with Google
              </button>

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
                      Sign Up & Verify <ArrowRight className="w-3.5 h-3.5" />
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
          ) : (
            // Email Verification flow
            <motion.div
              key="verification"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3 }}
              className="relative p-8 rounded-2xl border border-white/[0.08] bg-[#0c0c0e]/75 backdrop-blur-xl shadow-2xl overflow-hidden"
            >
              {/* Premium Glow effect */}
              <div className="absolute -top-12 -left-12 w-32 h-32 bg-[#5b73ff]/10 rounded-full blur-2xl pointer-events-none" />

              <button
                onClick={() => setPendingVerification(false)}
                className="absolute top-6 left-6 text-white/40 hover:text-white transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Title Header */}
              <div className="text-center mb-8 mt-4">
                <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-emerald-500/20 bg-emerald-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-emerald-400 mb-3">
                  <CheckCircle2 className="w-3 h-3" /> Email Verification
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  Enter Verification Code
                </h2>
                <p className="text-xs text-white/45 mt-1.5">
                  We've sent a 6-digit confirmation code to <span className="text-white/80 font-mono">{email}</span>.
                </p>
              </div>

              {verificationError && (
                <div className="mb-5 flex items-start gap-2.5 p-3 rounded-lg border border-red-500/20 bg-red-500/5 text-xs text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{verificationError}</span>
                </div>
              )}

              <form onSubmit={handleVerificationSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-white/40 text-center block">
                    6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    placeholder="123456"
                    className="w-full text-center py-4 rounded-xl border border-white/[0.08] bg-white/[0.02] focus:bg-white/[0.05] text-white text-lg tracking-[0.5em] font-mono focus:border-[#5b73ff] focus:ring-1 focus:ring-[#5b73ff] transition-all outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-[#00c781] to-[#00f79a] hover:opacity-95 active:scale-[0.98] text-white text-xs font-semibold transition-all select-none shadow-lg cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      Confirm & Get Started <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
