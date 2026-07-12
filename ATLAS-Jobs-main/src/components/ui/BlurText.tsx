"use client"

import { type Easing, motion, type Transition } from "motion/react"
import { useEffect, useMemo, useRef, useState } from "react"

interface BlurTextProps {
  text?: string
  delay?: number
  className?: string
  animateBy?: "words" | "letters"
  direction?: "top" | "bottom"
  threshold?: number
  rootMargin?: string
  animationFrom?: Record<string, string | number>
  animationTo?: Record<string, string | number>[]
  easing?: Easing | Easing[]
  onAnimationComplete?: () => void
  stepDuration?: number
}

const buildKeyframes = (
  from: Record<string, string | number>,
  steps: Record<string, string | number>[],
): Record<string, Array<string | number>> => {
  const keys = new Set<string>([...Object.keys(from), ...steps.flatMap(s => Object.keys(s))])

  const keyframes: Record<string, Array<string | number>> = {}
  keys.forEach(k => {
    keyframes[k] = [from[k], ...steps.map(s => s[k])]
  })
  return keyframes
}

const BlurText: React.FC<BlurTextProps> = ({
  text = "",
  delay = 20, // default snappy word delay (ms)
  className = "",
  animateBy = "words",
  direction = "top",
  threshold = 0.1,
  rootMargin = "0px",
  animationFrom,
  animationTo,
  easing,
  onAnimationComplete,
  stepDuration = 0.25, // faster transition duration
}) => {
  const [inView, setInView] = useState(false)
  const ref = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!ref.current) {
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          observer.unobserve(ref.current as Element)
        }
      },
      { threshold, rootMargin },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [threshold, rootMargin])

  // Extract sentences safely
  const sentences = useMemo(() => {
    if (!text) return []
    const matches = text.match(/[^.!?]+[.!?]+(\s+|$)/g)
    if (!matches) return [text]
    return matches.map(s => s.trim())
  }, [text])

  // Map words with sequential delay per sentence
  const wordsList = useMemo(() => {
    const list: { text: string; delay: number; globalIndex: number }[] = []
    let globalIndex = 0
    let totalPreviousWords = 0

    sentences.forEach((sentence, sIndex) => {
      const words = sentence.split(/\s+/).filter(Boolean)
      words.forEach((word, wIndex) => {
        const wordDelaySec = delay / 1000
        const sentenceDelaySec = 0.05 // Seamless sweep between sentences
        const delaySec = (totalPreviousWords * wordDelaySec) + (sIndex * sentenceDelaySec) + (wIndex * wordDelaySec)

        list.push({
          text: word,
          delay: delaySec,
          globalIndex
        })
        globalIndex++
      })
      totalPreviousWords += words.length
    })

    return list
  }, [sentences, delay])

  // Check if the text is long (greater than 8 words)
  const isLong = useMemo(() => {
    const wordCount = text.split(/\s+/).filter(Boolean).length
    return wordCount > 8
  }, [text])

  const defaultFrom = useMemo(
    () => ({ filter: "blur(6px)", opacity: 0, y: 15 }),
    [],
  )

  const defaultTo = useMemo(
    () => [
      { filter: "blur(0px)", opacity: 1, y: 0 },
    ],
    [],
  )

  const fromSnapshot = animationFrom ?? defaultFrom
  const toSnapshots = animationTo ?? defaultTo

  const stepCount = toSnapshots.length + 1
  const totalDuration = 0.5 // ultra-smooth slide duration
  const times = Array.from({ length: stepCount }, (_, i) =>
    stepCount === 1 ? 0 : i / (stepCount - 1),
  )

  // Stripe/Apple premium ease-out curve
  const animEase = easing || [0.25, 1, 0.5, 1]

  if (isLong) {
    const animateKeyframes = buildKeyframes(fromSnapshot, toSnapshots)
    const transition: Transition = {
      duration: totalDuration,
      times,
      delay: 0,
      ease: animEase,
    }

    return (
      <motion.p
        className={`blur-text ${className}`}
        ref={ref}
        animate={inView ? animateKeyframes : fromSnapshot}
        initial={fromSnapshot}
        style={{
          willChange: "transform, filter, opacity",
        }}
        transition={transition}
        onAnimationComplete={onAnimationComplete}
      >
        {text}
      </motion.p>
    )
  }

  // Elements mapping based on mode
  const elements = useMemo(() => {
    if (animateBy === "letters") {
      return text.split("").map((char, index) => ({
        text: char,
        delay: (index * 15) / 1000,
        globalIndex: index
      }))
    }
    return wordsList
  }, [animateBy, text, wordsList])

  return (
    <p className={`blur-text ${className} flex flex-wrap`} ref={ref}>
      {elements.map((segment, index) => {
        const animateKeyframes = buildKeyframes(fromSnapshot, toSnapshots)

        const spanTransition: Transition = {
          duration: totalDuration,
          times,
          delay: segment.delay,
          ease: animEase,
        }

        return (
          <motion.span
            animate={inView ? animateKeyframes : fromSnapshot}
            initial={fromSnapshot}
            key={index}
            onAnimationComplete={index === elements.length - 1 ? onAnimationComplete : undefined}
            style={{
              display: "inline-block",
              willChange: "transform, filter, opacity",
            }}
            transition={spanTransition}
          >
            {segment.text === " " ? "\u00A0" : segment.text}
            {animateBy === "words" && index < elements.length - 1 && "\u00A0"}
          </motion.span>
        )
      })}
    </p>
  )
}

export default BlurText
