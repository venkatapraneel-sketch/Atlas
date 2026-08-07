'use client'

import { useRef, useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useUser, UserButton } from "@/components/auth/custom-auth"
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { AICoreCanvas } from '@/components/three/AICoreCanvas'
import { SmoothScrollProvider } from '@/components/ui/SmoothScrollProvider'
import { ArrowRight, Sparkles, Upload, LayoutDashboard, ChevronDown, Check, Minus, ArrowUpRight, Zap } from 'lucide-react'
import { NoiseBackground } from '@/components/ui/noise-background'
import FloatingDockDemo from '@/components/floating-dock-demo'
import ThemeToggle from '@/components/ui/ThemeToggle'
import PixelBlast from '@/components/ui/PixelBlast'
import SplitText from '@/components/ui/SplitText'
import { motion, useInView } from 'motion/react'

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

function OdometerDigit({ digit, className = "" }: { digit: string; className?: string }) {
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
          height: "12.5em"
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

// Roll independent counters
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

function StaggerCard({ children, index }: { children: React.ReactNode; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.6,
        delay: index * 0.08,
        ease: [0.215, 0.61, 0.355, 1],
      }}
    >
      {children}
    </motion.div>
  );
}

// Register ScrollTrigger plugin
gsap.registerPlugin(ScrollTrigger)

export default function Home() {
  const router = useRouter()
  const { user, isSignedIn } = useUser()
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [scrollProgress, setScrollProgress] = useState(0)

  const [billing, setBilling] = useState<"monthly" | "annual">("annual");
  const [errorMsg, setErrorMsg] = useState("");
  const [processing, setProcessing] = useState(false);
  const [scrollY, setScrollY] = useState(0);

  // Track scroll position to fade out the scroll indicator
  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const price = (plan: Plan) =>
    plan.priceMonthly === null ? null : billing === "monthly" ? plan.priceMonthly : plan.priceAnnual;

  const handleSelect = async (plan: Plan) => {
    if (plan.priceMonthly === 0) { 
      router.push("/dashboard"); 
      return; 
    }
    if (plan.priceMonthly === null) {
      router.push("mailto:enterprise@atlas.io");
      return;
    }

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

  useGSAP(() => {
    if (!scrollContainerRef.current) return

    const sections = gsap.utils.toArray('.story-section')
    
    // Set initial states for all text blocks
    sections.forEach((sec: any, idx: number) => {
      const textBlock = sec.querySelector('.text-block')
      if (!textBlock) return
      if (idx === 0) {
        gsap.set(textBlock, { opacity: 1, y: 0 })
      } else {
        gsap.set(textBlock, { opacity: 0, y: 50 })
      }
    })

    // Single timeline for scroll animation matching the 3D particles transitions
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: scrollContainerRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.5,
        onUpdate: (self) => {
          setScrollProgress(self.progress * 4)
        },
      },
    })

    // Section 0 fades out
    const tb0 = (sections[0] as any)?.querySelector('.text-block')
    if (tb0) {
      tl.to(tb0, { opacity: 0, y: -50, ease: 'power1.inOut', duration: 0.5 }, 0.25)
    }

    // Section 1 fades in and out
    const tb1 = (sections[1] as any)?.querySelector('.text-block')
    if (tb1) {
      tl.to(tb1, { opacity: 1, y: 0, ease: 'power1.inOut', duration: 0.5 }, 0.25)
      tl.to(tb1, { opacity: 0, y: -50, ease: 'power1.inOut', duration: 0.5 }, 1.25)
    }

    // Section 2 fades in and out
    const tb2 = (sections[2] as any)?.querySelector('.text-block')
    if (tb2) {
      tl.to(tb2, { opacity: 1, y: 0, ease: 'power1.inOut', duration: 0.5 }, 1.25)
      tl.to(tb2, { opacity: 0, y: -50, ease: 'power1.inOut', duration: 0.5 }, 2.25)
    }

    // Section 3 fades in and out
    const tb3 = (sections[3] as any)?.querySelector('.text-block')
    if (tb3) {
      tl.to(tb3, { opacity: 1, y: 0, ease: 'power1.inOut', duration: 0.5 }, 2.25)
      tl.to(tb3, { opacity: 0, y: -50, ease: 'power1.inOut', duration: 0.5 }, 3.25)
    }

    // Section 4 fades in
    const tb4 = (sections[4] as any)?.querySelector('.text-block')
    if (tb4) {
      tl.to(tb4, { opacity: 1, y: 0, ease: 'power1.inOut', duration: 0.5 }, 3.25)
    }
  }, { scope: scrollContainerRef })

  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  
  useEffect(() => {
    const checkDark = () => {
      const isDark = document.documentElement.classList.contains('dark')
      setTheme(isDark ? 'dark' : 'light')
    }
    
    // Initial check
    checkDark()

    // Mutation observer for theme updates
    const observer = new MutationObserver(checkDark)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })

    return () => observer.disconnect()
  }, [])

  return (
    <SmoothScrollProvider>
      <div ref={scrollContainerRef} className="relative min-h-screen bg-transparent text-neutral-900 dark:text-white transition-colors duration-300">
        
        {/* ── 3D Canvas Background ── */}
        <AICoreCanvas scrollProgress={scrollProgress} />

        {/* ── PixelBlast Interactive Background ── */}
        <div className="fixed inset-0 -z-20 pointer-events-none w-full h-full opacity-65 dark:opacity-40 transition-opacity duration-300">
          <PixelBlast
            variant="circle"
            pixelSize={6}
            color={theme === 'dark' ? '#5b73ff' : '#818cf8'}
            patternScale={3}
            patternDensity={1.2}
            pixelSizeJitter={0.5}
            enableRipples={false}
            rippleSpeed={0.4}
            rippleThickness={0.12}
            rippleIntensityScale={1.5}
            liquid={false}
            liquidStrength={0.08}
            liquidRadius={1.2}
            liquidWobbleSpeed={4.5}
            speed={0.4}
            edgeFade={0.15}
            transparent={true}
          />
        </div>

        {/* ── Independent Floating Header ── */}
        <header className="fixed top-4 sm:top-6 left-0 w-full z-50 px-6 sm:px-10 pointer-events-none bg-transparent border-none">
          <div className="max-w-[1400px] mx-auto flex items-center justify-between relative">
            
            {/* Element 1: Logo (Top-Left) — Floating directly on page with generous breathing room */}
            <Link 
              href="/" 
              className="pointer-events-auto flex items-center gap-2.5 group select-none transition-transform duration-300 hover:scale-[1.02]"
            >
              <svg className="w-8 h-8 drop-shadow-[0_4px_12px_rgba(91,115,255,0.3)] group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5b73ff" />
                    <stop offset="100%" stopColor="#00c781" />
                  </linearGradient>
                </defs>
                <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#logo-grad)" />
                <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#logo-grad)" />
                <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#logo-grad)" />
              </svg>
              <span className="font-display font-extrabold text-lg sm:text-xl text-neutral-900 dark:text-white tracking-tight drop-shadow-sm transition-colors">
                ATLAS
              </span>
            </Link>

            {/* Element 2: Center Nav Icons — Compact Floating Glass Dock */}
            <div className="pointer-events-auto hidden lg:block absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2">
              <FloatingDockDemo />
            </div>

            {/* Element 3: Right Actions — Standalone items beside each other with NO outer enclosing shape */}
            <div className="pointer-events-auto flex items-center gap-3 sm:gap-4">
              <ThemeToggle />
              
              {isSignedIn ? (
                <>
                  <NoiseBackground
                    containerClassName="w-fit p-[1.5px] rounded-full bg-transparent dark:bg-transparent shadow-none dark:shadow-none hidden sm:block"
                    gradientColors={["#5b73ff", "#00c781", "#38bdf8"]}
                  >
                    <button
                      onClick={() => router.push('/upgrade')}
                      className="group flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold
                                 text-white bg-black/90 hover:bg-black cursor-pointer transition-all active:scale-[0.98] shadow-md"
                    >
                      Upgrade to Pro <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </NoiseBackground>

                  <div className="flex items-center gap-2">
                    <span className="hidden lg:inline-block text-xs font-mono font-bold text-neutral-500 dark:text-white/40 tracking-wider">
                      {user?.firstName || 'User'}
                    </span>
                    <UserButton
                      appearance={{
                        elements: {
                          avatarBox: 'w-8 h-8 border border-white/20 hover:scale-105 transition-transform duration-200 shadow-md',
                        },
                      }}
                    />
                  </div>
                </>
              ) : (
                <button
                  onClick={() => router.push('/sign-in')}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#5b73ff] hover:bg-[#4b63ef] text-white text-xs font-semibold transition-all cursor-pointer shadow-md shadow-indigo-500/20 active:scale-[0.98] select-none"
                >
                  Sign In <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

          </div>
        </header>

        {/* Mobile Floating Dock Navigation */}
        <div className="md:hidden fixed bottom-6 right-6 z-50">
          <FloatingDockDemo />
        </div>

        {/* ── Storytelling Sections ── */}

        {/* Phase 0: Intro (Sphere) */}
        <section className="story-section min-h-screen flex items-center px-4 sm:px-8 md:px-24 py-16 sm:py-0">
          <div className="text-block max-w-xl space-y-4 sm:space-y-6 pt-10 sm:pt-16">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#38bdf8] transition-colors">
              <Sparkles className="w-3.5 h-3.5" /> Introducing ATLAS
            </div>
            <h1 className="font-display text-3xl sm:text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.1] sm:leading-[1.05] text-neutral-900 dark:text-white transition-colors">
              <SplitText
                text="Meet the AI Opportunity Core."
                className="text-neutral-900 dark:text-white"
                delay={20}
                duration={0.7}
                ease="power3.out"
                splitType="chars"
                textAlign="left"
                tag="span"
              />
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-neutral-600 dark:text-white/45 leading-relaxed transition-colors">
              ATLAS maps your career dynamically. Not a static portfolio. Not a dry list of keywords.{' '}
              <span className="font-accent italic text-neutral-800 dark:text-white/70">A living, interactive constellation</span>{' '}
              of your skills and target markets.
            </p>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 pt-2 sm:pt-4">
              <button
                onClick={() => router.push('/results')}
                className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#5b73ff] hover:text-[#5b73ff]/80 transition-colors"
              >
                Ingest Resume <Upload className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* ── Cohesive Hero Scroll Indicator (bottom-center, synchronized ~1.8s timing) ── */}
        <div
          aria-hidden="true"
          style={{
            opacity: Math.max(0, 1 - scrollY / 140),
            pointerEvents: scrollY > 80 ? 'none' : 'auto',
            transition: 'opacity 0.25s ease-out',
          }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 select-none"
        >
          {/* Dimmed uppercase label with wide letter-spacing */}
          <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-neutral-500 dark:text-white/35 font-medium transition-colors animate-scroll-text">
            SCROLL
          </span>
          
          {/* Thin 1px vertical track with smooth top-to-bottom light drop */}
          <div className="w-[1px] h-9 relative overflow-hidden rounded-full bg-neutral-200 dark:bg-white/10">
            <div
              className="absolute inset-0 w-full h-full bg-gradient-to-b from-transparent via-[#5b73ff] to-transparent rounded-full animate-scroll-track"
            />
          </div>
          
          {/* Down arrow icon gently pulsing in sync */}
          <ChevronDown className="w-3.5 h-3.5 text-neutral-400 dark:text-white/40 animate-scroll-arrow" />
        </div>


        {/* Phase 1: Vortex Ingestion */}
        <section className="story-section min-h-screen flex items-center px-4 sm:px-8 md:px-24 justify-start sm:justify-end py-16 sm:py-0">
          <div className="text-block max-w-xl space-y-4 sm:space-y-6 text-left sm:text-right">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#5b73ff] transition-colors">
              01 · INGESTION
            </div>
            <h2 className="font-display text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white transition-colors">
              <SplitText
                text="Dissolve Your Profile."
                className="text-neutral-900 dark:text-white"
                delay={20}
                duration={0.7}
                ease="power3.out"
                splitType="chars"
                textAlign="left"
                tag="span"
              />
            </h2>
            <p className="text-xs sm:text-sm md:text-base text-neutral-600 dark:text-white/45 leading-relaxed sm:ml-auto max-w-md transition-colors">
              <SplitText
                text="Drop your PDF resume and watch the ATLAS Core swallow and dissolve your credentials. We extract the raw textual experience and prepare for synthesis."
                className="text-neutral-600 dark:text-white/45"
                delay={8}
                duration={0.55}
                ease="power3.out"
                splitType="words"
                textAlign="left"
                tag="span"
              />
            </p>
          </div>
        </section>

        {/* Phase 2: Skills Extraction */}
        <section className="story-section min-h-screen flex items-center px-4 sm:px-8 md:px-24 py-16 sm:py-0">
          <div className="text-block max-w-xl space-y-4 sm:space-y-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#a78bfa] transition-colors">
              02 · GRAPH SYNTHESIS
            </div>
            <h2 className="font-display text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white transition-colors">
              <SplitText
                text="Map the Skill Genome."
                className="text-neutral-900 dark:text-white"
                delay={20}
                duration={0.7}
                ease="power3.out"
                splitType="chars"
                textAlign="left"
                tag="span"
              />
            </h2>
            <p className="text-xs sm:text-sm md:text-base text-neutral-600 dark:text-white/45 leading-relaxed max-w-md transition-colors">
              <SplitText
                text="Particles explode into clusters representing your specific languages, frameworks, developer tools, and cloud skills. See your professional identity mapped visually."
                className="text-neutral-600 dark:text-white/45"
                delay={8}
                duration={0.55}
                ease="power3.out"
                splitType="words"
                textAlign="left"
                tag="span"
              />
            </p>
          </div>
        </section>

        {/* Phase 3: Job Mapping */}
        <section className="story-section min-h-screen flex items-center px-4 sm:px-8 md:px-24 justify-start sm:justify-end py-16 sm:py-0">
          <div className="text-block max-w-xl space-y-4 sm:space-y-6 text-left sm:text-right">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#00c781] transition-colors">
              03 · MARKET ALIGNMENT
            </div>
            <h2 className="font-display text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white transition-colors">
              <SplitText
                text="Connect to Targets."
                className="text-neutral-900 dark:text-white"
                delay={20}
                duration={0.7}
                ease="power3.out"
                splitType="chars"
                textAlign="left"
                tag="span"
              />
            </h2>
            <p className="text-xs sm:text-sm md:text-base text-neutral-600 dark:text-white/45 leading-relaxed sm:ml-auto max-w-md transition-colors">
              <SplitText
                text="Your skill nodes link directly to active openings across FAANG, Unicorns, and startup hubs. Evaluate match ratings, difficulty ratings, and skill gaps dynamically."
                className="text-neutral-600 dark:text-white/45"
                delay={8}
                duration={0.55}
                ease="power3.out"
                splitType="words"
                textAlign="left"
                tag="span"
              />
            </p>
          </div>
        </section>

        {/* Phase 4: Pipeline tracker */}
        <section className="story-section min-h-screen flex items-center px-4 sm:px-8 md:px-24 py-16 sm:py-0">
          <div className="text-block max-w-xl space-y-6 sm:space-y-8">
            <div className="space-y-3 sm:space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#ff4545] transition-colors">
                04 · PIPELINE CONTROL
              </div>
              <h2 className="font-display text-3xl sm:text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.1] sm:leading-[1.05] text-neutral-900 dark:text-white transition-colors">
                <SplitText
                  text="Propel Your Pipeline."
                  className="text-neutral-900 dark:text-white"
                  delay={20}
                  duration={0.7}
                  ease="power3.out"
                  splitType="chars"
                  textAlign="left"
                  tag="span"
                />
              </h2>
              <p className="text-xs sm:text-sm md:text-base text-neutral-600 dark:text-white/45 leading-relaxed max-w-md transition-colors">
                <SplitText
                  text="One-click ATS-tailored cover letter generations, custom question answers, and an automated drag-and-drop kanban pipeline tracker."
                  className="text-neutral-600 dark:text-white/45"
                  delay={8}
                  duration={0.55}
                  ease="power3.out"
                  splitType="words"
                  textAlign="left"
                  tag="span"
                />
              </p>
            </div>
            <div className="pt-2">
              <NoiseBackground
                containerClassName="w-fit p-[1.5px] rounded-xl bg-transparent dark:bg-transparent shadow-none dark:shadow-none"
                gradientColors={["#5b73ff", "#00c781", "#38bdf8"]}
              >
                <button
                  onClick={() => router.push('/results')}
                  className="group inline-flex items-center gap-2.5 px-5 sm:px-6 py-3 sm:py-3.5 rounded-[10px] text-xs font-semibold
                             text-white bg-black/95 hover:bg-black/85 cursor-pointer transition-all active:scale-[0.98]"
                >
                  Launch ATLAS Dashboard
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
              </NoiseBackground>
            </div>
          </div>
        </section>

      </div>

      {/* ── 05 · Pricing & Upgrades Section ── */}
      {/* OUTSIDE scrollContainerRef so GSAP scroll timeline is untouched */}
      <section className="relative min-h-screen py-24 flex flex-col items-center justify-center bg-[#050505] overflow-hidden z-10">
        {/* Ambient Glows */}
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] rounded-full bg-blue-950/10 blur-[130px] pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] rounded-full bg-indigo-950/10 blur-[120px] pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto px-6 text-center mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-emerald-500 mb-6">
            <Zap className="w-3.5 h-3.5 fill-emerald-500/20 animate-pulse" /> Membership Upgrade
          </div>
          
          <h2 className="font-display text-4xl md:text-6xl font-extrabold tracking-tight leading-none text-white mb-5">
            Pick your plan.
          </h2>
          
          <p className="text-sm md:text-base text-white/40 max-w-md mx-auto leading-relaxed mb-8">
            Start free. Upgrade when you need <span className="font-accent italic text-white/55">more muscle.</span> Cancel anytime with one click.
          </p>

          {/* Billing Toggle */}
          <div className="inline-flex items-center gap-3 bg-white/[0.04] border border-white/[0.06] rounded-full px-1.5 py-1.5 select-none">
            <button
              onClick={() => setBilling("monthly")}
              className={`px-5 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 cursor-pointer ${
                billing === "monthly"
                  ? "bg-white text-black shadow-sm"
                  : "text-white/40 hover:text-white/60"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBilling("annual")}
              className={`px-5 py-1.5 rounded-full text-[13px] font-medium transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${
                billing === "annual"
                  ? "bg-white text-black shadow-sm"
                  : "text-white/40 hover:text-white/60"
              }`}
            >
              Annual
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-full leading-none font-sans">
                −35%
              </span>
            </button>
          </div>

          {errorMsg && (
            <div className="mt-6 max-w-md mx-auto p-3.5 rounded-xl border border-red-500/25 bg-red-500/10 text-red-500 text-xs text-center font-medium">
              {errorMsg}
            </div>
          )}
        </div>

        {/* ────── PRICING CARDS ────── */}
        <div className="relative z-10 max-w-[1120px] mx-auto px-5 w-full">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((plan, i) => {
              const p = price(plan);
              return (
                <StaggerCard key={plan.id} index={i}>
                  <div
                    className={`
                      group relative rounded-2xl p-5 flex flex-col h-full transition-all duration-300 text-left
                      ${plan.featured
                        ? "bg-neutral-900/60 border-[1.5px] border-white/20 shadow-[0_8px_40px_-8px_rgba(91,115,255,0.1)]"
                        : "bg-white/[0.02] border border-white/[0.04] hover:border-white/[0.1] hover:shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)]"
                      }
                    `}
                  >
                    {plan.badge && (
                      <div className="absolute -top-2.5 left-5 bg-white text-black text-[10px] font-bold tracking-wide px-3 py-[3px] rounded-full font-sans">
                        {plan.badge}
                      </div>
                    )}

                    {/* Name */}
                    <div className="mb-5 pt-1">
                      <h3 className="text-base font-display font-bold tracking-tight text-white">{plan.name}</h3>
                      <p className="text-[12px] text-white/30 mt-0.5">{plan.tagline}</p>
                    </div>

                    {/* Price */}
                    <div className="mb-5 font-sans">
                      {p === null ? (
                        <span className="text-[26px] font-display font-bold tracking-tight text-white">Custom</span>
                      ) : (
                        <div className="flex items-baseline gap-1">
                          <OdometerPrice value={p} className="text-[26px] text-white" />
                          <span className="text-[12px] text-white/25 font-sans">/mo</span>
                        </div>
                      )}
                      {billing === "annual" && plan.priceAnnual !== null && plan.priceAnnual > 0 && plan.priceMonthly !== null && plan.priceMonthly > 0 && (
                        <p className="text-[11px] text-white/25 mt-1 font-sans">
                          Billed ${plan.priceAnnual * 12}/year — save ${(plan.priceMonthly - plan.priceAnnual) * 12}
                        </p>
                      )}
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-white/[0.04] mb-4" />

                    {/* Features */}
                    <ul className="space-y-2 flex-1 mb-5">
                      {plan.features.map((f, j) => (
                        <li key={j} className="flex items-start gap-2">
                          {f.included ? (
                            <Check className="w-3.5 h-3.5 mt-[3px] flex-shrink-0 text-emerald-500" strokeWidth={2.5} />
                          ) : (
                            <Minus className="w-3.5 h-3.5 mt-[3px] flex-shrink-0 text-white/[0.08]" strokeWidth={2} />
                          )}
                          <span className={`text-[12.5px] leading-[1.5] ${
                            f.included
                              ? f.highlight
                                ? "text-white font-medium"
                                : "text-white/50"
                              : "text-white/[0.12]"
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
                          ? "bg-white text-black hover:bg-neutral-100 shadow-sm"
                          : "bg-white/[0.04] text-white/70 hover:bg-white/[0.08] border border-white/[0.06]"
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

          <p className="text-center text-[11px] text-white/20 mt-8 font-sans">
            No contracts. 7-day free trial on all paid plans. Cancel anytime.
          </p>
        </div>
      </section>

    </SmoothScrollProvider>
  )
}
