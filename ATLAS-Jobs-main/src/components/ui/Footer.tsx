"use client";

import Link from "next/link";

export default function Footer() {
  return (
    <footer className="w-full border-t border-neutral-200 dark:border-white/[0.04] bg-neutral-50/50 dark:bg-[#080808]/30 py-16 transition-colors duration-300">
      <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-5 gap-10 md:gap-8 pb-12">
        {/* Brand Column */}
        <div className="md:col-span-2 space-y-4">
          <Link href="/" className="flex items-center gap-2 group">
            <svg className="w-6 h-6 drop-shadow-[0_2px_8px_rgba(91,115,255,0.15)] group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="logo-grad-footer" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#5b73ff" />
                  <stop offset="100%" stopColor="#00c781" />
                </linearGradient>
              </defs>
              <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="url(#logo-grad-footer)" />
              <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="url(#logo-grad-footer)" />
              <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="url(#logo-grad-footer)" />
            </svg>
            <span className="font-display font-bold text-base text-neutral-900 dark:text-white tracking-tight">
              ATLAS
            </span>
          </Link>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm leading-relaxed">
            ATLAS is a state-of-the-art career mapping platform powered by AI opportunity cores, matching candidates to high-growth tech ecosystems dynamically.
          </p>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-500/20 bg-emerald-500/5 text-[9px] font-mono font-bold uppercase tracking-wider text-[#00c781]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00c781] animate-pulse" />
            SYSTEM OPERATIONAL
          </div>
        </div>

        {/* Column 2: Platform Features */}
        <div className="space-y-3">
          <h4 className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-neutral-400 dark:text-neutral-500">Platform</h4>
          <ul className="space-y-2 text-xs font-medium text-neutral-600 dark:text-neutral-400">
            <li><Link href="/how-it-works" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">4-Hour Job Refresh</Link></li>
            <li><Link href="/how-it-works" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">ATS Keyword Matcher</Link></li>
            <li><Link href="/how-it-works" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Direct Auto-Apply</Link></li>
            <li><Link href="/how-it-works" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Mock AI Simulation</Link></li>
            <li><Link href="/how-it-works" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Cover Letter Builder</Link></li>
          </ul>
        </div>

        {/* Column 3: Resources */}
        <div className="space-y-3">
          <h4 className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-neutral-400 dark:text-neutral-500">Resources</h4>
          <ul className="space-y-2 text-xs font-medium text-neutral-600 dark:text-neutral-400">
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Documentation</Link></li>
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">API Reference</Link></li>
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">System Status</Link></li>
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Pricing Details</Link></li>
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Help Center</Link></li>
          </ul>
        </div>

        {/* Column 4: Legal & Company */}
        <div className="space-y-3">
          <h4 className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-neutral-400 dark:text-neutral-500">Company</h4>
          <ul className="space-y-2 text-xs font-medium text-neutral-600 dark:text-neutral-400">
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">About ATLAS</Link></li>
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Careers</Link></li>
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Privacy Policy</Link></li>
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Terms of Service</Link></li>
            <li><Link href="#" className="hover:text-[#5b73ff] dark:hover:text-[#38bdf8] transition-colors">Contact Support</Link></li>
          </ul>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="max-w-6xl mx-auto px-6 pt-8 border-t border-neutral-200 dark:border-white/[0.04] flex flex-col sm:flex-row items-center justify-between gap-4 text-[10px] text-neutral-400 dark:text-neutral-500 font-mono">
        <p>© {new Date().getFullYear()} ATLAS Technologies Inc. All rights reserved.</p>
        <p className="flex items-center gap-1.5">
          Designed for developers seeking high-impact careers.
        </p>
      </div>
    </footer>
  );
}
