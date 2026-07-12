"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion, AnimatePresence } from "motion/react";

gsap.registerPlugin(ScrollTrigger);
import { 
  ArrowRight, 
  Sparkles, 
  Upload, 
  CheckCircle2, 
  RefreshCw, 
  FileText, 
  MessageSquare, 
  Kanban,
  Zap,
  Terminal,
  Check,
  MousePointerClick,
  ChevronDown,
  Play,
  Database,
  ShieldCheck,
  BarChart3,
  Mail,
  Sliders,
  Award,
  Compass,
  Download,
  Search,
  ExternalLink,
  Briefcase
} from "lucide-react";
import { SmoothScrollProvider } from "@/components/ui/SmoothScrollProvider";
import { NoiseBackground } from "@/components/ui/noise-background";
import FloatingDockDemo from "@/components/floating-dock-demo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import Footer from "@/components/ui/Footer";

import AnnotationText from "@/components/ui/AnnotationText";
import LogoLoop from "@/components/ui/LogoLoop";
// Brand logos for LogoLoop animation — 15 high-profile companies using SVGs in public directory
const brandLogos = [
  { src: "/logos/google-icon-logo-svgrepo-com.svg", alt: "Google", title: "Google" },
  { src: "/logos/microsoft-5.svg", alt: "Microsoft", title: "Microsoft" },
  { src: "/logos/brandbird-Meta-logomark.svg", alt: "Meta", title: "Meta" },
  { src: "/logos/brandbird-Amazon-logomark.svg", alt: "Amazon", title: "Amazon", className: "logo-is-black" },
  { src: "/logos/brandbird-Netflix-logotype.svg", alt: "Netflix", title: "Netflix" },
  { src: "/logos/brandbird-OpenAI-logomark.svg", alt: "OpenAI", title: "OpenAI", className: "logo-is-black" },
  { src: "/logos/anthropic-1.svg", alt: "Anthropic", title: "Anthropic", className: "logo-is-black" },
  { src: "/logos/brandbird-Cloudflare-logomark.svg", alt: "Cloudflare", title: "Cloudflare" },
  { src: "/logos/brandbird-Figma-logomark.svg", alt: "Figma", title: "Figma" },
  { src: "/logos/brandbird-GitHub-logomark.svg", alt: "GitHub", title: "GitHub", className: "logo-is-black" },
  { src: "/logos/brandbird-Discord-logomark.svg", alt: "Discord", title: "Discord" },
  { src: "/logos/brandbird-Canva-logomark.svg", alt: "Canva", title: "Canva" },
  { src: "/logos/airbnb-2-logo-svgrepo-com.svg", alt: "Airbnb", title: "Airbnb" },
  { src: "/logos/facebook-icon-logo-svgrepo-com.svg", alt: "Facebook", title: "Facebook" },
  { src: "/logos/brandbird-Reddit-logomark.svg", alt: "Reddit", title: "Reddit" },
];

// Mock job list for live feed
const mockJobs = [
  { 
    company: "OpenAI", 
    role: "Software Engineer - Core Alignment", 
    time: "Just now", 
    color: "#00c781",
    location: "San Francisco, CA",
    details: "Scaling training infrastructure, optimizing PyTorch tensor grids, and improving RLHF alignment speed." 
  },
  { 
    company: "Stripe", 
    role: "Senior Software Engineer - Ledger API", 
    time: "3m ago", 
    color: "#5b73ff",
    location: "South San Francisco, CA (Remote)",
    details: "Developing high-throughput database systems, ledger APIs, and Ruby microservice architectures." 
  },
  { 
    company: "SpaceX", 
    role: "Flight Software Engineer - Falcon Telemetry", 
    time: "12m ago", 
    color: "#ff4545",
    location: "Hawthorne, CA",
    details: "Programming embedded low-level real-time C++ loops for Starshield rocket navigation attitude controls." 
  },
  { 
    company: "Google", 
    role: "Software Engineer - V8 Engine Core", 
    time: "28m ago", 
    color: "#38bdf8",
    location: "Mountain View, CA",
    details: "Improving JS engine memory footprint, compiling WebAssembly optimizations, and tuning rendering pipelines." 
  },
  { 
    company: "Nvidia", 
    role: "CUDA Software Engineer - Tensor Compiler", 
    time: "44m ago", 
    color: "#76b900",
    location: "Santa Clara, CA",
    details: "Building high-performance compiler tools for deep learning model kernel routing on Hopper GPUs." 
  },
];

export default function HowItWorks() {
  const router = useRouter();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    // Select all the 10 mockup sections by ID
    const sectionIds = [
      '#live-refresh',
      '#ai-matcher',
      '#robot-apply',
      '#cover-letters',
      '#qa-generator',
      '#resume-shiny',
      '#interview-coach',
      '#career-map',
      '#email-alerts',
      '#adventure-tracker'
    ];

    sectionIds.forEach((id) => {
      const sec = document.querySelector(id);
      if (!sec) return;

      const textColumn = sec.querySelector('.lg\\:col-span-5');
      const mockup = sec.querySelector('.lg\\:col-span-7');

      if (!textColumn) return;

      const badge = textColumn.querySelector('.inline-flex');
      const heading = textColumn.querySelector('h2');
      const paragraph = textColumn.querySelector('p, div.text-sm');
      const bullets = textColumn.querySelector('ul');

      // Set initial states for elements to enable smooth entering transition
      if (badge) gsap.set(badge, { opacity: 0, y: 15 });
      if (heading) gsap.set(heading, { opacity: 0, filter: 'blur(8px)', y: 25 });
      if (paragraph) gsap.set(paragraph, { opacity: 0, y: 15 });
      if (bullets) gsap.set(bullets, { opacity: 0, y: 15 });
      if (mockup) gsap.set(mockup, { opacity: 0, scale: 0.96, y: 35 });

      // Create a timeline scrubbed to scroll position
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sec,
          start: 'top 85%',   // starts when top of section enters 85% down viewport
          end: 'top 40%',     // fully active when top of section reaches 40% down viewport
          scrub: 1.2,         // smooth scrub lag
        }
      });

      // Build sequential reveal animations linked to scroll
      if (badge) tl.to(badge, { opacity: 1, y: 0, ease: 'power2.out', duration: 0.3 }, 0);
      if (heading) tl.to(heading, { opacity: 1, filter: 'blur(0px)', y: 0, ease: 'power2.out', duration: 0.5 }, 0.1);
      if (mockup) tl.to(mockup, { opacity: 1, scale: 1, y: 0, ease: 'power2.out', duration: 0.8 }, 0.15);
      if (paragraph) tl.to(paragraph, { opacity: 1, y: 0, ease: 'power2.out', duration: 0.4 }, 0.35);
      if (bullets) tl.to(bullets, { opacity: 1, y: 0, ease: 'power2.out', duration: 0.4 }, 0.45);
    });
  }, { scope: scrollContainerRef });

  // 1. Job refresh countdown
  const [timeLeft, setTimeLeft] = useState({ h: 3, m: 59, s: 54 });
  
  // 2. Score animator
  const [atsScore, setAtsScore] = useState(48);
  const [atsHovered, setAtsHovered] = useState(false);

  // Search query & visible jobs typing simulator (Feature 1)
  const [searchQuery, setSearchQuery] = useState("");
  const [detectiveJobsVisible, setDetectiveJobsVisible] = useState(0);

  // 3. Auto-Apply logs sequence loop
  const [applyStep, setApplyStep] = useState(0);
  const [selectedAts, setSelectedAts] = useState<"Greenhouse" | "Lever" | "Ashby">("Greenhouse");

  // 4. Cover Letter typing overlay
  const [selectedJob, setSelectedJob] = useState<"SpaceX" | "Stripe">("SpaceX");
  const [selectedTone, setSelectedTone] = useState<"Technical" | "Creative">("Technical");
  const [typedLetter, setTypedLetter] = useState("");

  // 5. AI Q&A Generator states
  const [selectedQ, setSelectedQ] = useState<"threads" | "db" | "scaling">("threads");

  // 6. Resume Shiny-Maker states
  const [improverTab, setImproverTab] = useState<"diff" | "pdf">("diff");
  const [pdfGenerating, setPdfGenerating] = useState(false);

  // 7. AI Interview chat loop
  const [interviewMsg, setInterviewMsg] = useState(0);

  // 8. Map Maker Career Engine states
  const [activeWeek, setActiveWeek] = useState(1);

  // 10. Kanban animation loop
  const [kanbanCol, setKanbanCol] = useState(0);

  // FAQ accordion states
  const [faqOpen, setFaqOpen] = useState<Record<number, boolean>>({ 0: true });

  // Search typing and notification popping loop (Feature 1)
  useEffect(() => {
    let isMounted = true;
    const textToType = "Software Engineer";
    let typeIndex = 0;
    let typeTimer: NodeJS.Timeout;
    let popTimer: NodeJS.Timeout;
    let cycleTimer: NodeJS.Timeout;

    const startCycle = () => {
      if (!isMounted) return;
      setSearchQuery("");
      setDetectiveJobsVisible(0);
      typeIndex = 0;

      const typeNextChar = () => {
        if (!isMounted) return;
        if (typeIndex < textToType.length) {
          const charToAppend = textToType.charAt(typeIndex);
          setSearchQuery((prev) => prev + charToAppend);
          typeIndex++;
          typeTimer = setTimeout(typeNextChar, 100);
        } else {
          popTimer = setTimeout(startPoppingJobs, 600);
        }
      };

      typeTimer = setTimeout(typeNextChar, 800);
    };

    const startPoppingJobs = () => {
      if (!isMounted) return;
      let currentJobsCount = 0;
      const popNextJob = () => {
        if (!isMounted) return;
        if (currentJobsCount < 5) {
          currentJobsCount++;
          setDetectiveJobsVisible(currentJobsCount);
          popTimer = setTimeout(popNextJob, 500);
        } else {
          cycleTimer = setTimeout(startCycle, 5000);
        }
      };
      popNextJob();
    };

    startCycle();

    return () => {
      isMounted = false;
      clearTimeout(typeTimer);
      clearTimeout(popTimer);
      clearTimeout(cycleTimer);
    };
  }, []);

  // 1. Live refresh countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.s > 0) return { ...prev, s: prev.s - 1 };
        if (prev.m > 0) return { h: prev.h, m: prev.m - 1, s: 59 };
        if (prev.h > 0) return { h: prev.h - 1, m: 59, s: 59 };
        return { h: 3, m: 59, s: 59 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 2. Score animator
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (atsHovered) {
      interval = setInterval(() => {
        setAtsScore((prev) => (prev < 98 ? prev + 1 : 98));
      }, 20);
    } else {
      interval = setInterval(() => {
        setAtsScore((prev) => (prev > 48 ? prev - 2 : 48));
      }, 15);
    }
    return () => clearInterval(interval);
  }, [atsHovered]);

  // 3. Apply logs sequence loop
  useEffect(() => {
    const logInterval = setInterval(() => {
      setApplyStep((prev) => (prev + 1) % 4);
    }, 2500);
    return () => clearInterval(logInterval);
  }, []);

  // 4. Live typing overlay
  useEffect(() => {
    let index = 0;
    const templates = {
      SpaceX: {
        Technical: "Dear SpaceX Flight Software Team,\n\nI am writing to express my strong interest in the Flight Software Lead role. With my background in high-performance C++ and embedded real-time safety critical kernels, I am excited to help optimize flight control computers and telemetry pipelines.",
        Creative: "Dear SpaceX Flight Software Team,\n\nI have always believed that engineering is a creative pursuit, and there is no grander canvas than space exploration. I want to bring my passion for system performance and software architecture to your flight software projects."
      },
      Stripe: {
        Technical: "Dear Stripe Engineering Team,\n\nI am writing regarding the Staff Frontend Developer position. Having spent years building scalable web infrastructure, handling high-throughput webhooks, and crafting low-latency financial dashboards, I am eager to join your core dashboard team.",
        Creative: "Dear Stripe Engineering Team,\n\nStripe has set the gold standard for developer experience and design polish. I am inspired by your aesthetic design system and would love to contribute my frontend engineering skills to build the future of global commerce."
      }
    };
    const letterTemplate = templates[selectedJob][selectedTone];
    setTypedLetter("");
    
    const typing = setInterval(() => {
      if (index < letterTemplate.length) {
        const charToAppend = letterTemplate.charAt(index);
        setTypedLetter((prev) => prev + charToAppend);
        index++;
      } else {
        index = 0;
        setTypedLetter("");
      }
    }, 40);

    return () => clearInterval(typing);
  }, [selectedJob, selectedTone]);

  // 7. Mock Interview message cycle
  useEffect(() => {
    const chatInterval = setInterval(() => {
      setInterviewMsg((prev) => (prev + 1) % 3);
    }, 4500);
    return () => clearInterval(chatInterval);
  }, []);

  // 10. Kanban animation loop
  useEffect(() => {
    const kanbanInterval = setInterval(() => {
      setKanbanCol((prev) => (prev + 1) % 3);
    }, 3000);
    return () => clearInterval(kanbanInterval);
  }, []);

  const formatTime = (t: { h: number; m: number; s: number }) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(t.h)}h ${pad(t.m)}m ${pad(t.s)}s`;
  };

  const toggleFaq = (index: number) => {
    setFaqOpen((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const handlePdfTrigger = () => {
    setPdfGenerating(true);
    setTimeout(() => setPdfGenerating(false), 2000);
  };

  // Helper macro to render browser frame top bar (macOS style dots)
  const renderBrowserHeader = (title: string, rightContent?: React.ReactNode) => (
    <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-50/80 dark:bg-neutral-900/40 backdrop-blur-sm select-none">
      <div className="flex items-center gap-1.5">
        <div className="w-3 h-3 rounded-full bg-red-400" />
        <div className="w-3 h-3 rounded-full bg-yellow-400" />
        <div className="w-3 h-3 rounded-full bg-green-400" />
      </div>
      <span className="text-[10px] font-mono font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-widest">{title}</span>
      <div className="flex items-center gap-2 text-[10px] font-mono text-neutral-400">
        {rightContent}
      </div>
    </div>
  );

  return (
    <SmoothScrollProvider>
      <div ref={scrollContainerRef} className="relative min-h-screen bg-white dark:bg-[#0a0a0a] text-neutral-900 dark:text-white transition-colors duration-700 ease-in-out">
        
        {/* SVG filter for organic liquid glass displacement */}
        <svg className="hidden" style={{ display: 'none' }}>
          <defs>
            <filter id="displacementFilter">
              <feTurbulence type="turbulence" baseFrequency="0.015" numOctaves="2" result="turbulence" />
              <feDisplacementMap in="SourceGraphic" in2="turbulence" scale="12" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
        </svg>

        {/* ── Premium Top Header ── */}
        <header className="fixed top-0 left-0 w-full z-50 border-b border-neutral-200 dark:border-white/[0.04] bg-white/60 dark:bg-[#030303]/40 backdrop-blur-md transition-colors duration-300 liquid-glass-header">
          <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between relative">
            <Link href="/" className="flex items-center gap-2 group">
              <svg className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(91,115,255,0.2)] group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="logo-grad-works-v6" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5b73ff" />
                    <stop offset="100%" stopColor="#00c781" />
                  </linearGradient>
                </defs>
                <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#logo-grad-works-v6)" />
                <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#logo-grad-works-v6)" />
                <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#logo-grad-works-v6)" />
              </svg>
              <span className="font-display font-bold text-lg text-neutral-900 dark:text-white tracking-tight">
                ATLAS
              </span>
            </Link>

            {/* Center Floating Dock */}
            <div className="hidden md:block absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-50">
              <FloatingDockDemo />
            </div>

            {/* Theme Toggle & How It Works button on right */}
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <NoiseBackground
                containerClassName="w-fit p-[1.5px] rounded-xl bg-transparent dark:bg-transparent shadow-none dark:shadow-none"
                gradientColors={["#5b73ff", "#00c781", "#38bdf8"]}
              >
                <button
                  onClick={() => router.push("/upgrade")}
                  className="group flex items-center gap-2 px-5 py-2.5 rounded-[10px] text-xs font-semibold
                             text-white bg-black/95 hover:bg-black/85 cursor-pointer transition-all active:scale-[0.98]"
                >
                  Upgrade to Pro <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </NoiseBackground>
            </div>
          </div>
        </header>

        {/* â”€â”€ Hero Section â”€â”€ */}
        <section className="relative pt-36 pb-24 px-6 overflow-hidden transition-all duration-500">
          <div 
            className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-100 dark:opacity-0 transition-opacity duration-1000 ease-in-out z-0"
            style={{ backgroundImage: `url('/sky_clouds.png')` }}
          />
          <div 
            className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-0 dark:opacity-100 transition-opacity duration-1000 ease-in-out z-0"
            style={{ backgroundImage: `url('/night_clouds.png')` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/50 to-white opacity-100 dark:opacity-0 transition-opacity duration-1000 ease-in-out z-0" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#0a0a0a] opacity-0 dark:opacity-100 transition-opacity duration-1000 ease-in-out z-0" />

          <div className="max-w-4xl mx-auto text-center space-y-8 relative z-10 font-sans">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-300/60 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#5b73ff] shadow-sm backdrop-blur-sm">
              <Zap className="w-3.5 h-3.5 fill-[#5b73ff]/20 animate-pulse" /> HIGH-FIDELITY AUTOMATED PLATFORM
            </div>

            <h1 className="font-display text-4xl md:text-7xl font-extrabold tracking-tight leading-[1.05] text-neutral-900 dark:text-white flex flex-wrap justify-center gap-x-3">
              Here is how our magic
              <AnnotationText
                text="makes you succeed."
                annotations={[{ word: "makes", type: "underline", color: "#00c781" }, { word: "you", type: "underline", color: "#00c781" }, { word: "succeed", type: "underline", color: "#00c781" }]}
                className="text-transparent bg-clip-text bg-gradient-to-r from-[#5b73ff] to-[#00c781] italic"
              />
            </h1>
            
            <div className="text-sm md:text-lg text-neutral-600 dark:text-white/45 max-w-2xl mx-auto leading-relaxed flex justify-center">
              We took the boring parts of job hunting and replaced them with super-smart robot helpers. Read on to see how they find, optimize, practice, and apply for you in a snap!
            </div>

            <div className="flex items-center justify-center gap-4 pt-4">
              <button
                onClick={() => router.push("/dashboard/upload")}
                className="flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#5b73ff] to-[#00c781] hover:opacity-95 shadow-md cursor-pointer transition-all active:scale-[0.98]"
              >
                Get started free
              </button>
              <a
                href="#live-refresh"
                className="flex items-center gap-1.5 px-6 py-3 rounded-xl text-xs font-semibold border border-neutral-300 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.02] hover:bg-neutral-50 dark:hover:bg-white/[0.05] text-neutral-700 dark:text-white transition-all cursor-pointer shadow-sm"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Read how it works
              </a>
            </div>

            <div className="pt-16 max-w-4xl mx-auto relative group">
              <div className="relative rounded-2xl border border-neutral-300/80 dark:border-white/[0.1] bg-white dark:bg-neutral-950 p-2 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.12)] dark:shadow-[0_30px_70px_rgba(0,0,0,0.6)] overflow-hidden transition-transform duration-500 hover:scale-[1.005]">
                <img 
                  src="/dashboard_mockup.png" 
                  alt="ATLAS Core Dashboard Mockup" 
                  className="w-full rounded-xl object-cover border border-neutral-200 dark:border-neutral-900 shadow-sm"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ── Brand Ticker ── */}
        <section className="py-8 border-y border-neutral-200 dark:border-white/[0.04] bg-neutral-50/50 dark:bg-[#0c0c0c]/20 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 text-center space-y-4">
            <p className="text-[10px] uppercase font-mono tracking-[0.15em] text-neutral-400 dark:text-white/30">
              TALK DIRECTLY TO THE APPLICANT PORTALS OF LEADING COMPANIES
            </p>
            <div className="w-full overflow-hidden select-none py-6">
              <LogoLoop
                logos={brandLogos}
                speed={40}
                direction="left"
                logoHeight={50}
                gap={96}
                fadeOut
                scaleOnHover
                ariaLabel="Partner brand portals"
              />
            </div>
          </div>
        </section>

        {/* ── 10 Alternating Vector Mockups Sections ── */}

        {/* 01: Job Detective */}
        <section id="live-refresh" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Text Description (Left) */}
            <div className="lg:col-span-5 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-blue-200 dark:border-blue-500/10 bg-blue-50 dark:bg-blue-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#5b73ff]">
                01 Â· Live Job Detective
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                A fast detective who
                <AnnotationText
                  text="never sleeps."
                  annotations={[{ word: "never", type: "circle", color: "#5b73ff" }, { word: "sleeps", type: "circle", color: "#5b73ff" }]}
                  className="text-[#5b73ff]"
                />
              </h2>
              <div className="text-sm md:text-base text-neutral-500 dark:text-white/40 leading-relaxed font-medium">
                Think of a super-fast detective with a giant magnifying glass. Every 4 hours, it runs around the whole internet looking at pages like Google, SpaceX, and Stripe. It grabs all the new, fresh developer jobs and throws away old, broken links like stale cookies. You only see the jobs that are open right now!
              </div>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Runs every 4 hours automatically
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Clears out dead links so you do not waste time
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Pulsing sync panel outputs fresh items instantly
                </li>
              </ul>
            </div>

            {/* Premium Vector Mockup Browser Window (Right) */}
            <div className="lg:col-span-7">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 30 }}
                whileInView={{ opacity: 1, scale: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300"
              >
                {renderBrowserHeader("Job Sync Detective", (
                  <span className="flex items-center gap-1.5 text-emerald-500 font-bold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                    LIVE SYNC TIMER: {formatTime(timeLeft)}
                  </span>
                ))}

                <div className="p-6 space-y-4 bg-neutral-50/30 dark:bg-black/10">
                  {/* Search Input Mockup */}
                  <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-neutral-200 dark:border-white/[0.05] bg-white dark:bg-neutral-900/50 text-neutral-900 dark:text-white select-none">
                    <Search className="w-4 h-4 text-neutral-400" />
                    <span className="text-xs font-mono font-medium">
                      {searchQuery}
                      <span className="w-1 h-3.5 bg-[#5b73ff] inline-block animate-pulse ml-0.5" />
                    </span>
                  </div>

                  <div className="text-[10px] text-neutral-400 text-left px-1 font-mono">
                    {detectiveJobsVisible > 0 ? `Showing 1â€“${detectiveJobsVisible} of 247 results` : "Showing 0 of 247 results"}
                  </div>

                  {/* Custom Job List Cards */}
                  <div className="space-y-2.5">
                    {mockJobs.map((job, idx) => {
                      const isVisible = idx < detectiveJobsVisible;
                      return (
                        <motion.div 
                          key={job.company}
                          initial={{ opacity: 0, y: 15, scale: 0.98 }}
                          animate={{ 
                            opacity: isVisible ? 1 : 0, 
                            y: isVisible ? 0 : 15, 
                            scale: isVisible ? 1 : 0.98 
                          }}
                          transition={{ duration: 0.35, ease: "easeOut" }}
                          className={`flex justify-between items-center p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200/60 dark:border-white/[0.04] text-xs shadow-sm hover:translate-x-1 transition-all duration-200 text-left ${
                            isVisible ? "pointer-events-auto select-auto" : "pointer-events-none select-none"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white text-[11px] shadow-sm select-none" style={{ backgroundColor: job.color }}>
                              {job.company.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-neutral-800 dark:text-white text-xs md:text-sm">{job.role}</span>
                                {idx <= 1 && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 text-[8px] font-mono font-bold uppercase tracking-wider">NEW</span>
                                )}
                              </div>
                              <div className="text-neutral-400 text-[10px] font-medium">{job.company} Â· {job.location} Â· {job.time}</div>
                              <p className="text-neutral-500 dark:text-neutral-450 text-[9px] font-sans mt-1 leading-normal max-w-sm">
                                {job.details}
                              </p>
                            </div>
                          </div>
                          <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-white/[0.06] bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 text-[10px] font-bold text-neutral-600 dark:text-neutral-300 select-none cursor-pointer flex-shrink-0">
                            Apply <ExternalLink className="w-3 h-3 text-neutral-400" />
                          </button>
                        </motion.div>
                      );
                    })}
                  </div>

                  <div className="flex justify-between items-center text-[9px] font-mono text-neutral-400 border-t border-neutral-200 dark:border-white/[0.06] pt-4 px-1">
                    <span>Updated daily at midnight UTC</span>
                    <span>Direct sources verified</span>
                  </div>
                </div>
              </motion.div>
            </div>

          </div>
        </section>

        {/* 02: Magic Matchmaker */}
        <section id="ai-matcher" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-neutral-50/50 dark:bg-[#0c0c0c]/10 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Premium Vector Mockup Browser Window (Left) */}
            <div className="lg:col-span-7 lg:order-2">
              <div 
                onMouseEnter={() => setAtsHovered(true)}
                onMouseLeave={() => setAtsHovered(false)}
                className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300 cursor-default"
              >
                {renderBrowserHeader("Candidate Matching Engine", (
                  <span className="text-[9px] uppercase tracking-wider font-bold text-neutral-500">Telemetry metrics active</span>
                ))}

                <div className="p-6 bg-neutral-50/30 dark:bg-black/10 text-left space-y-4">
                  <div className="flex justify-between items-center border-b border-neutral-200 dark:border-white/[0.06] pb-3">
                    <div>
                      <h3 className="font-extrabold text-neutral-800 dark:text-white text-sm">Staff Frontend Developer</h3>
                      <p className="text-[10px] text-neutral-400 font-medium">Stripe Â· Cupertino, CA Â· Full-Time</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#5b73ff]/10 text-[#5b73ff] text-[9px] font-mono font-bold uppercase tracking-wider">PREMIUM ALIGNMENT</span>
                  </div>

                  <div className="flex flex-col md:flex-row items-center gap-8 py-2">
                    {/* Circle Score Ring */}
                    <div className="relative w-28 h-28 flex items-center justify-center flex-shrink-0">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                        <circle cx="50" cy="50" r="40" className="stroke-neutral-200 dark:stroke-neutral-800" strokeWidth="8" fill="none" />
                        <circle cx="50" cy="50" r="40" className="stroke-[#00c781] transition-all duration-100" strokeWidth="8" fill="none" strokeDasharray={251.2} strokeDashoffset={251.2 - (251.2 * atsScore) / 100} strokeLinecap="round" />
                      </svg>
                      <div className="absolute text-center">
                        <span className="font-tech text-2xl font-black text-neutral-800 dark:text-white">{atsScore}%</span>
                        <span className="block text-[8px] font-mono text-neutral-400 uppercase tracking-widest">Match Score</span>
                      </div>
                    </div>

                    {/* Matching checklist */}
                    <div className="space-y-2 text-[11px] font-mono flex-1 w-full">
                      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-white/[0.04] pb-1">
                        <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                          {atsScore >= 60 ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <div className="w-4 h-4 rounded-full border border-neutral-300 dark:border-neutral-700" />}
                          <span>Technical keywords (React, TS)</span>
                        </div>
                        <span className={atsScore >= 60 ? "text-emerald-500 font-bold" : "text-neutral-400"}>+12%</span>
                      </div>

                      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-white/[0.04] pb-1">
                        <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                          {atsScore >= 75 ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <div className="w-4 h-4 rounded-full border border-neutral-300 dark:border-neutral-700" />}
                          <span>Experience length metrics</span>
                        </div>
                        <span className={atsScore >= 75 ? "text-emerald-500 font-bold" : "text-neutral-400"}>+15%</span>
                      </div>

                      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-white/[0.04] pb-1">
                        <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                          {atsScore >= 88 ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <div className="w-4 h-4 rounded-full border border-neutral-300 dark:border-neutral-700" />}
                          <span>Database telemetry indexes</span>
                        </div>
                        <span className={atsScore >= 88 ? "text-emerald-500 font-bold" : "text-neutral-400"}>+8%</span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                          {atsScore >= 95 ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <div className="w-4 h-4 rounded-full border border-neutral-300 dark:border-neutral-700" />}
                          <span>Action-oriented writing style</span>
                        </div>
                        <span className={atsScore >= 95 ? "text-emerald-500 font-bold" : "text-neutral-400"}>+10%</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-center font-mono text-[9px] text-neutral-400 border-t border-neutral-200 dark:border-white/[0.06] pt-3">
                    {atsHovered ? "Recalculating Match metrics..." : "Hover over the browser window to test the matchmaker"}
                  </div>
                </div>
              </div>
            </div>

            {/* Text Description (Right) */}
            <div className="lg:col-span-5 lg:order-1 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-500/10 bg-emerald-50 dark:bg-emerald-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#00c781]">
                02 Â· Magic Matchmaker
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                Matching your resume like
                <AnnotationText
                  text="puzzle pieces."
                  annotations={[{ word: "puzzle", type: "circle", color: "#00c781" }, { word: "pieces", type: "circle", color: "#00c781" }]}
                  className="text-[#00c781]"
                />
              </h2>
              <div className="text-sm md:text-base text-neutral-500 dark:text-white/40 leading-relaxed font-medium">
                This is like a smart puzzle builder! It reads through your resume and looks closely at what the job description wants. Then, it compares them and gives you a score from 0 to 100%. If your score is high, it means you and the job are best friends and would love working together!
              </div>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Calculates tool alignment automatically
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Exposes missing keywords instantly
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Hovering overlays triggers score improvements
                </li>
              </ul>
            </div>

          </div>
        </section>

        {/* 03: Super Fast Robot Apply */}
        <section id="robot-apply" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Text Description (Left) */}
            <div className="lg:col-span-5 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-orange-200 dark:border-orange-500/10 bg-orange-50 dark:bg-orange-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#ff4545]">
                03 Â· Super Fast Robot Apply
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                The helper robot who
                <AnnotationText
                  text="fills boring forms."
                  annotations={[{ word: "fills", type: "underline", color: "#ff4545" }, { word: "boring", type: "underline", color: "#ff4545" }, { word: "forms", type: "underline", color: "#ff4545" }]}
                  className="text-[#ff4545]"
                />
              </h2>
              <div className="text-sm md:text-base text-neutral-500 dark:text-white/40 leading-relaxed font-medium">
                No one likes typing their name, email, and history 100 times! Our helper robot has secret digital doors to Greenhouse, Lever, and Ashby portals. It takes your details, fits them into the forms perfectly, maps custom answers, attaches your resume PDF, and clicks 'Submit' in one quick snap!
              </div>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  Integrated directly with Greenhouse, Lever, and Ashby APIs
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  Fills application form schemas dynamically
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  Displays confirmation codes automatically
                </li>
              </ul>
            </div>

            {/* Premium Vector Mockup Browser Window (Right) */}
            <div className="lg:col-span-7">
              <div className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300">
                {renderBrowserHeader("Super Fast Robot Apply Mode", (
                  <span className="text-neutral-500 font-bold">API CONSOLE: ACTIVE</span>
                ))}

                <div className="p-6 bg-neutral-50/30 dark:bg-black/10 text-left space-y-4">
                  {/* Selector Header */}
                  <div className="flex items-center justify-between bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/[0.04] p-2 rounded-xl text-[10px] font-mono">
                    <span className="text-neutral-400 px-1">Selected Integration Portal:</span>
                    <div className="flex gap-1.5">
                      {["Greenhouse", "Lever", "Ashby"].map((ats) => (
                        <button
                          key={ats}
                          onClick={() => setSelectedAts(ats as any)}
                          className={`px-3 py-1 rounded-lg cursor-pointer transition-all ${selectedAts === ats ? "bg-[#ff4545] text-white font-bold" : "text-neutral-500 hover:text-neutral-300"}`}
                        >
                          {ats}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Split details mapping */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[10px] font-mono">
                    <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/[0.03] space-y-1.5">
                      <div className="font-bold text-neutral-400 border-b border-neutral-200 dark:border-white/[0.04] pb-1 text-[9px] uppercase tracking-wider">YOUR PROFILE INFO</div>
                      <div>Name: <span className="text-[#5b73ff]">Jashvanth H</span></div>
                      <div>Email: <span className="text-[#5b73ff]">jash@email.com</span></div>
                      <div>Resume: <span className="text-[#00c781]">optimized_cv.pdf</span></div>
                      <div>Q: Threads {"->"} <span className="text-pink-500">Parsed Answer</span></div>
                    </div>

                    <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/[0.03] space-y-1.5">
                      <div className="font-bold text-neutral-400 border-b border-neutral-200 dark:border-white/[0.04] pb-1 text-[9px] uppercase tracking-wider">PORTAL INTERFACE</div>
                      {selectedAts === "Greenhouse" && (
                        <>
                          <div>first_name {"->"} gh.first_name</div>
                          <div>resume {"->"} gh.resume_b64</div>
                          <div>answers {"->"} gh.questions[]</div>
                          <div className="text-emerald-500 font-bold">API: POST /boards/apply</div>
                        </>
                      )}
                      {selectedAts === "Lever" && (
                        <>
                          <div>name {"->"} lever.name</div>
                          <div>resume {"->"} multipart/form</div>
                          <div>answers {"->"} lever.fields[]</div>
                          <div className="text-emerald-500 font-bold">API: POST /apply/submit</div>
                        </>
                      )}
                      {selectedAts === "Ashby" && (
                        <>
                          <div>applicant {"->"} ashby.form</div>
                          <div>resume {"->"} ashby.fileUpload</div>
                          <div>answers {"->"} ashby.custom[]</div>
                          <div className="text-emerald-500 font-bold">API: POST /ashby/apply</div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Terminal console logs */}
                  <div className="p-4 rounded-xl bg-black border border-white/[0.1] text-[#00c781] font-mono text-[9px] space-y-1">
                    <div className="flex items-center justify-between border-b border-white/[0.05] pb-1.5 mb-1 text-white">
                      <span className="font-bold flex items-center gap-1"><Terminal className="w-3.5 h-3.5 text-[#ff4545]" /> ROBOT LOGGER LOGS</span>
                      <span className="text-neutral-500">running</span>
                    </div>
                    <div>[ATLAS] Loading metadata structures... <span className="text-white">done</span></div>
                    {applyStep >= 1 && <div>[ATLAS] Encoding candidate documents... <span className="text-white">done</span></div>}
                    {applyStep >= 2 && <div>[ATLAS] Mapping custom questionnaire answers... <span className="text-white">done</span></div>}
                    {applyStep >= 3 && <div className="text-yellow-400 font-bold animate-pulse">[SUCCESS] {selectedAts} Applied successfully! Receipt ID: {selectedAts === "Greenhouse" ? "GH-991823" : selectedAts === "Lever" ? "LV-887102" : "AB-661509"}</div>}
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* 04: Storyteller Cover Letter Writer */}
        <section id="cover-letters" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-neutral-50/50 dark:bg-[#0c0c0c]/10 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Premium Vector Mockup Browser Window (Left) */}
            <div className="lg:col-span-7 lg:order-2">
              <div className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300">
                {renderBrowserHeader("Storyteller AI Cover Letter Editor", (
                  <span className="text-pink-500 font-bold flex items-center gap-1.5 uppercase">
                    <span className="w-1.5 h-1.5 rounded-full bg-pink-500 animate-ping" />
                    Groq 70B Engine
                  </span>
                ))}

                <div className="p-6 bg-neutral-50/30 dark:bg-black/10 text-left space-y-4">
                  {/* Selector Controls */}
                  <div className="flex border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-100/50 dark:bg-neutral-900/40 p-2 rounded-xl justify-between items-center gap-2 select-none text-[10px] font-mono">
                    <div className="flex gap-1.5">
                      <button 
                        onClick={() => setSelectedJob("SpaceX")}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${selectedJob === "SpaceX" ? "bg-black text-white dark:bg-white dark:text-black font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        SpaceX
                      </button>
                      <button 
                        onClick={() => setSelectedJob("Stripe")}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${selectedJob === "Stripe" ? "bg-black text-white dark:bg-white dark:text-black font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        Stripe
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <button 
                        onClick={() => setSelectedTone("Technical")}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${selectedTone === "Technical" ? "bg-[#5b73ff]/20 text-[#5b73ff] border border-[#5b73ff]/30 font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        Tech
                      </button>
                      <button 
                        onClick={() => setSelectedTone("Creative")}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${selectedTone === "Creative" ? "bg-[#00c781]/20 text-[#00c781] border border-[#00c781]/30 font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        Creative
                      </button>
                    </div>
                  </div>

                  {/* Self-writing document screen */}
                  <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/[0.03] min-h-[160px] text-xs font-mono text-neutral-700 dark:text-neutral-300 leading-relaxed relative overflow-hidden select-none">
                    <div className="text-[9px] text-neutral-400 border-b border-neutral-200 dark:border-white/[0.04] pb-2 mb-2 font-mono uppercase tracking-wider flex justify-between">
                      <span>cover_letter_draft.txt</span>
                      <span>Word count: ~78 / 150 max</span>
                    </div>
                    {typedLetter}
                    <span className="w-1.5 h-3.5 bg-[#00c781] inline-block animate-pulse ml-0.5" />
                  </div>
                </div>
              </div>
            </div>

            {/* Text Description (Right) */}
            <div className="lg:col-span-5 lg:order-1 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-pink-200 dark:border-pink-500/10 bg-pink-50 dark:bg-pink-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-pink-500">
                04 Â· Storyteller Writer
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                Short cover letters with
                <AnnotationText
                  text="zero boilerplate."
                  annotations={[{ word: "zero", type: "underline", color: "rgb(236,72,153)" }, { word: "boilerplate", type: "underline", color: "rgb(236,72,153)" }]}
                  className="text-pink-500"
                />
              </h2>
              <div className="text-sm md:text-base text-neutral-500 dark:text-white/45 leading-relaxed font-medium">
                Boring cover letters sound like sleepy robots. Our writer is a fun storyteller! It drafts short, exciting notes (under 150 words) describing the amazing systems and developer workflows you actually built. It tells companies exactly why you are awesome without any boring filler words.
              </div>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
                  Limits writing to a punchy 150 words maximum
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
                  Mentions your real experience, like databases or kernels
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
                  AI letters draft smoothly directly beside the description
                </li>
              </ul>
            </div>

          </div>
        </section>

        {/* 05: Homework Helper Q&A */}
        <section id="qa-generator" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Text Description (Left) */}
            <div className="lg:col-span-5 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-teal-200 dark:border-teal-500/10 bg-teal-50 dark:bg-teal-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-teal-500">
                05 Â· Homework Helper Q&A
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                Never stare at a
                <AnnotationText
                  text="blank page again."
                  annotations={[{ word: "blank", type: "strikethrough", color: "rgb(20,184,166)" }, { word: "page", type: "strikethrough", color: "rgb(20,184,166)" }, { word: "again", type: "strikethrough", color: "rgb(20,184,166)" }]}
                  className="text-teal-500"
                />
              </h2>
              <p className="text-sm md:text-base text-neutral-500 dark:text-white/40 leading-relaxed font-medium">
                Sometimes job forms ask hard homework questions like &quot;Tell us about a time you fixed a big threading mistake&quot; or &quot;How do you scale speed?&quot; Don&apos;t panic! Our helper looks at your real-life experiences and writes the perfect answers for you, so you can just read and click submit!
              </p>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                  Maps questions to candidate resume highlights
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                  Generates unique, technical contextual responses
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                  Interactive QA tabs load answers side-by-side
                </li>
              </ul>
            </div>

            {/* Premium Vector Mockup Browser Window (Right) */}
            <div className="lg:col-span-7">
              <div className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300">
                {renderBrowserHeader("Homework Helper Q&A Board", (
                  <span className="text-[10px] font-mono text-teal-400 font-bold uppercase tracking-wider">AI questionnaire engine</span>
                ))}

                <div className="p-6 bg-neutral-50/30 dark:bg-black/10 text-left space-y-4">
                  {/* Question selectors */}
                  <div className="flex border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-100/50 dark:bg-neutral-900/40 p-2 rounded-xl gap-1.5 select-none text-[10px] font-mono">
                    <button 
                      onClick={() => setSelectedQ("threads")}
                      className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${selectedQ === "threads" ? "bg-teal-500/20 text-teal-400 font-bold border border-teal-500/30" : "text-neutral-400 hover:text-neutral-600"}`}
                    >
                      Question A: Concurrency
                    </button>
                    <button 
                      onClick={() => setSelectedQ("db")}
                      className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${selectedQ === "db" ? "bg-teal-500/20 text-teal-400 font-bold border border-teal-500/30" : "text-neutral-400 hover:text-neutral-600"}`}
                    >
                      Question B: Databases
                    </button>
                    <button 
                      onClick={() => setSelectedQ("scaling")}
                      className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${selectedQ === "scaling" ? "bg-teal-500/20 text-teal-400 font-bold border border-teal-500/30" : "text-neutral-400 hover:text-neutral-600"}`}
                    >
                      Question C: Why Us?
                    </button>
                  </div>

                  {/* Fact translation display */}
                  <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/[0.03] space-y-3 font-mono text-[10px] leading-relaxed">
                    <div className="text-neutral-500 dark:text-neutral-400">
                      <span className="font-bold text-neutral-400 border-b border-neutral-200 dark:border-white/[0.04] pb-1 block mb-1">FACT IN YOUR CV</span>
                      {selectedQ === "threads" && '"I know about multi-threaded C++ programming."'}
                      {selectedQ === "db" && '"I optimized queries on databases."'}
                      {selectedQ === "scaling" && '"I want to build fast software systems."'}
                    </div>

                    <div className="p-3.5 rounded-xl bg-white/[0.02] border border-neutral-200/50 dark:border-white/[0.04] text-neutral-700 dark:text-neutral-200 relative">
                      <div className="text-[8px] font-bold text-teal-500 absolute top-2.5 right-3 uppercase tracking-wider">AI FORMULATED RESPONSE</div>
                      <span className="block pt-1.5 font-sans text-xs leading-relaxed font-medium">
                        {selectedQ === "threads" && "I designed an atomic lock-free queue in C++ that processes real-time telemetry inputs on high-priority hardware interrupts, preventing thread race conditions completely and assuring telemetry sync."}
                        {selectedQ === "db" && "I analyzed composite query schedules, set up Redis read caching, and refactored table definitions, reducing PostgreSQL query search speeds from 85ms down to 4ms for 10M records."}
                        {selectedQ === "scaling" && "Your flight software team tackles critical concurrency and telemetry issues. I want to apply my low-level embedded C++ loops to optimize telemetry feeds and minimize processing latencies."}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* 06: Resume Shiny-Maker */}
        <section id="resume-shiny" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-neutral-50/50 dark:bg-[#0c0c0c]/10 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Premium Vector Mockup Browser Window (Left) */}
            <div className="lg:col-span-7 lg:order-2">
              <div className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300">
                {renderBrowserHeader("Resume Shiny-Maker Optimizer", (
                  <span className="text-yellow-600 font-bold uppercase">Improver Panel</span>
                ))}

                <div className="p-6 bg-neutral-50/30 dark:bg-black/10 text-left space-y-4">
                  {/* Selector tabs */}
                  <div className="flex border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-100/50 dark:bg-neutral-900/40 p-2 rounded-xl justify-between select-none text-[10px] font-mono">
                    <span className="text-neutral-400 px-1 py-1">Mode Selection:</span>
                    <div className="flex gap-1.5">
                      <button 
                        onClick={() => setImproverTab("diff")}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${improverTab === "diff" ? "bg-neutral-800 text-white font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        Bullet Point Diff
                      </button>
                      <button 
                        onClick={() => setImproverTab("pdf")}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition-colors ${improverTab === "pdf" ? "bg-neutral-800 text-white font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        PDF Ingestion
                      </button>
                    </div>
                  </div>

                  {/* Bullet points comparison */}
                  <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/[0.03] min-h-[120px] font-mono text-[10px] leading-relaxed space-y-3">
                    {improverTab === "diff" ? (
                      <div className="space-y-2.5">
                        <div className="bg-red-500/10 text-red-600 dark:text-red-400 p-2.5 rounded-xl border border-red-500/20 line-through">
                          - Responsible for writing react dashboard code.
                        </div>
                        <div className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 p-2.5 rounded-xl border border-emerald-500/20 font-bold">
                          + Engineered a real-time React telemetry dashboard with composite indexing, speeding up server query loading by 42%.
                        </div>
                        <div className="bg-red-500/10 text-red-600 dark:text-red-400 p-2.5 rounded-xl border border-red-500/20 line-through">
                          - Helped team write databases.
                        </div>
                        <div className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 p-2.5 rounded-xl border border-emerald-500/20 font-bold">
                          + Redesigned PostgreSQL backend indexes, reducing search speeds from 80ms to 4ms for 10M records.
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 bg-white dark:bg-black/30 rounded-xl border border-neutral-200 dark:border-white/[0.04] space-y-2.5 font-sans text-xs text-neutral-600 dark:text-neutral-300">
                        <div className="font-bold border-b pb-1 text-center text-neutral-800 dark:text-white font-mono uppercase tracking-wider text-[10px]">JASHVANTH H â€” SYSTEMS DEVELOPER</div>
                        <p className="font-medium">â€¢ Engineered a real-time React telemetry dashboard with composite indexing, speeding up server query loading by 42%.</p>
                        <p className="font-medium">â€¢ Redesigned PostgreSQL backend indexes, reducing search speeds from 80ms to 4ms for 10M records.</p>
                      </div>
                    )}
                  </div>

                  {/* Actions footer */}
                  <div className="flex justify-between items-center border-t border-neutral-200 dark:border-white/[0.06] pt-4">
                    <span className="text-[9px] font-mono text-neutral-400">PDF Generator: ReportLab v4.1 Engine</span>
                    <button 
                      onClick={handlePdfTrigger}
                      disabled={pdfGenerating}
                      className="px-4 py-2 bg-[#00c781] hover:bg-[#00b072] text-white rounded-xl text-[10px] font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                    >
                      {pdfGenerating ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Compiling PDF...
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" /> Download clean PDF
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Text Description (Right) */}
            <div className="lg:col-span-5 lg:order-1 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-yellow-200 dark:border-yellow-500/10 bg-yellow-50 dark:bg-yellow-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-yellow-600">
                06 Â· Resume Shiny-Maker
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                Making your resume
                <AnnotationText
                  text="super shiny."
                  annotations={[{ word: "super", type: "circle", color: "rgb(202,138,4)" }, { word: "shiny", type: "circle", color: "rgb(202,138,4)" }]}
                  className="text-yellow-600"
                />
              </h2>
              <p className="text-sm md:text-base text-neutral-500 dark:text-white/45 leading-relaxed font-medium">
                We take your resume and polish it until it sparkles! We swap out weak words like &quot;helped with&quot; or &quot;responsible for&quot; for super-strong words like &quot;engineered&quot; or &quot;redesigned.&quot; We add real estimates to show off how fast and big your projects were, and turn it into a clean, pretty PDF you can download.
              </p>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-600" />
                  Swaps out boring phrases for strong engineering actions
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-600" />
                  Quantifies achievements with realistic speeds and numbers
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-yellow-600" />
                  Downloads print-ready PDFs formatted with ReportLab
                </li>
              </ul>
            </div>

          </div>
        </section>

        {/* 07: Practice Interview Coach */}
        <section id="interview-coach" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Text Description (Left) */}
            <div className="lg:col-span-5 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-purple-200 dark:border-purple-500/10 bg-purple-50 dark:bg-purple-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#a78bfa]">
                07 Â· Practice Interview Coach
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                A friendly coach for
                <AnnotationText
                  text="practice loops."
                  annotations={[{ word: "practice", type: "circle", color: "rgb(167,139,250)" }, { word: "loops", type: "circle", color: "rgb(167,139,250)" }]}
                  className="text-[#a78bfa]"
                />
              </h2>
              <div className="text-sm md:text-base text-neutral-500 dark:text-white/40 leading-relaxed font-medium">
                Want to practice before you talk to the real company? The Coach asks you 5 smart, company-focused questions (some coding puzzles, some stories about you, and some creative scenarios). Then, it grades your answers from 1 to 10, tells you what you did great, what you missed, and shows you how a genius would answer it!
              </div>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  Asks 5 targeted questions (technical, behavioral, culture)
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  Grades submissions out of 10 with direct transcripts
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  Provides structured, actionable correction cards
                </li>
              </ul>
            </div>

            {/* Premium Vector Mockup Browser Window (Right) */}
            <div className="lg:col-span-7">
              <div className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300">
                {renderBrowserHeader("AI Interview Coach Board", (
                  <span className="text-emerald-500 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                    LIVE INTERACTIVE STREAM
                  </span>
                ))}

                <div className="p-6 bg-neutral-50/30 dark:bg-black/10 text-left space-y-4">
                  {/* Chat interface */}
                  <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/[0.03] space-y-3 font-mono text-[10px] leading-relaxed min-h-[160px] flex flex-col justify-end">
                    <div className="text-neutral-500 uppercase text-[8px] font-bold border-b border-neutral-200 dark:border-white/[0.04] pb-1.5 mb-1 flex justify-between select-none">
                      <span>Telemetry dialog records</span>
                      <span>Connected</span>
                    </div>

                    <div className="bg-neutral-100 dark:bg-white/[0.03] text-neutral-700 dark:text-white/80 p-2.5 rounded-xl max-w-[85%] border border-neutral-200 dark:border-white/[0.02]">
                      <span className="text-[#5b73ff] font-bold">AI Coach:</span> Can you explain how you would manage thread safety in a real-time embedded system?
                    </div>

                    {interviewMsg >= 1 && (
                      <div className="bg-blue-500/10 text-neutral-800 dark:text-neutral-200 p-2.5 rounded-xl max-w-[85%] ml-auto text-right border border-blue-500/20">
                        <span className="text-[#00c781] font-bold">You:</span> I implement atomic lock-free data queues and prioritize critical telemetry updates on separate interrupts.
                      </div>
                    )}

                    {interviewMsg >= 2 && (
                      <div className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 p-3 rounded-xl border border-emerald-500/20 max-w-[95%] mx-auto whitespace-pre-line text-xs font-sans font-medium">
                        <span className="font-bold font-mono text-[9px] text-[#00c781]">âœ“ CRITIQUE REPORT: 9.4/10 SCORE</span><br />
                        + Excellent C++ technical concurrency depth.<br />
                        + Good focus on hardware level interrupts.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* 08: Career Analysis Engine */}
        <section id="career-map" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-neutral-50/50 dark:bg-[#0c0c0c]/10 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Premium Vector Mockup Browser Window (Left) */}
            <div className="lg:col-span-7 lg:order-2">
              <div className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300">
                {renderBrowserHeader("Map Maker Career Engine Timeline", (
                  <span className="text-neutral-500 uppercase tracking-widest font-bold">Progress guide</span>
                ))}

                <div className="p-6 bg-neutral-50/30 dark:bg-black/10 text-left space-y-4">
                  {/* Timeline week picker */}
                  <div className="flex border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-100/50 dark:bg-neutral-900/40 p-2 rounded-xl gap-2 select-none text-[10px] font-mono">
                    <span className="text-neutral-400 px-1 py-1">Timeline steps:</span>
                    {[1, 2, 3, 4].map((w) => (
                      <button 
                        key={w}
                        onClick={() => setActiveWeek(w)}
                        className={`px-3 py-1 rounded-lg cursor-pointer transition-all ${activeWeek === w ? "bg-[#5b73ff] text-white font-bold" : "text-neutral-400 hover:text-neutral-300"}`}
                      >
                        Week {w}
                      </button>
                    ))}
                  </div>

                  {/* Week milestones details */}
                  <div className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/[0.03] min-h-[110px] text-xs font-medium space-y-3 select-none">
                    {activeWeek === 1 && (
                      <>
                        <div className="text-neutral-500 dark:text-neutral-400">
                          <span className="font-bold text-red-500 font-mono text-[9px] block">MISSING SKILL GAP DETECTED:</span>
                          AWS Cloud deployments & Kubernetes configuration files.
                        </div>
                        <div className="bg-[#5b73ff]/10 p-3 rounded-xl border border-[#5b73ff]/20 text-[#5b73ff] font-bold">
                          ðŸŽ¯ ACTION WEEKLY TASK: Configure a multi-service Docker configuration and deploy on AWS.
                        </div>
                        <div className="text-[10px] font-mono text-neutral-400">
                          Dream target alignment: <span className="text-emerald-500 font-bold">OpenAI (Match: 68% âžœ 82%)</span>
                        </div>
                      </>
                    )}
                    {activeWeek === 2 && (
                      <>
                        <div className="text-neutral-500 dark:text-neutral-400">
                          <span className="font-bold text-red-500 font-mono text-[9px] block">MISSING SKILL GAP DETECTED:</span>
                          Real-time stream websockets broadcasting.
                        </div>
                        <div className="bg-[#5b73ff]/10 p-3 rounded-xl border border-[#5b73ff]/20 text-[#5b73ff] font-bold">
                          ðŸŽ¯ ACTION WEEKLY TASK: Write a fast message broadcasting server program.
                        </div>
                        <div className="text-[10px] font-mono text-neutral-400">
                          Dream target alignment: <span className="text-emerald-500 font-bold">Stripe (Match: 70% âžœ 85%)</span>
                        </div>
                      </>
                    )}
                    {activeWeek === 3 && (
                      <>
                        <div className="text-neutral-500 dark:text-neutral-400">
                          <span className="font-bold text-red-500 font-mono text-[9px] block">MISSING SKILL GAP DETECTED:</span>
                          C++ multi-threaded concurrency kernels.
                        </div>
                        <div className="bg-[#5b73ff]/10 p-3 rounded-xl border border-[#5b73ff]/20 text-[#5b73ff] font-bold">
                          ðŸŽ¯ ACTION WEEKLY TASK: Write atomic ring structures on hardware interrupt models.
                        </div>
                        <div className="text-[10px] font-mono text-neutral-400">
                          Dream target alignment: <span className="text-emerald-500 font-bold">SpaceX (Match: 62% âžœ 79%)</span>
                        </div>
                      </>
                    )}
                    {activeWeek === 4 && (
                      <>
                        <div className="text-neutral-500 dark:text-neutral-400">
                          <span className="font-bold text-red-500 font-mono text-[9px] block">MISSING SKILL GAP DETECTED:</span>
                          PostgreSQL query analysis index profiling.
                        </div>
                        <div className="bg-[#5b73ff]/10 p-3 rounded-xl border border-[#5b73ff]/20 text-[#5b73ff] font-bold">
                          ðŸŽ¯ ACTION WEEKLY TASK: Practice query search analysis with compound database indexes.
                        </div>
                        <div className="text-[10px] font-mono text-neutral-400">
                          Dream target alignment: <span className="text-emerald-500 font-bold">Nvidia (Match: 67% âžœ 83%)</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Text Description (Right) */}
            <div className="lg:col-span-5 lg:order-1 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-500/10 bg-emerald-50 dark:bg-emerald-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#00c781]">
                08 Â· Map Maker Career Engine
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                A treasure map for
                <AnnotationText
                  text="your career path."
                  annotations={[{ word: "your", type: "underline", color: "#00c781" }, { word: "career", type: "underline", color: "#00c781" }, { word: "path", type: "underline", color: "#00c781" }]}
                  className="text-[#00c781]"
                />
              </h2>
              <p className="text-sm md:text-base text-neutral-500 dark:text-white/45 leading-relaxed font-medium">
                This engine draws a step-by-step career map for you! It looks closely at your dream jobs, figures out what skills you are missing, and writes a simple 4-week learning action guide. It even finds &quot;reachable dream companies&quot; where your current skills are just a tiny bit away from a perfect fit.
              </p>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Identifies key skill gaps by scanning target job lists
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Draws week-by-week homework plans to cover missing tools
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Highlights reachable match targets matching 55-70% score
                </li>
              </ul>
            </div>

          </div>
        </section>

        {/* 09: Curated Email Alerts */}
        <section id="email-alerts" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Text Description (Left) */}
            <div className="lg:col-span-5 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-sky-200 dark:border-sky-500/10 bg-sky-50 dark:bg-sky-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#38bdf8]">
                09 Â· Pigeon Post Alerts
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                Job matches delivered
                <AnnotationText
                  text="straight to your inbox."
                  annotations={[{ word: "straight", type: "underline", color: "#38bdf8" }, { word: "to", type: "underline", color: "#38bdf8" }, { word: "your", type: "underline", color: "#38bdf8" }, { word: "inbox", type: "underline", color: "#38bdf8" }]}
                  className="text-[#38bdf8]"
                />
              </h2>
              <div className="text-sm md:text-base text-neutral-500 dark:text-white/40 leading-relaxed font-medium">
                You don't need to check our website all day long! Whenever our Job Detective scans the web and finds a brand-new opening that fits your exact skills above a set score threshold, a friendly digital pigeon flies straight to your email inbox with a clean digest of your top 5 matches.
              </div>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
                  Integrated Resend HTML email builder digests
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
                  Triggers alerts only when matches cross your target threshold
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
                  Displays top 5 matched jobs directly in dark-themed email templates
                </li>
              </ul>
            </div>

            {/* Premium Vector Mockup Email Client Window (Right) */}
            <div className="lg:col-span-7">
              <div className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300">
                {renderBrowserHeader("Pigeon Post HTML Alert Mail", (
                  <span className="text-[#38bdf8] font-bold flex items-center gap-1.5 uppercase">
                    <Mail className="w-3.5 h-3.5" />
                    RESEND CLIENT ACTIVE
                  </span>
                ))}

                <div className="p-6 bg-neutral-900/60 text-left space-y-4 font-sans select-none">
                  {/* Fake Email Header */}
                  <div className="border-b border-white/[0.08] pb-3 text-[10px] font-mono text-neutral-400 space-y-1">
                    <div>From: <span className="text-white font-bold">ATLAS Alerts &lt;digest@atlas.com&gt;</span></div>
                    <div>To: <span className="text-white font-bold">jashvanth@email.com</span></div>
                    <div>Subject: <span className="text-[#38bdf8] font-bold">ðŸš€ 3 New High-Match Developer Positions Found!</span></div>
                  </div>

                  <div className="space-y-3 text-xs text-neutral-300">
                    <p className="leading-relaxed">
                      Hey Jashvanth! Our 4-hour pipeline checker just finished syncing. We found new positions matching your preferred threshold (75%+):
                    </p>

                    <div className="space-y-2.5">
                      <div className="flex justify-between items-center p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] text-xs">
                        <div>
                          <div className="font-bold text-white">Stripe</div>
                          <div className="text-neutral-400 text-[10px] font-medium">Staff Frontend Developer</div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-[#00c781] font-mono font-bold text-[9px] border border-emerald-500/20">95% Match</span>
                      </div>

                      <div className="flex justify-between items-center p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] text-xs">
                        <div>
                          <div className="font-bold text-white">Nvidia</div>
                          <div className="text-neutral-400 text-[10px] font-medium">CUDA Kernel Architect</div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-[#00c781] font-mono font-bold text-[9px] border border-emerald-500/20">88% Match</span>
                      </div>

                      <div className="flex justify-between items-center p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] text-xs">
                        <div>
                          <div className="font-bold text-white">SpaceX</div>
                          <div className="text-neutral-400 text-[10px] font-medium">Flight Software Lead</div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#5b73ff]/10 text-[#5b73ff] font-mono font-bold text-[9px] border border-[#5b73ff]/20">79% Match</span>
                      </div>
                    </div>

                    <p className="text-[9px] font-mono text-neutral-500 text-center pt-2">
                      Â© ATLAS Jobs. Manage alert settings in your Dashboard Preferences.
                    </p>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* 10: Adventure Tracker Board */}
        <section id="adventure-tracker" className="py-32 border-b border-neutral-100 dark:border-white/[0.02] bg-neutral-50/50 dark:bg-[#0c0c0c]/10 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-16 items-center font-sans">
            
            {/* Premium Vector Mockup Browser Window (Left) */}
            <div className="lg:col-span-7 lg:order-2">
              <div className="w-full rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c] shadow-[0_20px_50px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden transition-all duration-300">
                {renderBrowserHeader("Application Adventure Kanban Board", (
                  <span className="text-[9px] font-mono uppercase tracking-widest text-[#5b73ff] font-bold">Timeline tracker</span>
                ))}

                <div className="p-6 bg-neutral-50/30 dark:bg-black/10 text-left space-y-4">
                  {/* Kanban Columns */}
                  <div className="grid grid-cols-3 gap-3 text-[10px] font-mono select-none">
                    {/* Col 1: Wishlist */}
                    <div className="space-y-2.5">
                      <span className="text-neutral-400 block border-b border-neutral-200 dark:border-white/[0.06] pb-1 uppercase tracking-wider font-bold">WISHLIST</span>
                      <div className="min-h-16 relative">
                        <AnimatePresence>
                          {kanbanCol === 0 && (
                            <motion.div 
                              layoutId="kanban-card-works"
                              className="bg-white dark:bg-neutral-900 p-2.5 rounded-xl border border-neutral-200 dark:border-white/[0.04] shadow-sm flex flex-col gap-1 select-none"
                            >
                              <span className="font-bold text-neutral-800 dark:text-white flex items-center gap-1.5 text-[10px]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#ff4545]" />
                                SpaceX
                              </span>
                              <span className="text-neutral-400 text-[8px]">Flight Software</span>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    {/* Col 2: Applied */}
                    <div className="space-y-2.5">
                      <span className="text-neutral-400 block border-b border-neutral-200 dark:border-white/[0.06] pb-1 uppercase tracking-wider font-bold">APPLIED</span>
                      <div className="min-h-16 relative">
                        <AnimatePresence>
                          {kanbanCol === 1 && (
                            <motion.div 
                              layoutId="kanban-card-works"
                              className="bg-white dark:bg-neutral-900 p-2.5 rounded-xl border border-neutral-200 dark:border-white/[0.04] shadow-sm flex flex-col gap-1 select-none"
                            >
                              <span className="font-bold text-neutral-800 dark:text-white flex items-center gap-1.5 text-[10px]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#ff4545]" />
                                SpaceX
                              </span>
                              <span className="text-neutral-400 text-[8px]">Flight Software</span>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    {/* Col 3: Interviewing */}
                    <div className="space-y-2.5">
                      <span className="text-neutral-400 block border-b border-neutral-200 dark:border-white/[0.06] pb-1 uppercase tracking-wider font-bold">INTERVIEW</span>
                      <div className="min-h-16 relative">
                        <AnimatePresence>
                          {kanbanCol === 2 && (
                            <motion.div 
                              layoutId="kanban-card-works"
                              className="bg-white dark:bg-neutral-900 p-2.5 rounded-xl border border-neutral-200 dark:border-white/[0.04] shadow-sm flex flex-col gap-1 select-none"
                            >
                              <span className="font-bold text-neutral-800 dark:text-white flex items-center gap-1.5 text-[10px]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#ff4545]" />
                                SpaceX
                              </span>
                              <span className="text-neutral-400 text-[8px]">Flight Software</span>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-white/[0.02] border border-neutral-200/50 dark:border-white/[0.04] rounded-xl text-[9px] font-mono select-none text-neutral-400 text-center">
                    Glides cards automatically from column to column
                  </div>
                </div>
              </div>
            </div>

            {/* Text Description (Right) */}
            <div className="lg:col-span-5 lg:order-1 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-indigo-200 dark:border-indigo-500/10 bg-indigo-50 dark:bg-indigo-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#5b73ff]">
                10 Â· Adventure Tracker Board
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white flex flex-wrap gap-x-2">
                Track your search like
                <AnnotationText
                  text="a game board."
                  annotations={[{ word: "a", type: "circle", color: "#5b73ff" }, { word: "game", type: "circle", color: "#5b73ff" }, { word: "board", type: "circle", color: "#5b73ff" }]}
                  className="text-[#5b73ff]"
                />
              </h2>
              <div className="text-sm md:text-base text-neutral-500 dark:text-white/45 leading-relaxed font-medium">
                Keep track of your whole job search adventure like a fun, interactive board game! Watch your applications hop like gaming pieces from the 'Wishlist' column, slide over into 'Applied', jump up into 'Interviewing', and finally land on 'Offers!'
              </div>
              <ul className="space-y-2.5 text-xs md:text-sm text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Drag-and-drop columns help you stay organized
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Updates card placements when Direct Apply succeeds
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Visualizes progress from first click to offer letters
                </li>
              </ul>
            </div>

          </div>
        </section>

        {/* â”€â”€ Bento Grid Details Section â”€â”€ */}
        <section id="toolkit" className="py-28 px-6 relative z-10 bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto space-y-16">
            <div className="text-center space-y-4 max-w-xl mx-auto">
              <h2 className="font-display text-2xl md:text-4xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
                Engineered for Career Velocity
              </h2>
              <p className="text-xs md:text-sm text-neutral-500 dark:text-white/40 leading-relaxed font-medium">
                The tiny details that make applying to technical roles simple, quick, and safe.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-sans">
              {/* Card A: Secure Ingestion */}
              <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-[#0c0c0c]/80 p-6 space-y-4 text-left hover:-translate-y-1 transition-all duration-300 shadow-sm">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shadow-inner">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Privacy & Security First</h3>
                <p className="text-[11px] text-neutral-500 dark:text-white/45 leading-relaxed">
                  Your resume and credential data are encrypted in transit and at rest. We never sell, distribute, or leak your credentials to third-party listing services.
                </p>
              </div>

              {/* Card B: Fast Export */}
              <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-[#0c0c0c]/80 p-6 space-y-4 text-left hover:-translate-y-1 transition-all duration-300 shadow-sm">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 shadow-inner">
                  <Database className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Full Data Portability</h3>
                <p className="text-[11px] text-neutral-500 dark:text-white/45 leading-relaxed">
                  Backup your entire application timeline history, cover letters, resume matches, and communication transcripts in a clean CSV or JSON layout with one click.
                </p>
              </div>

              {/* Card C: Deep Analytics */}
              <div className="rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-[#0c0c0c]/80 p-6 space-y-4 text-left hover:-translate-y-1 transition-all duration-300 shadow-sm">
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-500 shadow-inner">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Pipeline Insights</h3>
                <p className="text-[11px] text-neutral-500 dark:text-white/45 leading-relaxed">
                  Track metrics on application response rates, ATS score mappings, and mock interview conversions to optimize your targeted approaches and timelines.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQs Section */}
        <section className="py-28 px-6 bg-white dark:bg-[#0a0a0a] transition-colors duration-300 font-sans">
          <div className="max-w-3xl mx-auto space-y-8">
            <h2 className="font-display text-2xl md:text-4xl font-extrabold text-center tracking-tight text-neutral-900 dark:text-white">
              Frequently Asked Questions
            </h2>
            
            <div className="space-y-3">
              {[
                {
                  q: "Is ATLAS safe to upload my resume?",
                  a: "Yes. ATLAS does not sell or distribute your resume data. We process and extract the text locally to optimize and score alignment against specific openings."
                },
                {
                  q: "How does the auto-apply optimizer run?",
                  a: "We use custom natural language processing algorithms to extract matching keys between descriptions and CV documents, highlighting relevant credentials and filtering unrelated boilerplate details."
                },
                {
                  q: "Can I download my cover letters?",
                  a: "Yes. Generated cover letters can be exported directly from your Application Tracker dashboard, allowing you to use them outside the portal."
                }
              ].map((item, idx) => (
                <div 
                  key={idx} 
                  className="rounded-xl border border-neutral-200 dark:border-white/[0.06] bg-white dark:bg-[#0c0c0c]/80 shadow-sm overflow-hidden transition-all duration-300"
                >
                  <button 
                    onClick={() => toggleFaq(idx)}
                    className="w-full p-4 text-left flex justify-between items-center font-bold text-xs md:text-sm text-neutral-800 dark:text-white cursor-pointer select-none"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform duration-300 ${faqOpen[idx] ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {faqOpen[idx] && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="px-4 pb-4 pt-1 text-xs text-neutral-500 dark:text-white/40 leading-relaxed border-t border-neutral-100 dark:border-white/[0.02]">
                          {item.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Footer */}
        <Footer />

      </div>
    </SmoothScrollProvider>
  );
}

