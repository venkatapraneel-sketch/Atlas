"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  Sparkles,
  Zap,
  Shield,
  Send,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Target,
  Crown,
  ChevronDown,
} from "lucide-react";

/* ─────────────────────────────────────────────
   Animated counter — rolls from 0 to target
   ───────────────────────────────────────────── */
function AnimatedCounter({
  target,
  duration = 2000,
  delay = 0,
  suffix = "",
  isInfinity = false,
}: {
  target: number;
  duration?: number;
  delay?: number;
  suffix?: string;
  isInfinity?: boolean;
}) {
  const [count, setCount] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setStarted(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  useEffect(() => {
    if (!started || isInfinity) return;
    const startTime = Date.now();
    const step = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [started, target, duration, isInfinity]);

  if (isInfinity) {
    return (
      <motion.span
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: delay / 1000, duration: 0.6, ease: "backOut" }}
        className="text-4xl md:text-5xl font-display font-black"
      >
        ∞
      </motion.span>
    );
  }

  return (
    <span className="text-4xl md:text-5xl font-display font-black tabular-nums">
      {count}
      {suffix}
    </span>
  );
}

/* ─────────────────────────────────────────────
   CSS Confetti burst (lightweight, no library)
   Client-only to avoid hydration mismatch from Math.random()
   ───────────────────────────────────────────── */
function ConfettiBurst({ accent }: { accent: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const colors =
    accent === "indigo"
      ? ["#5b73ff", "#7c8bff", "#3d52e0", "#a0b0ff", "#00c781", "#ffffff"]
      : ["#00c781", "#5b73ff", "#00f79a", "#7c8bff", "#a78bfa", "#ffffff"];

  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 overflow-hidden">
      {Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * 360;
        const distance = 80 + Math.random() * 120;
        const size = 4 + Math.random() * 6;
        const color = colors[i % colors.length];
        const dx = Math.cos((angle * Math.PI) / 180) * distance;
        const dy = Math.sin((angle * Math.PI) / 180) * distance;
        const rotation = Math.random() * 720 - 360;

        return (
          <motion.div
            key={i}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
            animate={{
              x: dx,
              y: dy,
              opacity: 0,
              scale: 0,
              rotate: rotation,
            }}
            transition={{
              duration: 1.2 + Math.random() * 0.6,
              delay: 0.3 + Math.random() * 0.3,
              ease: "easeOut",
            }}
            className="absolute rounded-full"
            style={{
              width: size,
              height: size,
              backgroundColor: color,
              top: "50%",
              left: "50%",
            }}
          />
        );
      })}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Feature card component
   ───────────────────────────────────────────── */
function FeatureCard({
  icon: Icon,
  title,
  description,
  index,
  accentColor,
}: {
  icon: any;
  title: string;
  description: string;
  index: number;
  accentColor: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.6,
        delay: 1.2 + index * 0.15,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
      className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.03] backdrop-blur-xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500"
    >
      {/* Glow on hover */}
      <div
        className="absolute -top-12 -right-12 w-32 h-32 rounded-full blur-3xl opacity-0 group-hover:opacity-30 transition-opacity duration-700"
        style={{ backgroundColor: accentColor }}
      />

      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center mb-4 border"
        style={{
          backgroundColor: `${accentColor}10`,
          borderColor: `${accentColor}25`,
        }}
      >
        <Icon className="w-5 h-5" style={{ color: accentColor }} />
      </div>

      <h4 className="text-sm font-bold text-white mb-1.5 font-display tracking-tight">
        {title}
      </h4>
      <p className="text-[12px] text-white/40 leading-relaxed">{description}</p>
    </motion.div>
  );
}

/* ─────────────────────────────────────────────
   Stat block
   ───────────────────────────────────────────── */
function StatBlock({
  value,
  label,
  accentColor,
  delay,
  isInfinity = false,
  suffix = "",
}: {
  value: number;
  label: string;
  accentColor: string;
  delay: number;
  isInfinity?: boolean;
  suffix?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: delay / 1000, ease: "easeOut" }}
      className="flex flex-col items-center gap-1.5"
    >
      <div style={{ color: accentColor }}>
        <AnimatedCounter
          target={value}
          delay={delay}
          isInfinity={isInfinity}
          suffix={suffix}
        />
      </div>
      <span className="text-[10px] font-mono font-bold tracking-widest text-white/35 uppercase">
        {label}
      </span>
    </motion.div>
  );
}

/* ─────────────────────────────────────────────
   PRO TIER CONTENT
   ───────────────────────────────────────────── */
function ProWelcome({ billing }: { billing: string }) {
  const accent = "#5b73ff";
  const priceLabel =
    billing === "annual" ? "$12/mo · Billed $144/year" : "$19/mo · Billed monthly";

  return (
    <>
      {/* Ambient */}
      <div className="absolute top-[-15%] left-[20%] w-[500px] h-[500px] rounded-full bg-[#5b73ff]/8 blur-[150px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[15%] w-[400px] h-[400px] rounded-full bg-[#5b73ff]/5 blur-[120px] pointer-events-none" />

      {/* Confetti */}
      <ConfettiBurst accent="indigo" />

      {/* Logo pulse ring */}
      <motion.div
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: "backOut" }}
        className="relative mb-8"
      >
        {/* Outer ring pulse */}
        <motion.div
          animate={{ scale: [1, 1.6, 1.6], opacity: [0.4, 0, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
          className="absolute inset-0 w-20 h-20 rounded-full border-2 border-[#5b73ff]/40"
          style={{ margin: "auto" }}
        />
        <div className="w-20 h-20 rounded-full bg-[#5b73ff]/10 border border-[#5b73ff]/20 flex items-center justify-center backdrop-blur-sm">
          <svg
            className="w-10 h-10 drop-shadow-[0_0_20px_rgba(91,115,255,0.5)]"
            viewBox="0 0 100 100"
            fill="none"
          >
            <defs>
              <linearGradient id="pro-lg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#5b73ff" />
                <stop offset="100%" stopColor="#8fa0ff" />
              </linearGradient>
            </defs>
            <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#pro-lg)" />
            <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#pro-lg)" />
          </svg>
        </div>
      </motion.div>

      {/* Headline */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="text-center mb-2"
      >
        <h1 className="text-4xl md:text-5xl font-display font-black tracking-tight text-white">
          Welcome to Pro.
        </h1>
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.5, ease: "easeOut" }}
        className="text-base md:text-lg text-white/40 font-accent italic text-center mb-10 max-w-md"
      >
        The serious job search starts now.
      </motion.p>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.7 }}
        className="flex items-center gap-10 md:gap-16 mb-14"
      >
        <StatBlock value={100} label="Apps / month" accentColor={accent} delay={800} />
        <div className="w-px h-10 bg-white/[0.06]" />
        <StatBlock value={50} label="Matches / day" accentColor={accent} delay={1000} />
        <div className="w-px h-10 bg-white/[0.06]" />
        <StatBlock value={0} label="ATS checks" accentColor={accent} delay={1200} isInfinity suffix="" />
      </motion.div>

      {/* Feature cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-3xl mb-14">
        <FeatureCard
          icon={Send}
          title="One-Click Apply"
          description="Submit to Greenhouse, Lever, and Ashby with a single click. No more copy-pasting."
          index={0}
          accentColor={accent}
        />
        <FeatureCard
          icon={FileText}
          title="AI Cover Letters"
          description="Tailored for every role you save. Personalized, not template-filled."
          index={1}
          accentColor={accent}
        />
        <FeatureCard
          icon={Target}
          title="Full Pipeline Tracker"
          description="Real-time status updates across every stage. Applied → Interview → Offer."
          index={2}
          accentColor={accent}
        />
      </div>

      {/* Receipt */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8, duration: 0.5 }}
        className="mb-10"
      >
        <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-white/20 uppercase">
          PRO · {priceLabel}
        </span>
      </motion.div>

      {/* Action buttons */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2, duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-lg"
      >
        <Link
          href="/results"
          className="w-full sm:flex-1 py-3.5 rounded-xl bg-[#5b73ff] text-white font-semibold text-[13px] text-center hover:bg-[#485eff] active:scale-[0.97] transition-all shadow-[0_4px_20px_rgba(91,115,255,0.3)] hover:shadow-[0_4px_30px_rgba(91,115,255,0.45)]"
        >
          Start Matching <ArrowRight className="w-3.5 h-3.5 inline ml-1" />
        </Link>
        <Link
          href="/resume-builder"
          className="w-full sm:flex-1 py-3.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-white font-semibold text-[13px] text-center hover:bg-white/[0.1] hover:border-white/[0.14] active:scale-[0.97] transition-all"
        >
          Build Resume <ArrowRight className="w-3.5 h-3.5 inline ml-1" />
        </Link>
        <Link
          href="/dashboard"
          className="w-full sm:flex-1 py-3.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-white font-semibold text-[13px] text-center hover:bg-white/[0.1] hover:border-white/[0.14] active:scale-[0.97] transition-all"
        >
          Dashboard <LayoutDashboard className="w-3.5 h-3.5 inline ml-1" />
        </Link>
      </motion.div>
    </>
  );
}

/* ─────────────────────────────────────────────
   MAX TIER CONTENT
   ───────────────────────────────────────────── */
function MaxWelcome({ billing }: { billing: string }) {
  const accentPrimary = "#00c781";
  const accentSecondary = "#5b73ff";
  const priceLabel =
    billing === "annual" ? "$32/mo · Billed $384/year" : "$49/mo · Billed monthly";

  return (
    <>
      {/* Ambient — richer, more dramatic */}
      <div className="absolute top-[-20%] left-[10%] w-[600px] h-[600px] rounded-full bg-[#00c781]/6 blur-[160px] pointer-events-none" />
      <div className="absolute top-[-10%] right-[10%] w-[500px] h-[500px] rounded-full bg-[#5b73ff]/6 blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[-15%] left-[30%] w-[400px] h-[400px] rounded-full bg-[#a78bfa]/4 blur-[120px] pointer-events-none" />

      {/* Confetti */}
      <ConfettiBurst accent="emerald" />

      {/* Logo with double ring pulse */}
      <motion.div
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: "backOut" }}
        className="relative mb-8"
      >
        {/* Outer ring — emerald */}
        <motion.div
          animate={{ scale: [1, 1.8, 1.8], opacity: [0.3, 0, 0] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeOut" }}
          className="absolute inset-[-12px] rounded-full border-2 border-[#00c781]/30"
        />
        {/* Inner ring — indigo */}
        <motion.div
          animate={{ scale: [1, 1.5, 1.5], opacity: [0.4, 0, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeOut", delay: 0.3 }}
          className="absolute inset-[-4px] rounded-full border-2 border-[#5b73ff]/30"
        />
        <div className="w-22 h-22 md:w-24 md:h-24 rounded-full bg-gradient-to-br from-[#00c781]/15 to-[#5b73ff]/15 border border-[#00c781]/20 flex items-center justify-center backdrop-blur-sm relative"
          style={{ width: 88, height: 88 }}
        >
          <svg
            className="w-11 h-11 drop-shadow-[0_0_25px_rgba(0,199,129,0.4)]"
            viewBox="0 0 100 100"
            fill="none"
          >
            <defs>
              <linearGradient id="max-lg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00c781" />
                <stop offset="100%" stopColor="#5b73ff" />
              </linearGradient>
            </defs>
            <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#max-lg)" />
            <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#max-lg)" />
          </svg>
        </div>
      </motion.div>

      {/* Badge */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.2, duration: 0.5, ease: "backOut" }}
        className="mb-4"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#00c781]/15 to-[#5b73ff]/15 border border-[#00c781]/20 text-[10px] font-mono font-bold tracking-widest text-[#00c781] uppercase">
          <Crown className="w-3 h-3" />
          Most Popular Plan
        </span>
      </motion.div>

      {/* Headline with shimmer */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="text-center mb-2 relative"
      >
        <h1 className="text-4xl md:text-6xl font-display font-black tracking-tight bg-gradient-to-r from-[#00c781] via-white to-[#5b73ff] bg-clip-text text-transparent bg-[length:200%_100%] animate-[shimmer_3s_ease-in-out_infinite]">
          You&apos;re All In.
        </h1>
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.5, ease: "easeOut" }}
        className="text-base md:text-lg text-white/40 font-accent italic text-center mb-10 max-w-lg"
      >
        Unlimited firepower. Every advantage. No limits.
      </motion.p>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.7 }}
        className="flex items-center gap-10 md:gap-16 mb-14"
      >
        <StatBlock value={0} label="Applications" accentColor={accentPrimary} delay={800} isInfinity />
        <div className="w-px h-10 bg-white/[0.06]" />
        <StatBlock value={0} label="Resume versions" accentColor={accentPrimary} delay={1000} isInfinity />
        <div className="w-px h-10 bg-white/[0.06]" />
        <StatBlock value={0} label="ATS deep scans" accentColor={accentPrimary} delay={1200} isInfinity />
      </motion.div>

      {/* Feature cards — 4 for Max */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 w-full max-w-4xl mb-14">
        <FeatureCard
          icon={Zap}
          title="Unlimited Apply"
          description="Every platform. Every job board. Zero caps, zero limits."
          index={0}
          accentColor={accentPrimary}
        />
        <FeatureCard
          icon={Shield}
          title="AI Interview Prep"
          description="Company-specific Q&A coaching powered by deep research AI."
          index={1}
          accentColor={accentSecondary}
        />
        <FeatureCard
          icon={MessageSquare}
          title="LinkedIn Drafts"
          description="Recruiter outreach messages crafted for every target company."
          index={2}
          accentColor="#a78bfa"
        />
        <FeatureCard
          icon={Sparkles}
          title="Ultra Cover Letters"
          description="Deep-personalized for each role. Not template-filled — researched."
          index={3}
          accentColor={accentPrimary}
        />
      </div>

      {/* Receipt */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8, duration: 0.5 }}
        className="mb-10"
      >
        <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-white/20 uppercase">
          MAX · {priceLabel}
        </span>
      </motion.div>

      {/* Action buttons — gradient styled for Max */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2, duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-lg"
      >
        <Link
          href="/results"
          className="w-full sm:flex-1 py-3.5 rounded-xl bg-gradient-to-r from-[#00c781] to-[#5b73ff] text-white font-semibold text-[13px] text-center hover:opacity-90 active:scale-[0.97] transition-all shadow-[0_4px_20px_rgba(0,199,129,0.25)]"
        >
          Start Matching <ArrowRight className="w-3.5 h-3.5 inline ml-1" />
        </Link>
        <Link
          href="/resume-builder"
          className="w-full sm:flex-1 py-3.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-white font-semibold text-[13px] text-center hover:bg-white/[0.1] hover:border-white/[0.14] active:scale-[0.97] transition-all"
        >
          Build Resume <ArrowRight className="w-3.5 h-3.5 inline ml-1" />
        </Link>
        <Link
          href="/dashboard"
          className="w-full sm:flex-1 py-3.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-white font-semibold text-[13px] text-center hover:bg-white/[0.1] hover:border-white/[0.14] active:scale-[0.97] transition-all"
        >
          Dashboard <LayoutDashboard className="w-3.5 h-3.5 inline ml-1" />
        </Link>
      </motion.div>
    </>
  );
}

/* ═════════════════════════════════════════════
   MAIN PAGE EXPORT
   ═════════════════════════════════════════════ */
export default function WelcomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#050505] flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <svg className="animate-spin h-6 w-6 text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span className="text-xs text-white/40 font-mono">Loading your plan...</span>
          </div>
        </div>
      }
    >
      <WelcomePageContent />
    </Suspense>
  );
}

function WelcomePageContent() {
  const searchParams = useSearchParams();
  const plan = searchParams.get("plan") || "pro";
  const billing = searchParams.get("billing") || "monthly";

  const isPro = plan === "pro";
  const isMax = plan === "max";

  return (
    <div className="relative min-h-screen bg-[#050505] text-white overflow-hidden font-sans">
      {/* ── Header ── */}
      <header className="fixed top-0 left-0 w-full z-50 border-b border-white/[0.04] bg-[#050505]/80 backdrop-blur-2xl">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <svg className="w-7 h-7" viewBox="0 0 100 100" fill="none">
              <defs>
                <linearGradient id="wh-lg" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#5b73ff" />
                  <stop offset="100%" stopColor="#00c781" />
                </linearGradient>
              </defs>
              <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#wh-lg)" />
              <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#wh-lg)" />
            </svg>
            <span className="font-display font-bold text-base text-white tracking-tight">
              ATLAS
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span
              className="text-[9px] font-mono font-bold tracking-[0.15em] px-2.5 py-1 rounded-full border uppercase"
              style={{
                color: isPro ? "#5b73ff" : "#00c781",
                borderColor: isPro ? "#5b73ff30" : "#00c78130",
                backgroundColor: isPro ? "#5b73ff08" : "#00c78108",
              }}
            >
              {isPro ? "PRO" : "MAX"} Active
            </span>
          </div>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="relative flex flex-col items-center justify-center min-h-screen px-6 pt-20 pb-16">
        <AnimatePresence mode="wait">
          {isPro && <ProWelcome key="pro" billing={billing} />}
          {isMax && <MaxWelcome key="max" billing={billing} />}
        </AnimatePresence>
      </main>

      {/* ── Footer ── */}
      <footer className="absolute bottom-0 left-0 right-0 py-5 text-center text-[10px] font-mono text-white/15">
        ATLAS © {new Date().getFullYear()}
      </footer>
    </div>
  );
}
