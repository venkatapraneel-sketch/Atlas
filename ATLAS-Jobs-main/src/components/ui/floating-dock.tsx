"use client";
/**
 * Note: Use position fixed according to your needs
 * Desktop navbar is better positioned at the bottom
 * Mobile navbar is better positioned at bottom right.
 **/

import { cn } from "@/lib/utils";
import { IconLayoutNavbarCollapse } from "@tabler/icons-react";
import {
  AnimatePresence,
  MotionValue,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";

export const FloatingDock = ({
  items,
  desktopClassName,
  mobileClassName,
  position = "top",
}: {
  items: { title: string; icon: React.ReactNode; href: string }[];
  desktopClassName?: string;
  mobileClassName?: string;
  position?: "top" | "bottom";
}) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="h-16" />;
  }

  return (
    <>
      <FloatingDockDesktop items={items} className={desktopClassName} position={position} />
      <FloatingDockMobile items={items} className={mobileClassName} />
    </>
  );
};

const FloatingDockMobile = ({
  items,
  className,
}: {
  items: { title: string; icon: React.ReactNode; href: string }[];
  className?: string;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("relative block md:hidden", className)}>
      <AnimatePresence>
        {open && (
          <motion.div
            layoutId="nav"
            className="absolute inset-x-0 bottom-full mb-2 flex flex-col gap-2"
          >
            {items.map((item, idx) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 10 }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                exit={{
                  opacity: 0,
                  y: 10,
                  transition: {
                    delay: idx * 0.05,
                  },
                }}
                transition={{ delay: (items.length - 1 - idx) * 0.05 }}
              >
                <Link
                  href={item.href}
                  key={item.title}
                  className="flex h-10 w-24 items-center justify-center rounded-full bg-white/20 dark:bg-white/[0.06] border border-white/30 dark:border-white/[0.08] backdrop-blur-sm shadow-[2px_2px_4px_rgba(0,0,0,0.03)] transition-all duration-200"
                >
                  <div className="flex items-center justify-center">{item.icon}</div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <button
        onClick={() => setOpen(!open)}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 dark:bg-white/[0.06] border border-white/30 dark:border-white/[0.08] shadow-lg transition-all duration-200"
      >
        <IconLayoutNavbarCollapse className="h-5 w-5 text-neutral-500 dark:text-neutral-400" />
      </button>
    </div>
  );
};

const FloatingDockDesktop = ({
  items,
  className,
  position = "top",
}: {
  items: { title: string; icon: React.ReactNode; href: string }[];
  className?: string;
  position?: "top" | "bottom";
}) => {
  const mouseX = useMotionValue(Infinity);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <>
      {/* Self-contained SVG filter for organic liquid glass warp */}
      <svg className="hidden" style={{ display: 'none' }}>
        <defs>
          <filter id="liquidGlassFilter">
            <feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="10" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <motion.div
        onMouseMove={(e) => mouseX.set(e.pageX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        className={cn(
          "mx-auto hidden h-11 px-3.5 items-center md:flex relative rounded-full select-none transition-all duration-300 ease-out origin-center",
          isScrolled ? "scale-[0.92] opacity-95" : "scale-100 opacity-100",
          className,
        )}
      >
        {/* Warped Liquid Glass Background Layer */}
        <div 
          className="absolute inset-0 rounded-full premium-glass-dock pointer-events-none"
          style={{ filter: "url(#liquidGlassFilter)" }}
        />

        {/* Crisp foreground icons container */}
        <div className="relative z-10 flex items-center gap-2.5">
          {items.map((item) => (
            <IconContainer mouseX={mouseX} key={item.title} position={position} {...item} />
          ))}
        </div>
      </motion.div>
    </>
  );
};

function IconContainer({
  title,
  icon,
  href,
  position = "top",
}: {
  mouseX?: any;
  title: string;
  icon: React.ReactNode;
  href: string;
  position?: "top" | "bottom";
}) {
  return (
    <Link href={href} className="block">
      <div className="dock-item group relative">
        {/* Tooltip (Tailwind-native transitions) */}
        <div className={cn(
          "absolute left-1/2 w-fit rounded-md border border-neutral-200 dark:border-white/[0.06] bg-white/90 dark:bg-[#0c0c0c]/90 px-2 py-0.5 text-[10px] font-mono whitespace-pre text-neutral-800 dark:text-neutral-300 shadow-md backdrop-blur-sm z-50 pointer-events-none -translate-x-1/2 transition-all duration-200 ease-out opacity-0 group-hover:opacity-100",
          position === "bottom" 
            ? "top-full mt-2 translate-y-1 group-hover:translate-y-0" 
            : "bottom-full mb-2 -translate-y-1 group-hover:translate-y-0"
        )}>
          {title}
        </div>
        {/* Icon wrapper */}
        <div className="dock-icon-wrapper">
          {icon}
        </div>
      </div>
    </Link>
  );
}
