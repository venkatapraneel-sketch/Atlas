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
      title: "Dashboard",
      icon: (
        <LayoutDashboard className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/dashboard",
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
      title: "Career Copilot",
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
      title: "Companies",
      icon: (
        <Building2 className="h-full w-full text-neutral-600 dark:text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white transition-colors duration-200" />
      ),
      href: "/companies",
    },
  ];

  return (
    <div className="flex items-center justify-center">
      <FloatingDock
        position="bottom"
        desktopClassName="bg-white/60 dark:bg-[#0c0c0e]/75 border border-neutral-200/80 dark:border-white/[0.08] backdrop-blur-xl rounded-full shadow-lg shadow-black/10 hover:border-neutral-300 dark:hover:border-white/15 transition-all duration-300"
        items={links}
      />
    </div>
  );
}
