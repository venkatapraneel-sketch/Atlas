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
  ChevronRight,
  MousePointerClick,
  Check,
  CheckSquare,
  Square,
  Play
} from "lucide-react";
import { SmoothScrollProvider } from "@/components/ui/SmoothScrollProvider";
import { NoiseBackground } from "@/components/ui/noise-background";
import FloatingDockDemo from "@/components/floating-dock-demo";
import ThemeToggle from "@/components/ui/ThemeToggle";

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

  return (
    <SmoothScrollProvider>
      <div className="relative min-h-screen bg-neutral-50 dark:bg-[#0a0a0a] text-neutral-900 dark:text-white transition-colors duration-300">
        
        {/* ── Premium Top Header ── */}
        <header className="fixed top-0 left-0 w-full z-50 border-b border-neutral-200 dark:border-white/[0.04] bg-white/40 dark:bg-[#030303]/40 backdrop-blur-md transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between relative">
            <Link href="/" className="flex items-center gap-2 group">
              <svg className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(91,115,255,0.2)] group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="logo-grad-works-v2" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5b73ff" />
                    <stop offset="100%" stopColor="#00c781" />
                  </linearGradient>
                </defs>
                <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#logo-grad-works-v2)" />
                <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#logo-grad-works-v2)" />
                <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#logo-grad-works-v2)" />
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

        {/* Ambient background glows */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[600px] bg-[radial-gradient(circle_at_top,rgba(91,115,255,0.06),rgba(0,199,129,0.02),transparent_60%)] pointer-events-none -z-10" />

        {/* ── Main Content Container ── */}
        <main className="max-w-6xl mx-auto px-6 pt-32 pb-24 relative z-10">
          
          {/* Hero Header */}
          <div className="text-center max-w-2xl mx-auto mb-20 space-y-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-white/[0.02] text-[10px] font-mono uppercase tracking-[0.08em] text-[#5b73ff] shadow-sm">
              <Zap className="w-3.5 h-3.5 fill-[#5b73ff]/20 animate-pulse" /> Under the Hood
            </div>
            <h1 className="font-display text-4xl md:text-6xl font-extrabold tracking-tight leading-[1.05] bg-clip-text text-transparent bg-gradient-to-r from-neutral-900 via-neutral-800 to-neutral-500 dark:from-white dark:via-white dark:to-white/60">
              The Complete AI Career Engine.
            </h1>
            <p className="text-sm md:text-base text-neutral-500 dark:text-white/45 leading-relaxed">
              Explore the detailed technical workflows that handle resume optimization, continuous portal scraping, auto-apply submissions, and pipeline dashboard tracking.
            </p>
          </div>

          {/* Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Card 1: 4-Hour Job Refresh Pipeline */}
            <div className="md:col-span-2 group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 shadow-inner">
                  <RefreshCw className="w-5 h-5 animate-spin" style={{ animationDuration: '6s' }} />
                </div>
                <h3 className="text-lg font-bold font-display">4-Hour Live Job Refresh</h3>
                <p className="text-xs text-neutral-500 dark:text-white/40 leading-relaxed max-w-md">
                  Our custom web scraper crawls high-volume company portals, developer job boards, and VC pipelines, filtering and uploading live positions every 4 hours to eliminate expired links.
                </p>
              </div>

              {/* Live listing visual mockup */}
              <div className="mt-8 border border-neutral-200 dark:border-white/[0.06] rounded-xl bg-neutral-50 dark:bg-[#111] overflow-hidden p-4 space-y-3 shadow-inner">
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
                    <div key={idx} className="flex justify-between items-center p-2 rounded-lg bg-white dark:bg-black/40 border border-neutral-200/50 dark:border-white/[0.04] text-[11px] transition-transform hover:translate-x-1 duration-200">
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

            {/* Card 2: Custom Resume Optimizer */}
            <div 
              onMouseEnter={() => setAtsHovered(true)}
              onMouseLeave={() => setAtsHovered(false)}
              className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 cursor-default"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shadow-inner">
                  <FileText className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold font-display">Keyword ATS Optimizer</h3>
                <p className="text-xs text-neutral-500 dark:text-white/40 leading-relaxed">
                  ATLAS analyzes target descriptions, extracts required qualifications, removes boilerplate details, and matches key concepts to optimize resume visibility.
                </p>
              </div>

              {/* Score ring and dynamic checklist */}
              <div className="mt-8 flex flex-col p-4 rounded-xl bg-neutral-50 dark:bg-[#111] border border-neutral-200 dark:border-white/[0.06] relative shadow-inner">
                <div className="flex items-center gap-4 justify-center">
                  <div className="relative w-20 h-20 flex items-center justify-center flex-shrink-0">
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
                      <span className="font-tech text-lg font-black text-neutral-800 dark:text-white">{atsScore}%</span>
                    </div>
                  </div>

                  <div className="space-y-1 text-[9px] font-mono flex-1 text-left select-none">
                    <div className="flex items-center gap-1.5 text-neutral-400">
                      {atsScore >= 60 ? <Check className="w-3 h-3 text-[#00c781]" /> : <div className="w-3 h-3 border border-neutral-300 rounded-sm" />}
                      <span className={atsScore >= 60 ? "text-[#00c781] font-bold" : ""}>Quantify achievements (+12%)</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-neutral-400">
                      {atsScore >= 75 ? <Check className="w-3 h-3 text-[#00c781]" /> : <div className="w-3 h-3 border border-neutral-300 rounded-sm" />}
                      <span className={atsScore >= 75 ? "text-[#00c781] font-bold" : ""}>Inject C++ threads (+15%)</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-neutral-400">
                      {atsScore >= 88 ? <Check className="w-3 h-3 text-[#00c781]" /> : <div className="w-3 h-3 border border-neutral-300 rounded-sm" />}
                      <span className={atsScore >= 88 ? "text-[#00c781] font-bold" : ""}>Remove BS bullet points (+8%)</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-neutral-400">
                      {atsScore >= 95 ? <Check className="w-3 h-3 text-[#00c781]" /> : <div className="w-3 h-3 border border-neutral-300 rounded-sm" />}
                      <span className={atsScore >= 95 ? "text-[#00c781] font-bold" : ""}>Formulate active verbs (+10%)</span>
                    </div>
                  </div>
                </div>
                
                <span className="text-[9px] font-mono text-neutral-400 mt-4 text-center">
                  {atsHovered ? "Recalculating ATS telemetry..." : "Hover to trigger optimization"}
                </span>
              </div>
            </div>

            {/* Card 3: Practice Mock Interviews */}
            <div className="md:col-span-2 group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-500 shadow-inner">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold font-display">Targeted AI Interviewer</h3>
                <p className="text-xs text-neutral-500 dark:text-white/40 leading-relaxed max-w-md">
                  Practice simulated interview loops tailored specifically to the target company. The system returns role-specific prompts and gives transcript feedback on technical accuracy and communication.
                </p>
              </div>

              {/* Chat Simulation Area */}
              <div className="mt-8 border border-neutral-200 dark:border-white/[0.06] rounded-xl bg-neutral-50 dark:bg-[#111] overflow-hidden flex flex-col h-48 text-[11px] shadow-inner">
                <div className="p-2 border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-100 dark:bg-white/[0.02] flex items-center justify-between font-mono text-[9px] text-neutral-400">
                  <span>INTERFACE: INTERVIEW_BOT_v1.0</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00c781] animate-pulse" />
                </div>
                <div className="p-3 overflow-y-auto space-y-2 flex-1 font-mono">
                  <AnimatePresence>
                    {chatMessages.map((msg, idx) => {
                      if (msg.sender === "ai") {
                        return (
                          <motion.div 
                            key={idx} 
                            initial={{ opacity: 0, x: -10 }} 
                            animate={{ opacity: 1, x: 0 }}
                            className="bg-neutral-200/50 dark:bg-white/[0.03] text-neutral-700 dark:text-white/80 p-2 rounded-lg max-w-[85%] border border-neutral-300/30 dark:border-white/[0.02]"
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

            {/* Card 4: One-Click Apply with Live Submission State */}
            <div className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-500 shadow-inner">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold font-display">One-Click Auto Apply</h3>
                <p className="text-xs text-neutral-500 dark:text-white/40 leading-relaxed">
                  Bypass repetitive input screens. Click direct submit to send your credentials directly through portal links.
                </p>
              </div>

              {/* Submit portal mockup button loop */}
              <div className="mt-8 p-4 rounded-xl bg-neutral-50 dark:bg-[#111] border border-neutral-200 dark:border-white/[0.06] flex flex-col items-center justify-center relative h-36 shadow-inner select-none">
                <AnimatePresence mode="wait">
                  {applyState === "idle" && (
                    <motion.button
                      key="idle"
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className="w-full py-2.5 rounded-lg font-mono text-[10px] uppercase font-bold tracking-widest bg-gradient-to-r from-[#5b73ff] to-[#00c781] text-white hover:opacity-95 shadow active:scale-[0.98] transition-all flex items-center justify-center gap-1.5"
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

            {/* Card 5: Auto-Writing Cover Letters */}
            <div className="group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-500 shadow-inner">
                  <Terminal className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold font-display">Personalized Cover Letters</h3>
                <p className="text-xs text-neutral-500 dark:text-white/40 leading-relaxed">
                  Generates an instantly customized cover letter mapping your qualifications directly to key tech requirements.
                </p>
              </div>

              {/* Split screen: Selections on top, typed letter on bottom */}
              <div className="mt-8 border border-neutral-200 dark:border-white/[0.06] rounded-xl bg-neutral-50 dark:bg-[#111] overflow-hidden flex flex-col h-48 text-[10px] font-mono shadow-inner">
                {/* Selections bar */}
                <div className="flex border-b border-neutral-200 dark:border-white/[0.06] bg-neutral-100 dark:bg-white/[0.02] p-1.5 justify-between items-center gap-2 select-none">
                  {/* Job toggle */}
                  <div className="flex gap-1">
                    <button 
                      onClick={() => setSelectedJob("SpaceX")}
                      className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${selectedJob === "SpaceX" ? "bg-black text-white dark:bg-white dark:text-black font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                    >
                      SpaceX
                    </button>
                    <button 
                      onClick={() => setSelectedJob("Stripe")}
                      className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${selectedJob === "Stripe" ? "bg-black text-white dark:bg-white dark:text-black font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                    >
                      Stripe
                    </button>
                  </div>
                  {/* Tone toggle */}
                  <div className="flex gap-1">
                    <button 
                      onClick={() => setSelectedTone("Technical")}
                      className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${selectedTone === "Technical" ? "bg-[#5b73ff]/20 text-[#5b73ff] border border-[#5b73ff]/30 font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                    >
                      Tech
                    </button>
                    <button 
                      onClick={() => setSelectedTone("Creative")}
                      className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${selectedTone === "Creative" ? "bg-[#00c781]/20 text-[#00c781] border border-[#00c781]/30 font-bold" : "text-neutral-400 hover:text-neutral-600"}`}
                    >
                      Creative
                    </button>
                  </div>
                </div>

                <div className="p-3 text-neutral-700 dark:text-neutral-300 leading-relaxed flex-1 overflow-y-auto whitespace-pre-wrap select-none">
                  {typedLetterText}
                  <span className="w-1.5 h-3.5 bg-[#00c781] inline-block animate-pulse ml-0.5" />
                </div>
              </div>
            </div>

            {/* Card 6: Visual Pipeline Kanban Dashboard */}
            <div className="md:col-span-2 group relative overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/[0.08] bg-white dark:bg-[#0c0c0c]/80 p-6 flex flex-col justify-between shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#5b73ff]/10 border border-[#5b73ff]/20 flex items-center justify-center text-[#5b73ff] shadow-inner">
                  <Kanban className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold font-display">Drag-and-Drop Pipeline Tracker</h3>
                <p className="text-xs text-neutral-500 dark:text-white/40 leading-relaxed max-w-md">
                  Keep track of all applications inside a clean drag-and-drop tracker. Watch statuses update instantly in real-time as applications advance from Wishlist to Offers.
                </p>
              </div>

              {/* Simulated Kanban Columns */}
              <div className="mt-8 border border-neutral-200 dark:border-white/[0.06] rounded-xl bg-neutral-50 dark:bg-[#111] p-3 grid grid-cols-3 gap-3 text-[10px] shadow-inner">
                {/* Column 1: Wishlist */}
                <div className="space-y-2">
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
                <div className="space-y-2">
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
                <div className="space-y-2">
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

          {/* FAQs / Frequently Asked Questions tab block */}
          <div className="max-w-3xl mx-auto mt-24 pt-12 border-t border-neutral-200 dark:border-white/[0.08] space-y-8">
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-center tracking-tight">
              Frequently Asked Questions
            </h2>
            
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-white/[0.06] bg-white dark:bg-[#0c0c0c]/80 shadow-sm transition-all duration-300">
                <h4 className="font-bold text-sm text-neutral-800 dark:text-white">Is ATLAS safe to upload my resume?</h4>
                <p className="text-xs text-neutral-500 dark:text-white/40 mt-1 leading-relaxed">
                  Yes. ATLAS does not sell or distribute your resume data. We process and extract the text locally to optimize and score alignment against specific openings.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-neutral-200 dark:border-white/[0.06] bg-white dark:bg-[#0c0c0c]/80 shadow-sm transition-all duration-300">
                <h4 className="font-bold text-sm text-neutral-800 dark:text-white">How does the auto-apply optimizer run?</h4>
                <p className="text-xs text-neutral-500 dark:text-white/40 mt-1 leading-relaxed">
                  We use custom natural language processing algorithms to extract matching keys between descriptions and CV documents, highlighting relevant credentials and filtering unrelated boilerplate details.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-neutral-200 dark:border-white/[0.06] bg-white dark:bg-[#0c0c0c]/80 shadow-sm transition-all duration-300">
                <h4 className="font-bold text-sm text-neutral-800 dark:text-white">Can I download my cover letters?</h4>
                <p className="text-xs text-neutral-500 dark:text-white/40 mt-1 leading-relaxed">
                  Yes. Generated cover letters can be exported directly from your Application Tracker dashboard, allowing you to use them outside the portal.
                </p>
              </div>
            </div>
          </div>

        </main>

        {/* ── Footer ── */}
        <footer className="w-full border-t border-neutral-200 dark:border-white/[0.04] bg-white dark:bg-[#0c0c0c]/30 py-6 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] text-neutral-400 dark:text-white/20 font-mono">
            <p>© {new Date().getFullYear()} ATLAS. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <a href="#" className="hover:text-neutral-600 dark:hover:text-white/45 transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-neutral-600 dark:hover:text-white/45 transition-colors">Terms of Service</a>
              <a href="#" className="hover:text-neutral-600 dark:hover:text-white/45 transition-colors">Documentation</a>
            </div>
          </div>
        </footer>

      </div>
    </SmoothScrollProvider>
  );
}
