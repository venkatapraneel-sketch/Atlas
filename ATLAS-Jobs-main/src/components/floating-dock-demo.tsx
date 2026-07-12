import React from "react";
import { FloatingDock } from "@/components/ui/floating-dock";
import {
  Home,
  LayoutDashboard,
  Upload,
  Sparkles,
  FileText,
  Building2,
  Briefcase,
  Activity,
  Settings,
  User,
} from "lucide-react";

export default function FloatingDockDemo() {
  const links = [
    {
      title: "Home",
      icon: (
        <Home className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/",
    },
    {
      title: "How It Works",
      icon: (
        <svg width="20" height="20" className="w-5 h-5 text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200 group-hover:scale-105 transition-transform duration-300" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M50 15 L22 80 L44 68 L34 68 L42 52 L47 52 L50 36 Z" fill="currentColor" />
          <path d="M50 15 L50 36 L53 52 L58 52 L66 68 L56 68 L78 80 Z" fill="currentColor" />
          <path d="M52 36 L40 56 L50 56 L45 76 L58 52 L48 52 Z" fill="currentColor" />
        </svg>
      ),
      href: "/how-it-works",
    },
    {
      title: "Dashboard",
      icon: (
        <LayoutDashboard className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/dashboard",
    },
    {
      title: "Onboarding",
      icon: (
        <Upload className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/onboarding",
    },
    {
      title: "Opportunities",
      icon: (
        <Sparkles className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/results",
    },
    {
      title: "Resume Builder",
      icon: (
        <FileText className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/resume-builder",
    },
    {
      title: "Companies",
      icon: (
        <Building2 className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/companies",
    },
    {
      title: "Career",
      icon: (
        <Briefcase className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/career",
    },
    {
      title: "Tracker",
      icon: (
        <Activity className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/tracker",
    },
    {
      title: "System",
      icon: (
        <Settings className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/system",
    },
    {
      title: "Profile",
      icon: (
        <User className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/profile",
    },
  ];

  return (
    <div className="flex items-center justify-center">
      <FloatingDock
        position="bottom"
        desktopClassName="bg-white/10 dark:bg-white/[0.03] border border-white/15 dark:border-white/[0.06] backdrop-blur-md shadow-[2px_2px_4px_rgba(0,0,0,0.05)] dark:shadow-[2px_2px_12px_rgba(0,0,0,0.4)] transition-all duration-300 hover:bg-white/20 dark:hover:bg-white/[0.08] hover:border-white/30 dark:hover:border-white/15"
        items={links}
      />
    </div>
  );
}
