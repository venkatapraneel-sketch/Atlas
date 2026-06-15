'use client'

import { useEffect, useState } from 'react'

interface MatchScoreRingProps {
  score: number
  size?: number
  animate?: boolean
}

export function MatchScoreRing({ score, size = 68, animate = true }: MatchScoreRingProps) {
  const [prevScore, setPrevScore] = useState(score)
  const [prevAnimate, setPrevAnimate] = useState(animate)
  const [currentScore, setCurrentScore] = useState(animate ? 0 : score)
  const strokeWidth = 5
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (currentScore / 100) * circumference

  if (score !== prevScore || animate !== prevAnimate) {
    setPrevScore(score)
    setPrevAnimate(animate)
    setCurrentScore(animate ? 0 : score)
  }

  useEffect(() => {
    if (animate) {
      const timer = setTimeout(() => {
        setCurrentScore(score)
      }, 150)
      return () => clearTimeout(timer)
    }
  }, [score, animate])

  // Tailor colors depending on the fit score
  let strokeColor = '#00c781' // High fit (green)
  let glowColor = 'rgba(0,199,129,0.35)'
  if (score < 60) {
    strokeColor = '#ff4545' // Low fit (red)
    glowColor = 'rgba(255,69,69,0.35)'
  } else if (score < 80) {
    strokeColor = '#f59e0b' // Mid fit (orange/yellow)
    glowColor = 'rgba(245,158,11,0.35)'
  }

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Track circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="rgba(255,255,255,0.03)"
          strokeWidth={strokeWidth}
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{
            transition: animate ? 'stroke-dashoffset 1s cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none',
            filter: `drop-shadow(0 0 4px ${glowColor})`
          }}
        />
      </svg>
      {/* Percentage text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-xs font-bold text-white/90 leading-none">
          {score}%
        </span>
        <span className="text-[7px] text-white/25 font-mono uppercase tracking-[0.05em] mt-0.5">
          Match
        </span>
      </div>
    </div>
  )
}
