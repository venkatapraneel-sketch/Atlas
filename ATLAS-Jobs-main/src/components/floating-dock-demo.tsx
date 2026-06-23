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
        <Home className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/",
    },
    {
      title: "Dashboard",
      icon: (
        <LayoutDashboard className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/dashboard",
    },
    {
      title: "Onboarding",
      icon: (
        <Upload className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/onboarding",
    },
    {
      title: "Opportunities",
      icon: (
        <Sparkles className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/results",
    },
    {
      title: "Resume Builder",
      icon: (
        <FileText className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/resume-builder",
    },
    {
      title: "Companies",
      icon: (
        <Building2 className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/companies",
    },
    {
      title: "Career",
      icon: (
        <Briefcase className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/career",
    },
    {
      title: "Tracker",
      icon: (
        <Activity className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/tracker",
    },
    {
      title: "System",
      icon: (
        <Settings className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/system",
    },
    {
      title: "Profile",
      icon: (
        <User className="h-full w-full text-neutral-400 group-hover:text-white transition-colors duration-200" />
      ),
      href: "/profile",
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
