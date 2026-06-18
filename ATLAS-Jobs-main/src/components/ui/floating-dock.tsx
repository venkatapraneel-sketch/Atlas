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
                  className="flex h-10 w-24 items-center justify-center rounded-full bg-black/90 dark:bg-black/95 border border-white/[0.08]"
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
        className="flex h-10 w-10 items-center justify-center rounded-full bg-black/90 dark:bg-black/95 border border-white/[0.08] shadow-lg shadow-black/40"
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
  return (
    <motion.div
      onMouseMove={(e) => mouseX.set(e.pageX)}
      onMouseLeave={() => mouseX.set(Infinity)}
      className={cn(
        "mx-auto hidden h-16 gap-4 rounded-2xl bg-black/90 px-4 md:flex border border-white/[0.08] shadow-lg shadow-black/40",
        position === "bottom" ? "items-end pb-3" : "items-start pt-3",
        className,
      )}
    >
      {items.map((item) => (
        <IconContainer mouseX={mouseX} key={item.title} position={position} {...item} />
      ))}
    </motion.div>
  );
};

function IconContainer({
  mouseX,
  title,
  icon,
  href,
  position = "top",
}: {
  mouseX: MotionValue;
  title: string;
  icon: React.ReactNode;
  href: string;
  position?: "top" | "bottom";
}) {
  const ref = useRef<HTMLDivElement>(null);

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };

    return val - bounds.x - bounds.width / 2;
  });

  // Calculate multiplier based on title length
  const charCount = title.length;
  let multiplier = 1.0;
  if (charCount > 10) {
    multiplier = 1.9;
  } else if (charCount > 7) {
    multiplier = 1.5;
  } else if (charCount > 4) {
    multiplier = 1.3;
  }

  const widthTransform = useTransform(distance, [-150, 0, 150], [40 * multiplier, 80 * multiplier, 40 * multiplier]);
  const heightTransform = useTransform(distance, [-150, 0, 150], [40, 80, 40]);

  const widthTransformIcon = useTransform(distance, [-150, 0, 150], [24 * multiplier, 48 * multiplier, 24 * multiplier]);
  const heightTransformIcon = useTransform(
    distance,
    [-150, 0, 150],
    [24, 48, 24],
  );

  const width = useSpring(widthTransform, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });
  const height = useSpring(heightTransform, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });

  const widthIcon = useSpring(widthTransformIcon, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });
  const heightIcon = useSpring(heightTransformIcon, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });

  const [hovered, setHovered] = useState(false);

  return (
    <Link href={href} className="block">
      <motion.div
        ref={ref}
        style={{ width, height }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="relative flex items-center justify-center rounded-full bg-neutral-950 border border-white/[0.08] hover:border-white/[0.18] transition-colors"
      >
        <AnimatePresence>
          {hovered && (
            <motion.div
              initial={position === "bottom" ? { opacity: 0, y: 10, x: "-50%" } : { opacity: 0, y: -10, x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={position === "bottom" ? { opacity: 0, y: 2, x: "-50%" } : { opacity: 0, y: -2, x: "-50%" }}
              className={cn(
                "absolute left-1/2 w-fit rounded-md border border-white/[0.08] bg-black px-2 py-0.5 text-xs whitespace-pre text-neutral-300 shadow-md z-50",
                position === "bottom" ? "-top-8" : "-bottom-8"
              )}
            >
              {title}
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div
          style={{ width: widthIcon, height: heightIcon }}
          className="flex items-center justify-center select-none"
        >
          {icon}
        </motion.div>
      </motion.div>
    </Link>
  );
}
