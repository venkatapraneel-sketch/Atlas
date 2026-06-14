"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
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
  BarChart3
} from "lucide-react";
import { SmoothScrollProvider } from "@/components/ui/SmoothScrollProvider";
import { NoiseBackground } from "@/components/ui/noise-background";
import FloatingDockDemo from "@/components/floating-dock-demo";
import ThemeToggle from "@/components/ui/ThemeToggle";
import Footer from "@/components/ui/Footer";

// Mock job list for live feed
const mockJobs = [
  { company: "OpenAI", role: "Research Engineer", time: "Just now", color: "#00c781" },
  { company: "Stripe", role: "Staff Frontend Developer", time: "3m ago", color: "#5b73ff" },
  { company: "SpaceX", role: "Flight Software Lead", time: "12m ago", color: "#ff4545" },
  { company: "Google", role: "Senior AI Resident", time: "28m ago", color: "#38bdf8" },
  { company: "Nvidia", role: "CUDA Kernel Architect", time: "44m ago", color: "#76b900" },
];

export default function HowItWorks() {
  const router = useRouter();

  // Core countdown timer state
  const [timeLeft, setTimeLeft] = useState({ h: 3, m: 59, s: 54 });
  
  // ATS Score animator state
  const [atsScore, setAtsScore] = useState(48);
  const [atsHovered, setAtsHovered] = useState(false);

  // Auto-Apply Submit loop states
  const [applyState, setApplyState] = useState<"idle" | "verifying" | "submitting" | "success">("idle");

  // Cover Letter Builder states
  const [selectedJob, setSelectedJob] = useState<"SpaceX" | "Stripe">("SpaceX");
  const [selectedTone, setSelectedTone] = useState<"Technical" | "Creative">("Technical");
  const [typedLetterText, setTypedLetterText] = useState("");

  // AI Interview chat loop
  const [chatMessages, setChatMessages] = useState<Array<{ sender: "ai" | "user" | "feedback"; text: string }>>([
    { sender: "ai", text: "Welcome to your SpaceX Technical Simulation. Can you explain how you would manage thread safety in a real-time embedded system?" }
  ]);
  const [interviewCycle, setInterviewCycle] = useState(0);

  // Kanban card stage transitions
  const [kanbanStage, setKanbanStage] = useState(0); // 0: Wishlist, 1: Applied, 2: Interviewing

  // FAQ accordion states
  const [faqOpen, setFaqOpen] = useState<Record<number, boolean>>({ 0: true });

  // 1. Live refresh countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.s > 0) return { ...prev, s: prev.s - 1 };
        if (prev.m > 0) return { h: prev.h, m: prev.m - 1, s: 59 };
        if (prev.h > 0) return { h: prev.h - 1, m: 59, s: 59 };
        return { h: 3, m: 59, s: 59 }; // reset
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 2. ATS Score & Checklist simulation
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (atsHovered) {
      interval = setInterval(() => {
        setAtsScore((prev) => (prev < 98 ? prev + 1 : 98));
      }, 15);
    } else {
      interval = setInterval(() => {
        setAtsScore((prev) => (prev > 48 ? prev - 2 : 48));
      }, 10);
    }
    return () => clearInterval(interval);
  }, [atsHovered]);

  // 3. Auto-Apply Button sequence loop
  useEffect(() => {
    const applyLoop = setInterval(() => {
      setApplyState((prev) => {
        if (prev === "idle") return "verifying";
        if (prev === "verifying") return "submitting";
        if (prev === "submitting") return "success";
        return "idle";
      });
    }, 3000);
    return () => clearInterval(applyLoop);
  }, []);

  // 4. Auto-typing Cover Letter triggered by selections
  useEffect(() => {
    let timer: NodeJS.Timeout;
    let index = 0;
    setTypedLetterText("");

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

    const textToType = templates[selectedJob][selectedTone];

    const type = () => {
      if (index < textToType.length) {
        setTypedLetterText((prev) => prev + textToType.charAt(index));
        index++;
        timer = setTimeout(type, 8);
      }
    };

    timer = setTimeout(type, 200);
    return () => clearTimeout(timer);
  }, [selectedJob, selectedTone]);

  // 5. AI Interview Simulation cycle
  useEffect(() => {
    const sequence: Array<{ sender: "ai" | "user" | "feedback"; text: string }> = [
      { sender: "user", text: "I implement atomic lock-free data queues and prioritize critical telemetry updates on separate high-priority hardware interrupts." },
      { sender: "feedback", text: "Score: 94/100\n+ Excellent C++ technical depth.\n+ Good focus on hardware priorities." },
      { sender: "ai", text: "Correct. Next question: How do you handle transient signal noise in communication buses?" }
    ];

    const interval = setInterval(() => {
      const currentStep = interviewCycle % 4;
      if (currentStep === 0) {
        setChatMessages([
          { sender: "ai", text: "Welcome to your SpaceX Technical Simulation. Can you explain how you would manage thread safety in a real-time embedded system?" }
        ]);
      } else {
        setChatMessages((prev) => [...prev, sequence[currentStep - 1]]);
      }
      setInterviewCycle((prev) => prev + 1);
    }, 4500);

    return () => clearInterval(interval);
  }, [interviewCycle]);

  // 6. Kanban column transition cycle
  useEffect(() => {
    const interval = setInterval(() => {
      setKanbanStage((prev) => (prev + 1) % 3);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Format time string
  const formatTime = (t: { h: number; m: number; s: number }) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(t.h)}h ${pad(t.m)}m ${pad(t.s)}s`;
  };

  const toggleFaq = (index: number) => {
    setFaqOpen((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  return (
    <SmoothScrollProvider>
      <div className="relative min-h-screen bg-white dark:bg-[#0a0a0a] text-neutral-900 dark:text-white transition-colors duration-700 ease-in-out">
        
        {/* ── Premium Top Header ── */}
        <header className="fixed top-0 left-0 w-full z-50 border-b border-neutral-200 dark:border-white/[0.04] bg-white/60 dark:bg-[#030303]/40 backdrop-blur-md transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between relative">
            <Link href="/" className="flex items-center gap-2 group">
              <svg className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(91,115,255,0.2)] group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="logo-grad-works-v3" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5b73ff" />
                    <stop offset="100%" stopColor="#00c781" />
                  </linearGradient>
                </defs>
                <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#logo-grad-works-v3)" />
                <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#logo-grad-works-v3)" />
                <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#logo-grad-works-v3)" />
              </svg>
              <span className="font-display font-bold text-lg text-neutral-900 dark:text-white tracking-tight">
                ATLAS
              </span>
            </Link>

            <div className="hidden md:block absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-50">
              <FloatingDockDemo />
            </div>

            <div className="flex items-center gap-3">
              <ThemeToggle />
              <NoiseBackground
                containerClassName="w-fit p-[1.5px] rounded-xl bg-transparent dark:bg-transparent shadow-none dark:shadow-none"
                gradientColors={["#5b73ff", "#00c781", "#38bdf8"]}
              >
                <button
                  onClick={() => router.push("/dashboard/upload")}
                  className="group flex items-center gap-2 px-5 py-2.5 rounded-[10px] text-xs font-semibold
                             text-white bg-black/95 hover:bg-black/85 cursor-pointer transition-all active:scale-[0.98]"
                >
                  Understand ATLAS! <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </NoiseBackground>
            </div>
          </div>
        </header>

        {/* ── Hero section with dynamic light/dark sky background ── */}
        <section className="relative pt-32 pb-20 px-6 overflow-hidden transition-all duration-500 isolate">
          
          {/* Light Theme Sky Background Layer */}
          <div 
            className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-100 dark:opacity-0 transition-opacity duration-1000 ease-in-out -z-20"
            style={{ backgroundImage: `url('/sky_clouds.png')` }}
          />

          {/* Dark Theme Night Sky Background Layer */}
          <div 
            className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-0 dark:opacity-100 transition-opacity duration-1000 ease-in-out -z-20"
            style={{ backgroundImage: `url('/night_clouds.png')` }}
          />
          
          {/* Light Theme Gradient Overlay Layer */}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/50 to-white opacity-100 dark:opacity-0 transition-opacity duration-1000 ease-in-out -z-10" />

          {/* Dark Theme Gradient Overlay Layer */}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#0a0a0a] opacity-0 dark:opacity-100 transition-opacity duration-1000 ease-in-out -z-10" />

          <div className="max-w-4xl mx-auto text-center space-y-6 relative z-10">
            {/* Announcement Ribbon */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-300/60 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#5b73ff] shadow-sm backdrop-blur-sm">
              <Zap className="w-3.5 h-3.5 fill-[#5b73ff]/20 animate-pulse" /> NEW: AI-POWERED DIRECT SUBMIT PIPELINE
            </div>

            <h1 className="font-display text-4xl md:text-7xl font-extrabold tracking-tight leading-[1.05] text-neutral-900 dark:text-white">
              The ultimate platform for candidates to land their <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#5b73ff] to-[#00c781] italic">dream role</span>.
            </h1>
            
            <p className="text-sm md:text-lg text-neutral-600 dark:text-white/45 max-w-2xl mx-auto leading-relaxed">
              ATLAS is the only search engine that aggregates active developer job openings, optimizes resumes with custom keyword mapping, and guides you through technical simulations.
            </p>

            {/* Action Buttons */}
            <div className="flex items-center justify-center gap-4 pt-4">
              <button
                onClick={() => router.push("/dashboard/upload")}
                className="flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#5b73ff] to-[#00c781] hover:opacity-95 shadow-md cursor-pointer transition-all active:scale-[0.98]"
              >
                Get started free
              </button>
              <a
                href="#toolkit"
                className="flex items-center gap-1.5 px-6 py-3 rounded-xl text-xs font-semibold border border-neutral-300 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.02] hover:bg-neutral-50 dark:hover:bg-white/[0.05] text-neutral-700 dark:text-white transition-all cursor-pointer shadow-sm"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> See how it works
              </a>
            </div>

            {/* Laptop Mockup Display */}
            <div className="pt-16 max-w-4xl mx-auto relative group">
              {/* Outer screen shell */}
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

        {/* ── Corporate Partner Ticker ── */}
        <section className="py-12 border-y border-neutral-200 dark:border-white/[0.04] bg-neutral-50/50 dark:bg-[#0c0c0c]/20 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 text-center space-y-4">
            <p className="text-[10px] uppercase font-mono tracking-[0.15em] text-neutral-400 dark:text-white/30">
              Empowering candidates from top ecosystems into teams like
            </p>
            {/* Simple centered layout placeholder representing brand targets */}
            <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16 opacity-40 dark:opacity-20 select-none grayscale">
              <span className="font-display font-extrabold text-lg tracking-widest">OPENAI</span>
              <span className="font-display font-extrabold text-lg tracking-widest">STRIPE</span>
              <span className="font-display font-bold text-lg tracking-wider">SPACEX</span>
              <span className="font-display font-bold text-lg tracking-tight">GOOGLE</span>
              <span className="font-display font-extrabold text-lg tracking-wide">NVIDIA</span>
            </div>
          </div>
        </section>

        {/* ── Detailed Alternating Feature Rows ── */}
        <section id="live-refresh" className="py-20 border-b border-neutral-100 dark:border-white/[0.02] bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-blue-200 dark:border-blue-500/10 bg-blue-50 dark:bg-blue-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#5b73ff]">
                01 · Live Sync Data
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white">
                Scraped and synced <span className="text-[#5b73ff]">every 4 hours</span>.
              </h2>
              <p className="text-xs md:text-sm text-neutral-500 dark:text-white/40 leading-relaxed">
                Never apply to an expired job listing again. Our custom web scraper crawls high-volume company portals, developer job boards, and VC pipelines, filtering and uploading live positions every 4 hours to eliminate expired links.
              </p>
              <ul className="space-y-2 text-xs text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Crawls company job boards and portfolios directly
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Removes dead links and expired pages automatically
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Real-time sync countdown timer updates instantly
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7">
              <div className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
                <div className="border border-neutral-200 dark:border-white/[0.06] rounded-xl bg-neutral-50 dark:bg-[#111] overflow-hidden p-4 space-y-3 shadow-sm transition-colors duration-300">
                  <div className="flex justify-between items-center text-xs border-b border-neutral-200 dark:border-white/[0.06] pb-2">
                    <span className="font-tech text-[#00c781] flex items-center gap-1.5 font-bold uppercase tracking-wider">
                      <span className="w-2 h-2 rounded-full bg-[#00c781] animate-ping" />
                      Live Feed
                    </span>
                    <span className="font-mono text-neutral-400 text-[10px] flex items-center gap-1">
                      Next Sync: <span className="font-bold text-neutral-600 dark:text-neutral-200 font-tech">{formatTime(timeLeft)}</span>
                    </span>
                  </div>
                  
                  {/* Simulated list */}
                  <div className="space-y-2">
                    {mockJobs.map((job, idx) => (
                      <div key={idx} className="flex justify-between items-center p-2.5 rounded-lg bg-white dark:bg-black/40 border border-neutral-200/50 dark:border-white/[0.04] text-[11px] shadow-sm transition-transform hover:translate-x-1 duration-200">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: job.color }} />
                          <span className="font-bold text-neutral-800 dark:text-white">{job.company}</span>
                          <span className="text-neutral-400">·</span>
                          <span className="text-neutral-500 dark:text-neutral-300">{job.role}</span>
                        </div>
                        <span className="font-mono text-neutral-400 text-[10px]">{job.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Step 2: Keyword ATS Resume Optimizer */}
        <section id="ats-optimizer" className="py-20 border-b border-neutral-100 dark:border-white/[0.02] bg-neutral-50/50 dark:bg-[#0c0c0c]/10 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 lg:order-2 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-500/10 bg-emerald-50 dark:bg-emerald-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#00c781]">
                02 · Intelligent Matching
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white">
                Optimize your ATS score <span className="text-[#00c781]">in real time</span>.
              </h2>
              <p className="text-xs md:text-sm text-neutral-500 dark:text-white/40 leading-relaxed">
                ATS screeners filter out more than 75% of qualified resumes. ATLAS parses target job descriptions, extracts essential developer skills, filters out generic phrases, and highlights candidate qualification gaps dynamically.
              </p>
              <ul className="space-y-2 text-xs text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Dynamic skill analysis matches role descriptors
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Actionable checklists target bullet improvements
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Hover over the card to simulate real-time scoring
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7 lg:order-1">
              <div 
                onMouseEnter={() => setAtsHovered(true)}
                onMouseLeave={() => setAtsHovered(false)}
                className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 cursor-default"
              >
                {/* Score ring and dynamic checklist */}
                <div className="flex flex-col p-6 rounded-xl bg-neutral-50 dark:bg-[#111] border border-neutral-200 dark:border-white/[0.06] relative shadow-sm transition-colors duration-300">
                  <div className="flex flex-col sm:flex-row items-center gap-6 justify-center">
                    <div className="relative w-24 h-24 flex items-center justify-center flex-shrink-0">
                      <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                        <circle 
                          cx="50" cy="50" r="40" 
                          className="stroke-neutral-200 dark:stroke-neutral-800" 
                          strokeWidth="8" fill="none" 
                        />
                        <circle 
                          cx="50" cy="50" r="40" 
                          className="stroke-[#00c781] transition-all duration-100" 
                          strokeWidth="8" fill="none" 
                          strokeDasharray={251.2}
                          strokeDashoffset={251.2 - (251.2 * atsScore) / 100}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute text-center">
                        <span className="font-tech text-xl font-black text-neutral-800 dark:text-white">{atsScore}%</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-[10px] font-mono flex-1 text-left select-none">
                      <div className="flex items-center gap-1.5 text-neutral-400">
                        {atsScore >= 60 ? <Check className="w-3.5 h-3.5 text-[#00c781]" /> : <div className="w-3.5 h-3.5 border border-neutral-300 dark:border-neutral-700 rounded-sm" />}
                        <span className={atsScore >= 60 ? "text-[#00c781] font-bold" : ""}>Quantify achievements (+12%)</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-neutral-400">
                        {atsScore >= 75 ? <Check className="w-3.5 h-3.5 text-[#00c781]" /> : <div className="w-3.5 h-3.5 border border-neutral-300 dark:border-neutral-700 rounded-sm" />}
                        <span className={atsScore >= 75 ? "text-[#00c781] font-bold" : ""}>Inject C++ threads (+15%)</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-neutral-400">
                        {atsScore >= 88 ? <Check className="w-3.5 h-3.5 text-[#00c781]" /> : <div className="w-3.5 h-3.5 border border-neutral-300 dark:border-neutral-700 rounded-sm" />}
                        <span className={atsScore >= 88 ? "text-[#00c781] font-bold" : ""}>Remove BS bullet points (+8%)</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-neutral-400">
                        {atsScore >= 95 ? <Check className="w-3.5 h-3.5 text-[#00c781]" /> : <div className="w-3.5 h-3.5 border border-neutral-300 dark:border-neutral-700 rounded-sm" />}
                        <span className={atsScore >= 95 ? "text-[#00c781] font-bold" : ""}>Formulate active verbs (+10%)</span>
                      </div>
                    </div>
                  </div>
                  
                  <span className="text-[9px] font-mono text-neutral-400 mt-4 text-center">
                    {atsHovered ? "Recalculating ATS telemetry..." : "Hover to trigger optimization"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Step 3: One-Click Auto Apply */}
        <section id="auto-apply" className="py-20 border-b border-neutral-100 dark:border-white/[0.02] bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-orange-200 dark:border-orange-500/10 bg-orange-50 dark:bg-orange-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#ff4545]">
                03 · Pipeline Accelerator
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white">
                One-click <span className="text-[#ff4545]">direct submit</span>.
              </h2>
              <p className="text-xs md:text-sm text-neutral-500 dark:text-white/40 leading-relaxed">
                Bypass repetitive input fields, profile setups, and tedious verification screens. Send your parsed resume directly through targeted portal backend integrations, submitting credentials in seconds.
              </p>
              <ul className="space-y-2 text-xs text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  Removes multi-page application form fatigue
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  Parses and maps input fields dynamically
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                  Automatic success responses loaded in dashboard
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7">
              <div className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
                {/* Submit portal mockup button loop */}
                <div className="p-6 rounded-xl bg-neutral-50 dark:bg-[#111] border border-neutral-200 dark:border-white/[0.06] flex flex-col items-center justify-center relative h-36 shadow-sm select-none transition-colors duration-300">
                  <AnimatePresence mode="wait">
                    {applyState === "idle" && (
                      <motion.button
                        key="idle"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        className="w-full py-3 rounded-lg font-mono text-[10px] uppercase font-bold tracking-widest bg-gradient-to-r from-[#5b73ff] to-[#00c781] text-white hover:opacity-95 shadow active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MousePointerClick className="w-3.5 h-3.5" /> Direct Submit
                      </motion.button>
                    )}
                    {applyState === "verifying" && (
                      <motion.div
                        key="verifying"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        className="text-center font-mono text-[9px] text-neutral-500 dark:text-neutral-400 space-y-2 flex flex-col items-center"
                      >
                        <RefreshCw className="w-5 h-5 text-[#5b73ff] animate-spin" />
                        <span>Verifying Portal Schema...</span>
                      </motion.div>
                    )}
                    {applyState === "submitting" && (
                      <motion.div
                        key="submitting"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        className="text-center font-mono text-[9px] text-neutral-500 dark:text-neutral-400 space-y-2 flex flex-col items-center"
                      >
                        <RefreshCw className="w-5 h-5 text-[#00c781] animate-spin" />
                        <span>Injecting Optimized Resume Parameters...</span>
                      </motion.div>
                    )}
                    {applyState === "success" && (
                      <motion.div
                        key="success"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="text-center font-mono text-[9px] text-[#00c781] space-y-1.5 flex flex-col items-center"
                      >
                        <div className="w-7 h-7 rounded-full bg-[#00c781]/10 border border-[#00c781]/20 flex items-center justify-center text-[#00c781]">
                          <Check className="w-4 h-4" strokeWidth={3} />
                        </div>
                        <span className="font-bold">Application Sent Successfully!</span>
                        <span className="text-[8px] text-neutral-400">Portal response: 201 Created</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Step 4: Personalized Cover Letters */}
        <section id="cover-letters" className="py-20 border-b border-neutral-100 dark:border-white/[0.02] bg-neutral-50/50 dark:bg-[#0c0c0c]/10 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 lg:order-2 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-pink-200 dark:border-pink-500/10 bg-pink-50 dark:bg-pink-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-pink-500">
                04 · Personalization Engine
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white">
                Custom cover letters. <span className="text-pink-500">Zero AI boilerplate</span>.
              </h2>
              <p className="text-xs md:text-sm text-neutral-500 dark:text-white/40 leading-relaxed">
                Standard AI cover letters read like dry templates. ATLAS drafts letters tailored to the target team. It highlights your technical architecture projects (e.g. real-time control, financial websockets) to match specific criteria.
              </p>
              <ul className="space-y-2 text-xs text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
                  Toggle company targets (SpaceX vs Stripe)
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
                  Toggle developer tones (Technical vs Creative)
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-500" />
                  Watch the text compile characters dynamically
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7 lg:order-1">
              <div className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
                {/* Split screen mockup container */}
                <div className="border border-neutral-200 dark:border-white/[0.06] rounded-xl bg-neutral-50 dark:bg-[#111] overflow-hidden flex flex-col h-52 text-[10px] font-mono shadow-sm transition-colors duration-300">
                  {/* Selections bar */}
                  <div className="flex border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-100 dark:bg-white/[0.02] p-1.5 justify-between items-center gap-2 select-none">
                    {/* Job toggle */}
                    <div className="flex gap-1">
                      <button 
                        onClick={() => setSelectedJob("SpaceX")}
                        className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${selectedJob === "SpaceX" ? "bg-black text-white dark:bg-white dark:text-black font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        SpaceX
                      </button>
                      <button 
                        onClick={() => setSelectedJob("Stripe")}
                        className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${selectedJob === "Stripe" ? "bg-black text-white dark:bg-white dark:text-black font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        Stripe
                      </button>
                    </div>
                    {/* Tone toggle */}
                    <div className="flex gap-1">
                      <button 
                        onClick={() => setSelectedTone("Technical")}
                        className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${selectedTone === "Technical" ? "bg-[#5b73ff]/20 text-[#5b73ff] border border-[#5b73ff]/30 font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        Tech
                      </button>
                      <button 
                        onClick={() => setSelectedTone("Creative")}
                        className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${selectedTone === "Creative" ? "bg-[#00c781]/20 text-[#00c781] border border-[#00c781]/30 font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                      >
                        Creative
                      </button>
                    </div>
                  </div>

                  <div className="p-3 text-neutral-700 dark:text-neutral-300 leading-relaxed flex-1 overflow-y-auto whitespace-pre-wrap select-none text-left">
                    {typedLetterText}
                    <span className="w-1.5 h-3.5 bg-[#00c781] inline-block animate-pulse ml-0.5" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Step 5: Practice Mock Interviews */}
        <section id="mock-interviews" className="py-20 border-b border-neutral-100 dark:border-white/[0.02] bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-purple-200 dark:border-purple-500/10 bg-purple-50 dark:bg-purple-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#a78bfa]">
                05 · Preparation Portal
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white">
                Targeted <span className="text-[#a78bfa]">AI mock simulations</span>.
              </h2>
              <p className="text-xs md:text-sm text-neutral-500 dark:text-white/40 leading-relaxed">
                Prepare with live technical and communication loops tailored specifically to the target role. The simulation poses relevant systems challenges, analyzes your answer for correctness and terminology, and gives direct transcript grading feedback.
              </p>
              <ul className="space-y-2 text-xs text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  Prompts change based on target company requirements
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  Instant transcript analysis scores response quality
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  Actionable technical feedback points highlight gaps
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7">
              <div className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
                {/* Chat Simulation Area */}
                <div className="border border-neutral-200 dark:border-white/[0.06] rounded-xl bg-neutral-50 dark:bg-[#111] overflow-hidden flex flex-col h-56 text-[11px] shadow-sm transition-colors duration-300">
                  <div className="p-2 border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-50 dark:bg-white/[0.02] flex items-center justify-between font-mono text-[9px] text-neutral-400">
                    <span>INTERFACE: INTERVIEW_BOT_v1.0</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00c781] animate-pulse" />
                  </div>
                  <div className="p-3 overflow-y-auto space-y-2 flex-1 font-mono text-left">
                    <AnimatePresence>
                      {chatMessages.map((msg, idx) => {
                        if (msg.sender === "ai") {
                          return (
                            <motion.div 
                              key={idx} 
                              initial={{ opacity: 0, x: -10 }} 
                              animate={{ opacity: 1, x: 0 }}
                              className="bg-neutral-100 dark:bg-white/[0.03] text-neutral-700 dark:text-white/80 p-2 rounded-lg max-w-[85%] border border-neutral-200 dark:border-white/[0.02]"
                            >
                              <span className="text-[#5b73ff] font-bold">AI: </span>{msg.text}
                            </motion.div>
                          );
                        } else if (msg.sender === "user") {
                          return (
                            <motion.div 
                              key={idx} 
                              initial={{ opacity: 0, x: 10 }} 
                              animate={{ opacity: 1, x: 0 }}
                              className="bg-blue-500/10 text-neutral-800 dark:text-neutral-200 p-2 rounded-lg max-w-[85%] ml-auto text-right border border-blue-500/20"
                            >
                              <span className="text-[#00c781] font-bold">You: </span>{msg.text}
                            </motion.div>
                          );
                        } else {
                          return (
                            <motion.div 
                              key={idx} 
                              initial={{ opacity: 0, scale: 0.95 }} 
                              animate={{ opacity: 1, scale: 1 }}
                              className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 p-2.5 rounded-lg border border-emerald-500/20 max-w-[95%] mx-auto whitespace-pre-line text-xs"
                            >
                              <span className="font-bold">✓ FEEDBACK ANALYSIS:</span><br />
                              {msg.text}
                            </motion.div>
                          );
                        }
                      })}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Step 6: Visual Pipeline Kanban Dashboard */}
        <section id="kanban-tracker" className="py-20 border-b border-neutral-100 dark:border-white/[0.02] bg-neutral-50/50 dark:bg-[#0c0c0c]/10 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 lg:order-2 space-y-6 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-indigo-200 dark:border-indigo-500/10 bg-indigo-50 dark:bg-indigo-500/5 text-[10px] font-mono uppercase tracking-[0.08em] text-[#5b73ff]">
                06 · Application Tracker
              </div>
              <h2 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-neutral-900 dark:text-white">
                Drag-and-drop <span className="text-[#5b73ff]">pipeline control</span>.
              </h2>
              <p className="text-xs md:text-sm text-neutral-500 dark:text-white/40 leading-relaxed">
                Keep track of all submissions and interview pipelines in a clean, visual workflow. Monitor stages automatically as positions advance from Wishlist to Applied, Mock Interviews, and final Offers.
              </p>
              <ul className="space-y-2 text-xs text-neutral-600 dark:text-white/60 font-medium">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Visual pipeline updates dynamically in real time
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Integrates directly with direct auto apply listings
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                  Manage deadlines, mock sessions, and feedback cards
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7 lg:order-1">
              <div className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-neutral-50/50 dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
                {/* Simulated Kanban Columns */}
                <div className="border border-neutral-200 dark:border-white/[0.06] rounded-xl bg-neutral-50 dark:bg-[#111] p-3 grid grid-cols-3 gap-3 text-[10px] shadow-sm select-none transition-colors duration-300">
                  {/* Column 1: Wishlist */}
                  <div className="space-y-2 text-left">
                    <span className="font-mono text-neutral-400 block border-b border-neutral-200 dark:border-white/[0.06] pb-1 uppercase tracking-wider font-bold">WISHLIST</span>
                    <div className="min-h-16 relative">
                      <AnimatePresence>
                        {kanbanStage === 0 && (
                          <motion.div 
                            layoutId="kanban-card-works"
                            className="bg-white dark:bg-[#181818] p-2 rounded-lg border border-neutral-200 dark:border-white/[0.04] shadow-sm flex flex-col gap-1 select-none"
                          >
                            <span className="font-bold text-neutral-800 dark:text-white flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#ff4545]" />
                              SpaceX
                            </span>
                            <span className="text-neutral-400 text-[8px]">Flight Software Lead</span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Column 2: Applied */}
                  <div className="space-y-2 text-left">
                    <span className="font-mono text-neutral-400 block border-b border-neutral-200 dark:border-white/[0.06] pb-1 uppercase tracking-wider font-bold">APPLIED</span>
                    <div className="min-h-16 relative">
                      <AnimatePresence>
                        {kanbanStage === 1 && (
                          <motion.div 
                            layoutId="kanban-card-works"
                            className="bg-white dark:bg-[#181818] p-2 rounded-lg border border-neutral-200 dark:border-white/[0.04] shadow-sm flex flex-col gap-1 select-none"
                          >
                            <span className="font-bold text-neutral-800 dark:text-white flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#ff4545]" />
                              SpaceX
                            </span>
                            <span className="text-neutral-400 text-[8px]">Flight Software Lead</span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Column 3: Interviewing */}
                  <div className="space-y-2 text-left">
                    <span className="font-mono text-neutral-400 block border-b border-neutral-200 dark:border-white/[0.06] pb-1 uppercase tracking-wider font-bold">INTERVIEW</span>
                    <div className="min-h-16 relative">
                      <AnimatePresence>
                        {kanbanStage === 2 && (
                          <motion.div 
                            layoutId="kanban-card-works"
                            className="bg-white dark:bg-[#181818] p-2 rounded-lg border border-neutral-200 dark:border-white/[0.04] shadow-sm flex flex-col gap-1 select-none"
                          >
                            <span className="font-bold text-neutral-800 dark:text-white flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#ff4545]" />
                              SpaceX
                            </span>
                            <span className="text-neutral-400 text-[8px]">Flight Software Lead</span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Bento Grid Summary Section ── */}
        <section id="toolkit" className="py-24 px-6 relative z-10 bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
          <div className="max-w-6xl mx-auto space-y-16">
            <div className="text-center space-y-4 max-w-xl mx-auto">
              <h2 className="font-display text-2xl md:text-4xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
                Engineered for Career Velocity
              </h2>
              <p className="text-xs md:text-sm text-neutral-500 dark:text-white/40 leading-relaxed">
                The fine details that speed up your tech application pipeline while maintaining high quality standards.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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

        {/* FAQs / Frequently Asked Questions block */}
        <section className="py-24 px-6 bg-white dark:bg-[#0a0a0a] transition-colors duration-300">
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

        {/* ── Premium Footer ── */}
        <Footer />

      </div>
    </SmoothScrollProvider>
  );
}
