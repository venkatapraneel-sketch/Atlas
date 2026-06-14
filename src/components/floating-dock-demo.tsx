import React from "react";
import { FloatingDock } from "@/components/ui/floating-dock";

export default function FloatingDockDemo() {
  const links = [
    {
      title: "Home",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-500 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200">
          Home
        </span>
      ),
      href: "/",
    },
    {
      title: "How it Works",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-500 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200 whitespace-nowrap">
          How it Works
        </span>
      ),
      href: "/how-it-works",
    },
    {
      title: "Dashboard",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-500 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200">
          Dashboard
        </span>
      ),
      href: "/dashboard/results",
    },
    {
      title: "Upload Resume",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-500 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200 whitespace-nowrap">
          Upload Resume
        </span>
      ),
      href: "/dashboard/upload",
    },
    {
      title: "Matches",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-500 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200">
          Matches
        </span>
      ),
      href: "/dashboard/results",
    },
    {
      title: "Tracker",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-500 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200">
          Tracker
        </span>
      ),
      href: "/dashboard/tracker",
    },
    {
      title: "Profile",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-500 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200">
          Profile
        </span>
      ),
      href: "/dashboard/results", // path to profile/user settings
    },
  ];

  return (
    <div className="flex items-center justify-center">
      <FloatingDock
        desktopClassName="bg-black/90 dark:bg-black/90 border border-neutral-200 dark:border-white/[0.08] shadow-2xl"
        items={links}
      />
    </div>
  );
}
