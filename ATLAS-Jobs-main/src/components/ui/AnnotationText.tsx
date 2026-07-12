"use client"

import React, { useEffect, useState, useRef } from "react"
import { motion } from "motion/react"

interface Annotation {
  word: string
  type: "circle" | "underline" | "strikethrough" | "arrow"
  color?: string
}

interface AnnotationTextProps {
  text: string
  annotations: Annotation[]
  className?: string
  revealOn?: "hover" | "view" | "mount"
  staggerMs?: number
}

const renderSVGAnnotation = (type: string, color: string, isAnimated: boolean, delaySec: number) => {
  const transition = {
    duration: 0.8,
    delay: delaySec,
    ease: "easeInOut" as const
  }

  if (type === "circle") {
    return (
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-3 -inset-y-2 w-[calc(100%+24px)] h-[calc(100%+16px)] overflow-visible z-10"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ color }}
      >
        <motion.path
          d="M 50,5 C 80,5 96,22 96,50 C 96,78 78,95 50,95 C 22,95 4,78 4,50 C 4,22 22,5 50,5"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={isAnimated ? { pathLength: 1 } : { pathLength: 0 }}
          transition={transition}
        />
      </svg>
    )
  }

  if (type === "underline") {
    return (
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute left-0 bottom-[-4px] w-full h-[8px] overflow-visible z-10"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        style={{ color }}
      >
        <motion.path
          d="M 2,3 Q 50,8 98,4"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={isAnimated ? { pathLength: 1 } : { pathLength: 0 }}
          transition={transition}
        />
      </svg>
    )
  }

  if (type === "strikethrough") {
    return (
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-[45%] w-full h-[8px] overflow-visible z-10"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        style={{ color }}
      >
        <motion.path
          d="M 2,5 Q 50,2 98,6"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={isAnimated ? { pathLength: 1 } : { pathLength: 0 }}
          transition={transition}
        />
      </svg>
    )
  }

  if (type === "arrow") {
    return (
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -left-7 -top-4 w-6 h-6 overflow-visible z-10"
        viewBox="0 0 24 24"
        style={{ color }}
      >
        <motion.path
          d="M 2,2 Q 10,6 20,18 M 12,18 L 20,18 L 18,10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={isAnimated ? { pathLength: 1 } : { pathLength: 0 }}
          transition={transition}
        />
      </svg>
    )
  }

  return null
}

const AnnotationText: React.FC<AnnotationTextProps> = ({
  text,
  annotations,
  className = "",
  revealOn = "view",
  staggerMs = 200
}) => {
  const [inView, setInView] = useState(false)
  const [hovered, setHovered] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (revealOn !== "view") return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          observer.unobserve(ref.current as Element)
        }
      },
      { threshold: 0.1 }
    )

    if (ref.current) {
      observer.observe(ref.current)
    }

    return () => observer.disconnect()
  }, [revealOn])

  useEffect(() => {
    if (revealOn === "mount") {
      setInView(true)
    }
  }, [revealOn])

  const words = text.split(" ")
  const isAnimated = revealOn === "hover" ? hovered : inView

  // Extract classes related to text-coloring/gradient to apply to inner words,
  // preventing Chromium from failing to render text-clip gradients on nested items.
  const classes = className.split(/\s+/).filter(Boolean)
  const textClasses = classes.filter(c => 
    c.startsWith("text-") || 
    c.startsWith("bg-gradient-") || 
    c.startsWith("from-") || 
    c.startsWith("to-") || 
    c.startsWith("via-") || 
    c === "bg-clip-text" || 
    c === "italic"
  ).join(" ")

  const containerClasses = classes.filter(c => 
    !c.startsWith("text-") && 
    !c.startsWith("bg-gradient-") && 
    !c.startsWith("from-") && 
    !c.startsWith("to-") && 
    !c.startsWith("via-") && 
    c !== "bg-clip-text"
  ).join(" ")

  return (
    <div
      ref={ref}
      className={`inline-flex flex-wrap gap-x-[0.25em] gap-y-1 ${containerClasses}`}
      onMouseEnter={() => revealOn === "hover" && setHovered(true)}
      onMouseLeave={() => revealOn === "hover" && setHovered(false)}
    >
      {words.map((word, index) => {
        // Clean word punctuation to match keywords
        const cleanWord = word.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "").toLowerCase()
        const annotation = annotations.find(
          (ann) => ann.word.toLowerCase() === cleanWord
        )

        if (annotation) {
          const color = annotation.color || "currentColor"
          const annIndex = annotations.indexOf(annotation)
          const delaySec = (annIndex * staggerMs) / 1000

          return (
            <span key={index} className="relative inline-block whitespace-nowrap">
              <span className={textClasses}>{word}</span>
              {renderSVGAnnotation(annotation.type, color, isAnimated, delaySec)}
            </span>
          )
        }

        return <span key={index} className={textClasses}>{word}</span>
      })}
    </div>
  )
}

export default AnnotationText
