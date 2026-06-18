import React from "react";
import { FloatingDock } from "@/components/ui/floating-dock";

export default function FloatingDockDemo() {
  const links = [
    {
      title: "Home",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200">
          Home
        </span>
      ),
      href: "/",
    },
    {
      title: "Dashboard",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200">
          Dashboard
        </span>
      ),
      href: "/dashboard",
    },
    {
      title: "Upload Resume",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200 whitespace-nowrap">
          Upload Resume
        </span>
      ),
      href: "/upload",
    },
    {
      title: "Opportunities",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200">
          Opportunities
        </span>
      ),
      href: "/results",
    },
    {
      title: "Resume Builder",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200 whitespace-nowrap">
          Resume Builder
        </span>
      ),
      href: "/resume-builder",
    },
    {
      title: "Companies",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200">
          Companies
        </span>
      ),
      href: "/companies",
    },
    {
      title: "Career",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200">
          Career
        </span>
      ),
      href: "/career",
    },
    {
      title: "Tracker",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200">
          Tracker
        </span>
      ),
      href: "/tracker",
    },
    {
      title: "System",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200">
          System
        </span>
      ),
      href: "/system",
    },
    {
      title: "Profile",
      icon: (
        <span className="text-[10px] md:text-[11px] font-display font-extrabold tracking-wider text-neutral-400 group-hover:text-white transition-colors duration-200">
          Profile
        </span>
      ),
      href: "/profile", // path to profile/user settings
    },
  ];

  return (
    <div className="flex items-center justify-center">
      <FloatingDock
        desktopClassName="bg-black/90 border border-white/[0.08] shadow-2xl"
        items={links}
      />
    </div>
  );
}
