"use client";

import { useRef, useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence, useInView } from "motion/react";
import {
  ArrowRight,
  Check,
  X,
  Zap,
  ShieldCheck,
  CreditCard,
  Lock,
  ChevronDown,
  ArrowUpRight,
  Minus,
} from "lucide-react";
import ThemeToggle from "@/components/ui/ThemeToggle";
import FloatingDockDemo from "@/components/floating-dock-demo";
import { SmoothScrollProvider } from "@/components/ui/SmoothScrollProvider";

/* ─────────────────────────────────────────────
   Odometer-style rolling price display
   Each digit rolls independently via CSS transform.
   ───────────────────────────────────────────── */
function OdometerDigit({ digit, className = "" }: { digit: string; className?: string }) {
  // For non-numeric chars (like the $ sign), just render static
  if (!/\d/.test(digit)) {
    return <span className={`inline-block ${className}`}>{digit}</span>;
  }

  const n = parseInt(digit, 10);

  return (
    <span
      className={`inline-block overflow-hidden relative ${className}`}
      style={{ height: "1.25em", width: "0.62em" }}
    >
      <span
        className="inline-flex flex-col transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ 
          transform: `translateY(${-n * 10}%)`,
          height: "12.5em" // 10 items * 1.25em
        }}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
          <span
            key={d}
            className="flex items-center justify-center text-center select-none"
            style={{ height: "1.25em", lineHeight: "1" }}
            aria-hidden={d !== n}
          >
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

function OdometerPrice({
  value,
  className = "",
}: {
  value: number;
  className?: string;
}) {
  const chars = `$${value}`.split("");

  return (
    <span className={`inline-flex items-baseline font-display font-bold tracking-tight ${className}`}>
      {chars.map((ch, i) => (
        <OdometerDigit key={`pos-${i}-${chars.length}`} digit={ch} />
      ))}
    </span>
  );
}

/* ─────────────────────────────────────────────
   Company logos for the trust strip
   ───────────────────────────────────────────── */
const TRUST_LOGOS = [
  { src: "/logos/google-icon-logo-svgrepo-com.svg", alt: "Google", w: 24 },
  { src: "/logos/brandbird-Meta-logomark.svg", alt: "Meta", w: 28 },
  { src: "/logos/brandbird-Amazon-logomark.svg", alt: "Amazon", w: 26 },
  { src: "/logos/microsoft-5.svg", alt: "Microsoft", w: 24 },
  { src: "/logos/brandbird-Netflix-logotype.svg", alt: "Netflix", w: 56 },
  { src: "/logos/brandbird-GitHub-logomark.svg", alt: "GitHub", w: 24 },
  { src: "/logos/brandbird-Figma-logomark.svg", alt: "Figma", w: 20 },
  { src: "/logos/brandbird-Discord-logomark.svg", alt: "Discord", w: 26 },
  { src: "/logos/brandbird-OpenAI-logomark.svg", alt: "OpenAI", w: 24 },
  { src: "/logos/anthropic-1.svg", alt: "Anthropic", w: 22 },
  { src: "/logos/airbnb-2-logo-svgrepo-com.svg", alt: "Airbnb", w: 26 },
  { src: "/logos/brandbird-Cloudflare-logomark.svg", alt: "Cloudflare", w: 26 },
];

/* ─────────────────────────────────────────────
   Plan Data
   ───────────────────────────────────────────── */
interface PlanFeature {
  text: string;
  included: boolean;
  highlight?: boolean;
}

interface Plan {
  id: string;
  name: string;
  tagline: string;
  priceMonthly: number | null;
  priceAnnual: number | null;
  cta: string;
  featured: boolean;
  badge?: string;
  features: PlanFeature[];
}

const plans: Plan[] = [
  {
    id: "explorer",
    name: "Explorer",
    tagline: "See the machine at work.",
    priceMonthly: 0,
    priceAnnual: 0,
    cta: "Start free",
    featured: false,
    features: [
      { text: "10 applications / month", included: true },
      { text: "Top 20 job matches daily", included: true },
      { text: "ATS score — 3 checks/mo", included: true },
      { text: "1 resume profile", included: true },
      { text: "Basic application tracker", included: true },
      { text: "One-click ATS apply", included: false },
      { text: "Cover letter generation", included: false },
      { text: "Skill gap analysis", included: false },
      { text: "Interview prep", included: false },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For the serious job search.",
    priceMonthly: 19,
    priceAnnual: 12,
    cta: "Go Pro",
    featured: false,
    features: [
      { text: "100 applications / month", included: true },
      { text: "Top 50 ranked matches daily", included: true },
      { text: "ATS score — unlimited", included: true },
      { text: "3 resume profiles", included: true },
      { text: "One-click apply via Greenhouse, Lever, Ashby", included: true },
      { text: "AI cover letter per job", included: true },
      { text: "Skill gap analysis per role", included: true },
      { text: "Full application tracker", included: true },
      { text: "Interview prep & Q&A", included: false },
    ],
  },
  {
    id: "max",
    name: "Max",
    tagline: "Unlimited firepower. Land the offer.",
    priceMonthly: 49,
    priceAnnual: 32,
    cta: "Go Max",
    featured: true,
    badge: "Most popular",
    features: [
      { text: "Unlimited applications", included: true, highlight: true },
      { text: "Full ranked feed + real-time alerts", included: true },
      { text: "ATS score — unlimited + deep breakdown", included: true },
      { text: "Unlimited resume versions", included: true },
      { text: "One-click apply — all platforms", included: true },
      { text: "Ultra-personalized cover letters", included: true },
      { text: "Skill gap across all saved jobs", included: true },
      { text: "AI interview prep per company", included: true, highlight: true },
      { text: "LinkedIn recruiter message drafts", included: true },
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "For placement firms & universities.",
    priceMonthly: null,
    priceAnnual: null,
    cta: "Talk to us",
    featured: false,
    features: [
      { text: "Unlimited seats", included: true },
      { text: "White-label dashboard", included: true },
      { text: "Bulk resume ingestion", included: true },
      { text: "Placement analytics & reporting", included: true },
      { text: "Dedicated account manager", included: true },
      { text: "Custom ATS integrations", included: true },
      { text: "SLA + priority support", included: true },
      { text: "API access for custom builds", included: true },
      { text: "GDPR / data compliance pack", included: true },
    ],
  },
];

/* Comparison table data */
const comparisonRows: {
  label: string;
  explorer: string;
  pro: string;
  max: string;
  enterprise: string;
}[] = [
  { label: "Applications / month", explorer: "10", pro: "100", max: "Unlimited", enterprise: "Unlimited" },
  { label: "Daily job matches", explorer: "Top 20", pro: "Top 50", max: "Full feed + alerts", enterprise: "Full feed + alerts" },
  { label: "ATS score checks", explorer: "3 / month", pro: "Unlimited", max: "Unlimited + deep", enterprise: "Unlimited + deep" },
  { label: "Resume profiles", explorer: "1", pro: "3", max: "Unlimited", enterprise: "Unlimited" },
  { label: "One-click apply", explorer: "—", pro: "Greenhouse, Lever, Ashby", max: "All platforms", enterprise: "All + custom ATS" },
  { label: "Cover letters", explorer: "—", pro: "AI per job", max: "Ultra-personalized", enterprise: "Ultra-personalized" },
  { label: "Skill gap analysis", explorer: "—", pro: "Per role", max: "All saved jobs", enterprise: "All saved jobs" },
  { label: "Interview prep", explorer: "—", pro: "—", max: "AI per company", enterprise: "AI per company" },
  { label: "LinkedIn drafts", explorer: "—", pro: "—", max: "✓", enterprise: "✓" },
  { label: "White-label dashboard", explorer: "—", pro: "—", max: "—", enterprise: "✓" },
  { label: "API access", explorer: "—", pro: "—", max: "—", enterprise: "✓" },
  { label: "Dedicated manager", explorer: "—", pro: "—", max: "—", enterprise: "✓" },
];

const faqs = [
  {
    q: "Can I cancel anytime?",
    a: "Yes. One-click cancel from your billing page. You keep access until the end of the current cycle. No questions asked.",
  },
  {
    q: "How does one-click apply work?",
    a: "You upload your resume once. ATLAS maps your data directly into Greenhouse, Lever, and Ashby application forms. One click submits it. No copy-pasting, no filling out forms again.",
  },
  {
    q: "Is there a free trial?",
    a: "Every paid plan starts with a 7-day free trial. You won't be charged during the trial period, and you can cancel before it ends.",
  },
  {
    q: "What happens when I hit my application limit?",
    a: "Explorer and Pro have monthly caps. Once reached, you can upgrade instantly. Your data and history carry over seamlessly — nothing gets lost.",
  },
  {
    q: "What payment methods do you accept?",
    a: "Visa, Mastercard, Amex, Apple Pay, Google Pay, and PayPal. All payments are processed through PCI-compliant channels.",
  },
];

/* ─────────────────────────────────────────────
   Animated card wrapper — staggered entrance
   ───────────────────────────────────────────── */
function StaggerCard({ children, index }: { children: React.ReactNode; index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-60px" });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 32 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{
        duration: 0.6,
        delay: index * 0.1,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
    >
      {children}
    </motion.div>
  );
}

/* ─────────────────────────────────────────────
   Section reveal on scroll
   ───────────────────────────────────────────── */
function RevealSection({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: 40 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      {children}
    </motion.div>
  );
}

/* ─────────────────────────────────────────────
   Main page
   ───────────────────────────────────────────── */
export default function UpgradePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#fafafa] dark:bg-[#050505] flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-4">
          <svg className="animate-spin h-6 w-6 text-neutral-900 dark:text-white" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xs text-neutral-500 dark:text-white/40">Initializing checkout system...</span>
        </div>
      </div>
    }>
      <UpgradePageContent />
    </Suspense>
  );
}

function UpgradePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const status = searchParams.get("status");

  const [billing, setBilling] = useState<"monthly" | "annual">("annual");
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [step, setStep] = useState<"plans" | "checkout" | "success">("plans");
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // FAQ
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Monitor Stripe redirection status from query parameters
  useEffect(() => {
    if (status === "success") {
      // Redirect to the immersive welcome experience
      // (This path is a fallback — normally Stripe redirects directly to /upgrade/welcome)
      window.location.href = "/upgrade/welcome?plan=pro&billing=monthly";
    } else if (status === "cancelled") {
      setErrorMsg("Payment session was cancelled. You can retry whenever you are ready.");
      // Clean query parameters
      window.history.replaceState({}, "", "/upgrade");
      // Auto-hide the cancel message after 8 seconds
      const timer = setTimeout(() => setErrorMsg(""), 8000);
      return () => clearTimeout(timer);
    }
  }, [status]);

  const handleSelect = async (plan: Plan) => {
    if (plan.priceMonthly === 0) { 
      router.push("/dashboard"); 
      return; 
    }
    if (plan.priceMonthly === null) return; // Enterprise — talk to us

    setSelectedPlan(plan);
    setProcessing(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: plan.id,
          billing: billing,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to initialize Stripe checkout session");
      }

      if (data.url) {
        // Redirect to Stripe hosted checkout page
        window.location.href = data.url;
      } else {
        throw new Error("Invalid checkout response");
      }
    } catch (err: any) {
      console.error("Stripe Redirection Error:", err);
      setErrorMsg(err.message || "Failed to connect to payment gateway. Please try again.");
      setProcessing(false);
    }
  };

  const price = (plan: Plan) =>
    plan.priceMonthly === null ? null : billing === "monthly" ? plan.priceMonthly : plan.priceAnnual;

  return (
    <SmoothScrollProvider>
      <div className="relative min-h-screen bg-[#fafafa] dark:bg-[#050505] text-neutral-900 dark:text-neutral-100 transition-colors duration-500 font-sans">

        {/* ────── HEADER ────── */}
        <header className="fixed top-0 left-0 w-full z-50 border-b border-neutral-200/80 dark:border-white/[0.04] bg-white/80 dark:bg-[#050505]/80 backdrop-blur-2xl transition-colors duration-300">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between relative">
            <Link href="/" className="flex items-center gap-2.5 group">
              <svg className="w-7 h-7 group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none">
                <defs>
                  <linearGradient id="lg-u" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5b73ff" />
                    <stop offset="100%" stopColor="#00c781" />
                  </linearGradient>
                </defs>
                <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#lg-u)" />
                <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#lg-u)" />
                <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#lg-u)" />
              </svg>
              <span className="font-display font-bold text-base tracking-tight">ATLAS</span>
            </Link>
            <div className="hidden md:block absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-50">
              <FloatingDockDemo />
            </div>
            <ThemeToggle />
          </div>
        </header>

        <AnimatePresence mode="wait">
          {/* ═══════════════════════════════════════════════════════
              PLANS VIEW
             ═══════════════════════════════════════════════════════ */}
          {step === "plans" && (
            <motion.div
              key="plans-root"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
            >
              {/* ────── HERO ────── */}
              <section className="relative pt-16 overflow-hidden">
                {/* Background image — dark mode only */}
                <div className="absolute inset-0 z-0 opacity-0 dark:opacity-60 transition-opacity duration-700">
                  <Image
                    src="/upgrade-hero-bg.png"
                    alt=""
                    fill
                    className="object-cover object-center"
                    priority
                    quality={90}
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/30 via-transparent to-[#050505]" />
                </div>

                {/* Light mode ambient gradient */}
                <div className="absolute inset-0 z-0 dark:opacity-0 transition-opacity duration-700">
                  <div className="absolute top-0 left-1/4 w-[600px] h-[600px] rounded-full bg-blue-100/50 blur-[120px]" />
                  <div className="absolute top-20 right-1/4 w-[500px] h-[500px] rounded-full bg-indigo-100/40 blur-[100px]" />
                </div>

                <div className="relative z-10 max-w-4xl mx-auto px-6 pt-24 pb-16 text-center">
                  {/* Stat callout */}
                  <motion.p
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1, duration: 0.5 }}
                    className="text-[13px] text-neutral-500 dark:text-white/45 mb-8 leading-relaxed max-w-lg mx-auto"
                  >
                    The average job seeker sends <span className="text-neutral-900 dark:text-white font-semibold">400–750 applications</span> to land a single offer.
                    <br />ATLAS users average <span className="text-emerald-600 dark:text-emerald-400 font-semibold">8 seconds per application.</span>
                  </motion.p>

                  <motion.h1
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2, duration: 0.6 }}
                    className="font-display text-[clamp(2.4rem,6vw,4.5rem)] font-extrabold tracking-[-0.03em] leading-[1.05] mb-5"
                  >
                    Pick the plan<br className="hidden sm:block" /> that fits your search.
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35, duration: 0.5 }}
                    className="text-[15px] text-neutral-500 dark:text-white/40 max-w-md mx-auto leading-relaxed mb-10"
                  >
                    Start free. Upgrade when you need <span className="font-accent italic text-neutral-700 dark:text-white/55">more muscle.</span> Cancel anytime with one click.
                  </motion.p>

                  {/* Billing toggle */}
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.45, duration: 0.4 }}
                    className="inline-flex items-center gap-3 bg-white dark:bg-white/[0.04] border border-neutral-200 dark:border-white/[0.06] rounded-full px-1.5 py-1.5 select-none"
                  >
                    <button
                      onClick={() => setBilling("monthly")}
                      className={`px-5 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 cursor-pointer ${
                        billing === "monthly"
                          ? "bg-neutral-900 dark:bg-white text-white dark:text-black shadow-sm"
                          : "text-neutral-500 dark:text-white/40 hover:text-neutral-700 dark:hover:text-white/60"
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      onClick={() => setBilling("annual")}
                      className={`px-5 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${
                        billing === "annual"
                          ? "bg-neutral-900 dark:bg-white text-white dark:text-black shadow-sm"
                          : "text-neutral-500 dark:text-white/40 hover:text-neutral-700 dark:hover:text-white/60"
                      }`}
                    >
                      Annual
                      <span className="text-[10px] font-bold text-emerald-500 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 rounded-full leading-none">
                        −35%
                      </span>
                    </button>
                  </motion.div>

                  {errorMsg && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-6 max-w-md mx-auto p-3.5 rounded-xl border border-red-500/25 bg-red-500/10 text-red-500 text-xs text-center font-medium"
                    >
                      {errorMsg}
                    </motion.div>
                  )}
                </div>
              </section>

              {/* ────── LIVE TICKER ────── */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.55, duration: 0.5 }}
                className="relative z-10 max-w-[1120px] mx-auto px-5 mb-6 flex items-center justify-center"
              >
                <div className="inline-flex items-center gap-2 text-[12px] text-neutral-500 dark:text-white/35 font-medium">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span>
                    <span className="text-neutral-900 dark:text-white font-semibold">2,847</span> job seekers upgraded this month
                  </span>
                </div>
              </motion.div>

              {/* ────── PRICING CARDS ────── */}
              <section className="relative z-10 max-w-[1120px] mx-auto px-5 pb-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {plans.map((plan, i) => {
                    const p = price(plan);
                    return (
                      <StaggerCard key={plan.id} index={i}>
                        <div
                          className={`
                            group relative rounded-2xl p-5 flex flex-col h-full transition-all duration-300
                            ${plan.featured
                              ? "bg-white dark:bg-white/[0.06] border-[1.5px] border-neutral-900 dark:border-white/20 shadow-[0_8px_40px_-8px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_40px_-8px_rgba(91,115,255,0.1)]"
                              : "bg-white dark:bg-white/[0.03] border border-neutral-200 dark:border-white/[0.06] hover:border-neutral-300 dark:hover:border-white/[0.12] hover:shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_4px_24px_-4px_rgba(255,255,255,0.02)]"
                            }
                          `}
                          style={{ willChange: "transform, box-shadow" }}
                        >
                          {plan.badge && (
                            <div className="absolute -top-2.5 left-5 bg-neutral-900 dark:bg-white text-white dark:text-black text-[10px] font-bold tracking-wide px-3 py-[3px] rounded-full">
                              {plan.badge}
                            </div>
                          )}

                          {/* Name */}
                          <div className="mb-5 pt-1">
                            <h3 className="text-base font-display font-bold tracking-tight">{plan.name}</h3>
                            <p className="text-[12px] text-neutral-400 dark:text-white/30 mt-0.5">{plan.tagline}</p>
                          </div>

                          {/* Price — odometer rolling digits */}
                          <div className="mb-5">
                            {p === null ? (
                              <span className="text-[26px] font-display font-bold tracking-tight">Custom</span>
                            ) : (
                              <div className="flex items-baseline gap-1">
                                <OdometerPrice value={p} className="text-[26px]" />
                                <span className="text-[12px] text-neutral-400 dark:text-white/25">/mo</span>
                              </div>
                            )}
                            {billing === "annual" && plan.priceAnnual !== null && plan.priceAnnual > 0 && plan.priceMonthly !== null && plan.priceMonthly > 0 && (
                              <p className="text-[11px] text-neutral-400 dark:text-white/25 mt-1">
                                Billed ${plan.priceAnnual * 12}/year — save ${(plan.priceMonthly - plan.priceAnnual) * 12}
                              </p>
                            )}
                          </div>

                          {/* Divider */}
                          <div className="h-px bg-neutral-100 dark:bg-white/[0.04] mb-4" />

                          {/* Features */}
                          <ul className="space-y-2 flex-1 mb-5">
                            {plan.features.map((f, j) => (
                              <li key={j} className="flex items-start gap-2">
                                {f.included ? (
                                  <Check className="w-3.5 h-3.5 mt-[3px] flex-shrink-0 text-emerald-500" strokeWidth={2.5} />
                                ) : (
                                  <Minus className="w-3.5 h-3.5 mt-[3px] flex-shrink-0 text-neutral-200 dark:text-white/[0.08]" strokeWidth={2} />
                                )}
                                <span className={`text-[12.5px] leading-[1.5] ${
                                  f.included
                                    ? f.highlight
                                      ? "text-neutral-900 dark:text-white font-medium"
                                      : "text-neutral-600 dark:text-white/50"
                                    : "text-neutral-300 dark:text-white/[0.12]"
                                }`}>
                                  {f.text}
                                </span>
                              </li>
                            ))}
                          </ul>

                          {/* CTA */}
                          <button
                            onClick={() => handleSelect(plan)}
                            className={`
                              w-full py-2.5 rounded-xl text-[13px] font-semibold tracking-[-0.01em] cursor-pointer transition-all duration-200 active:scale-[0.97]
                              ${plan.featured
                                ? "bg-neutral-900 dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-100 shadow-sm"
                                : "bg-neutral-100 dark:bg-white/[0.04] text-neutral-700 dark:text-white/70 hover:bg-neutral-200 dark:hover:bg-white/[0.08] border border-neutral-200 dark:border-white/[0.06]"
                              }
                            `}
                          >
                            {plan.cta}
                            {plan.priceMonthly !== null && <ArrowUpRight className="w-3.5 h-3.5 inline ml-1 -mt-0.5" />}
                          </button>
                        </div>
                      </StaggerCard>
                    );
                  })}
                </div>

                <p className="text-center text-[11px] text-neutral-400 dark:text-white/20 mt-5">
                  No contracts. 7-day free trial on all paid plans. Cancel anytime.
                </p>
              </section>

              {/* ────── TRUST LOGOS STRIP ────── */}
              <RevealSection className="relative z-10 max-w-[900px] mx-auto px-5 pt-14 pb-4">
                <p className="text-center text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-400 dark:text-white/20 mb-5">
                  Trusted by job seekers who landed at
                </p>
                <div className="relative overflow-hidden" style={{ maskImage: "linear-gradient(to right, transparent, black 8%, black 92%, transparent)", WebkitMaskImage: "linear-gradient(to right, transparent, black 8%, black 92%, transparent)" }}>
                  <div className="flex animate-[marquee_40s_linear_infinite] hover:[animation-play-state:paused] w-max">
                    {/* Render logos twice for seamless loop */}
                    {[...TRUST_LOGOS, ...TRUST_LOGOS].map((logo, i) => (
                      <div
                        key={`${logo.alt}-${i}`}
                        className="flex items-center justify-center mx-6 opacity-30 dark:opacity-20 hover:opacity-60 dark:hover:opacity-40 transition-opacity duration-300 grayscale flex-shrink-0"
                      >
                        <Image
                          src={logo.src}
                          alt={logo.alt}
                          width={logo.w}
                          height={logo.w}
                          className="dark:invert"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </RevealSection>

              {/* ────── COMPARISON TABLE ────── */}
              <RevealSection className="relative z-10 max-w-[1120px] mx-auto px-5 pt-20 pb-8">
                <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-center mb-2">
                  Compare plans
                </h2>
                <p className="text-sm text-neutral-500 dark:text-white/35 text-center mb-10">
                  Everything side by side. No fine print.
                </p>

                <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px]">
                      <thead>
                        <tr className="border-b border-neutral-100 dark:border-white/[0.04]">
                          <th className="text-left py-4 px-5 text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-400 dark:text-white/25 w-[28%]">
                            Feature
                          </th>
                          {["Explorer", "Pro", "Max", "Enterprise"].map((name) => (
                            <th key={name} className="text-center py-4 px-3 text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-400 dark:text-white/25">
                              {name}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {comparisonRows.map((row, i) => (
                          <tr
                            key={i}
                            className="border-b border-neutral-50 dark:border-white/[0.02] last:border-0 hover:bg-neutral-50/50 dark:hover:bg-white/[0.01] transition-colors"
                          >
                            <td className="py-3 px-5 text-[13px] font-medium text-neutral-700 dark:text-white/60">
                              {row.label}
                            </td>
                            {([row.explorer, row.pro, row.max, row.enterprise] as string[]).map(
                              (val, j) => (
                                <td
                                  key={j}
                                  className={`text-center py-3 px-3 text-[12.5px] ${
                                    val === "—"
                                      ? "text-neutral-300 dark:text-white/[0.1]"
                                      : val === "✓"
                                      ? "text-emerald-500 font-semibold"
                                      : "text-neutral-600 dark:text-white/50"
                                  }`}
                                >
                                  {val === "—" ? <Minus className="w-3.5 h-3.5 mx-auto text-neutral-200 dark:text-white/[0.08]" /> : val}
                                </td>
                              )
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </RevealSection>

              {/* ────── FAQ ────── */}
              <RevealSection className="relative z-10 max-w-2xl mx-auto px-5 pt-20 pb-8">
                <h2 className="font-display text-2xl font-bold tracking-tight text-center mb-8">
                  Questions & answers
                </h2>

                <div className="space-y-2">
                  {faqs.map((faq, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-neutral-200 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] overflow-hidden transition-colors"
                    >
                      <button
                        onClick={() => setOpenFaq(openFaq === i ? null : i)}
                        className="w-full flex items-center justify-between p-4 text-[13px] font-semibold text-left text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
                      >
                        <span>{faq.q}</span>
                        <ChevronDown className={`w-4 h-4 text-neutral-400 flex-shrink-0 ml-4 transition-transform duration-300 ${openFaq === i ? "rotate-180" : ""}`} />
                      </button>
                      <AnimatePresence initial={false}>
                        {openFaq === i && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
                          >
                            <p className="px-4 pb-4 text-[13px] text-neutral-500 dark:text-white/35 leading-relaxed">
                              {faq.a}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>
              </RevealSection>

              {/* ────── FINAL CTA ────── */}
              <RevealSection className="relative z-10 max-w-lg mx-auto px-5 pt-16 pb-24 text-center">
                <h2 className="font-display text-xl md:text-2xl font-bold tracking-tight mb-3">
                  Ready to stop guessing?
                </h2>
                <p className="text-sm text-neutral-500 dark:text-white/35 mb-7">
                  Start free today. Upgrade when you need more.
                </p>
                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <button
                    onClick={() => router.push("/dashboard")}
                    className="px-7 py-2.5 rounded-xl text-[13px] font-semibold bg-neutral-100 dark:bg-white/[0.04] text-neutral-700 dark:text-white/70 hover:bg-neutral-200 dark:hover:bg-white/[0.08] border border-neutral-200 dark:border-white/[0.06] cursor-pointer transition-all active:scale-[0.97]"
                  >
                    Start free
                  </button>
                  <button
                    onClick={() => handleSelect(plans[2])}
                    className="px-7 py-2.5 rounded-xl text-[13px] font-semibold bg-neutral-900 dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-100 cursor-pointer transition-all active:scale-[0.97] shadow-sm"
                  >
                    Go Max <ArrowRight className="w-3.5 h-3.5 inline ml-1" />
                  </button>
                </div>
              </RevealSection>
            </motion.div>
          )}

          {/* ── Stripe Gateway Redirection Overlay ── */}
          {processing && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-md font-sans"
            >
              <div className="bg-white/85 dark:bg-[#0c0c0c]/90 border border-neutral-200 dark:border-white/[0.08] p-8 rounded-2xl shadow-2xl text-center max-w-sm w-full mx-5 space-y-4">
                <div className="flex justify-center">
                  <div className="relative flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full border-2 border-neutral-200 dark:border-neutral-800 border-t-indigo-500 dark:border-t-indigo-400 animate-spin" />
                    <Lock className="w-4 h-4 text-indigo-500 dark:text-indigo-400 absolute" />
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-800 dark:text-white tracking-tight">Directing to Stripe Secure Portal</h3>
                  <p className="text-[11px] text-neutral-500 dark:text-white/40 mt-1.5 leading-relaxed">
                    Connecting with Stripe Payment Gateway to complete your upgrade securely. Please do not refresh.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>

        {/* ────── FOOTER ────── */}
        <footer className="py-6 text-center text-[10px] font-mono text-neutral-400 dark:text-white/15 relative z-10">
          ATLAS © 2026
        </footer>
      </div>
    </SmoothScrollProvider>
  );
}
