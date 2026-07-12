'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import createGlobe from 'cobe'
import nvidiaPoints from './nvidia_points.json'


interface AICoreCanvasProps {
  scrollProgress: number // Value between 0 and 4
}

const PARTICLE_COUNT = 3000

// ── Interactive Mouse Repulsion Configuration ──
// Adjust these to change how the particles respond to cursor hover
const MOUSE_REPULSION_RADIUS = 0.32    // Interaction area radius (lower makes the hover effect smaller/tighter)
const MOUSE_REPULSION_STRENGTH = 0.21 // Push force strength of particles away from cursor

export function AICoreCanvas({ scrollProgress }: AICoreCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const cobeCanvasRef = useRef<HTMLCanvasElement>(null)
  const [hasWebGL, setHasWebGL] = useState(true)
  const scrollProgressRef = useRef(scrollProgress)
  const startTimeRef = useRef<number>(0)
  const landPoints = useRef<{ phi: number; theta: number; isLand: boolean }[]>([])

  // State refs for animation loop updates
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const pointsRef = useRef<THREE.Points | null>(null)

  // Stable positions arrays
  const currentPositions = useRef<Float32Array>(new Float32Array(PARTICLE_COUNT * 3))
  const currentColors = useRef<Float32Array>(new Float32Array(PARTICLE_COUNT * 3))
  const targetPositions = useRef<Float32Array>(new Float32Array(PARTICLE_COUNT * 3))
  const velocities = useRef<Float32Array>(new Float32Array(PARTICLE_COUNT * 3))

  // Mouse coords
  const mouse = useRef<{ x: number; y: number; targetX: number; targetY: number }>({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
  })
  const mouseActive = useRef(false)

  // Dragging interaction state refs
  const phiRef = useRef(0.5)
  const thetaRef = useRef(0.23)
  const isDragging = useRef(false)
  const lastMouseX = useRef(0)
  const lastMouseY = useRef(0)
  const lastTimeRef = useRef(0)

  // ── Stable Pseudo-Random Generator ──
  const getDeterministicRandom = (index: number, seed: number) => {
    const x = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453123
    return (x - Math.floor(x)) - 0.5 // Range [-0.5, 0.5]
  };



  // ── Helper: programmatically create sharp circular texture ──
  const createGlowTexture = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
    grad.addColorStop(0.7, 'rgba(255, 255, 255, 1)')
    grad.addColorStop(0.9, 'rgba(255, 255, 255, 0.35)')
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(canvas)
  }

  // ── Coordinate maps ──

  // Phase 0: Spinning Earth Globe (Concentrates particles tightly on Land)
  const getGlobePosition = (i: number) => {
    // Read precomputed land coordinate
    const pt = landPoints.current[i] || { phi: 0, theta: 0, isLand: false }
    const { phi, theta, isLand } = pt

    const initialOffset = 0.5 // Faces the Atlantic Ocean centered with Americas on left, Europe/Africa on right
    const rotatedTheta = theta + initialOffset

    const radius = isLand ? 2.45 : 2.4

    // Vertical globe mapping: poles at +y and -y
    return {
      x: radius * Math.sin(phi) * Math.sin(rotatedTheta),
      y: radius * Math.cos(phi),
      z: radius * Math.sin(phi) * Math.cos(rotatedTheta),
    }
  }

  // Phase 1: 6 Tech company logos in a horizontal row
  const getFAANGPosition = (i: number) => {
    const group = Math.floor(i / 500)
    const idx = i % 500

    const centers = [
      { x: -2.5, y: 0.0, z: 0 },    // Meta
      { x: -1.45, y: 0.0, z: 0 },   // Anthropic
      { x: -0.51, y: 0.0, z: 0 },   // NVIDIA
      { x: 0.33, y: 0.0, z: 0 },    // Google
      { x: 1.165, y: 0.0, z: 0 },   // OpenAI
      { x: 2.09, y: 0.0, z: 0 },    // SpaceX
    ]

    const c = centers[group]
    let lx = 0
    let ly = 0
    const lz = getDeterministicRandom(idx, 100) * 0.05

    if (group === 0) {
      // Meta: Infinity figure-eight loop (scaled up)
      const t = (idx / 500) * Math.PI * 2
      let lx_local = 0.34 * Math.cos(t)
      let ly_local = 0.18 * Math.sin(2 * t)

      lx_local += getDeterministicRandom(idx, 1) * 0.06
      ly_local += getDeterministicRandom(idx, 2) * 0.06

      const angle = -0.05
      lx = lx_local * Math.cos(angle) - ly_local * Math.sin(angle)
      ly = lx_local * Math.sin(angle) + ly_local * Math.cos(angle)
    } else if (group === 1) {
      // Anthropic: A with slanted slash (scaled up)
      const scale = 0.045
      const samplePolygon = (vertices: { x: number; y: number }[], t: number) => {
        const n = vertices.length - 1
        const segmentFloat = t * n
        const segmentIdx = Math.min(n - 1, Math.floor(segmentFloat))
        const localT = segmentFloat - segmentIdx
        const p1 = vertices[segmentIdx]
        const p2 = vertices[segmentIdx + 1]
        return {
          x: p1.x + (p2.x - p1.x) * localT,
          y: p1.y + (p2.y - p1.y) * localT
        }
      }

      const p_A_outer = [
        { x: 4.379, y: 2.0 },
        { x: 6.891, y: 2.0 },
        { x: 11.271, y: 12.987 },
        { x: 8.82, y: 12.987 },
        { x: 7.925, y: 10.679 },
        { x: 3.345, y: 10.679 },
        { x: 2.449, y: 12.987 },
        { x: 0.0, y: 12.987 },
        { x: 4.379, y: 2.0 }
      ]

      const p_A_inner = [
        { x: 7.134, y: 8.64 },
        { x: 5.635, y: 4.777 },
        { x: 4.137, y: 8.64 },
        { x: 7.134, y: 8.64 }
      ]

      const p_slash = [
        { x: 9.218, y: 2.0 },
        { x: 11.62, y: 2.0 },
        { x: 16.0, y: 12.987 },
        { x: 13.598, y: 12.987 },
        { x: 9.218, y: 2.0 }
      ]

      let pt = { x: 0, y: 0 }
      if (idx < 250) {
        pt = samplePolygon(p_A_outer, idx / 250)
      } else if (idx < 350) {
        pt = samplePolygon(p_A_inner, (idx - 250) / 100)
      } else {
        pt = samplePolygon(p_slash, (idx - 350) / 150)
      }

      lx = (pt.x - 8.0) * scale + getDeterministicRandom(idx, 12) * 0.012
      ly = -(pt.y - 8.0) * scale + getDeterministicRandom(idx, 13) * 0.012
    } else if (group === 2) {
      // NVIDIA: Clean SVG-sampled points
      const pt = nvidiaPoints[idx] || { x: 0, y: 0 }
      lx = pt.x + getDeterministicRandom(idx, 14) * 0.005
      ly = pt.y + getDeterministicRandom(idx, 15) * 0.005
    } else if (group === 3) {
      // Google: Perfect circular G ring and shelf (scaled up)
      if (idx < 380) {
        const theta = (30 + 300 * (idx / 380)) * Math.PI / 180
        const r = 0.22 + getDeterministicRandom(idx, 8) * 0.08
        lx = r * Math.cos(theta)
        ly = r * Math.sin(theta)
      } else {
        const shelfIdx = idx - 380
        const u = shelfIdx / 120
        lx = u * 0.26
        ly = getDeterministicRandom(shelfIdx, 9) * 0.08
      }
    } else if (group === 4) {
      // OpenAI: Rosette flower loops using EXACT SVG path coordinates (scaled up)
      const scale = 0.032
      const k = Math.floor(idx / 83)
      const j = idx % 83
      const angle = k * Math.PI / 3
      const t = j / 83

      const evalOpenAIPetal = (tVal: number) => {
        if (tVal < 0.15) {
          const u = tVal / 0.15
          return { x: 8.852 - 1.945 * u, y: 15.0 - 0.694 * Math.sin(u * Math.PI / 2) }
        } else if (tVal < 0.20) {
          const u = (tVal - 0.15) / 0.05
          return { x: 6.907 + 0.096 * u, y: 14.306 - 0.054 * u }
        } else if (tVal < 0.40) {
          const u = (tVal - 0.20) / 0.20
          return { x: 7.003 + 3.23 * u, y: 14.252 - 1.838 * u }
        } else if (tVal < 0.45) {
          const u = (tVal - 0.40) / 0.05
          return { x: 10.233 + 0.265 * u, y: 12.414 - 0.455 * u }
        } else if (tVal < 0.65) {
          const u = (tVal - 0.45) / 0.20
          return { x: 10.498, y: 11.959 - 4.49 * u }
        } else if (tVal < 0.70) {
          const u = (tVal - 0.65) / 0.05
          return { x: 10.498 + 1.366 * u, y: 7.469 + 0.778 * u }
        } else if (tVal < 0.75) {
          const u = (tVal - 0.70) / 0.05
          return { x: 11.864 + 0.025 * u, y: 8.247 + 0.035 * u }
        } else if (tVal < 0.90) {
          const u = (tVal - 0.75) / 0.15
          return { x: 11.889, y: 8.282 + 3.722 * u }
        } else {
          const u = (tVal - 0.90) / 0.10
          return { x: 11.889 - 3.037 * u, y: 12.004 + 2.996 * u }
        }
      }

      const pt = evalOpenAIPetal(t)
      const lx_local = (pt.x - 8.0) * scale + getDeterministicRandom(idx, 16) * 0.006
      const ly_local = -(pt.y - 8.0) * scale + getDeterministicRandom(idx, 17) * 0.006

      lx = lx_local * Math.cos(angle) - ly_local * Math.sin(angle)
      ly = lx_local * Math.sin(angle) + ly_local * Math.cos(angle)
    } else {
      // SpaceX: Stylized X logo (scaled up by 1.3)
      if (idx < 50) {
        const t = idx / 50
        const y = 0.02 + 0.24 * t
        lx = -y * 0.8 - 0.032
        ly = y
      } else if (idx < 100) {
        const t = (idx - 50) / 50
        const y = 0.02 + 0.24 * t
        lx = -y * 0.8 + 0.032
        ly = y
      } else if (idx < 150) {
        const t = (idx - 100) / 50
        const y = -0.26 + 0.16 * t
        lx = -y * 0.8 - 0.032
        ly = y
      } else if (idx < 200) {
        const t = (idx - 150) / 50
        const y = -0.26 + 0.16 * t
        lx = -y * 0.8 + 0.032
        ly = y
      } else if (idx < 350) {
        const t = (idx - 200) / 150
        lx = -0.23 + 0.54 * t
        ly = -0.26 + 0.39 * t + 0.10 * Math.pow(t, 2)
      } else {
        const t = (idx - 350) / 150
        lx = -0.16 + 0.47 * t
        ly = -0.26 + 0.34 * t + 0.16 * Math.pow(t, 2)
      }

      lx = lx - 0.05 + getDeterministicRandom(idx, 18) * 0.008
      ly += getDeterministicRandom(idx, 19) * 0.008
    }

    return {
      x: c.x + lx,
      y: c.y + ly,
      z: c.z + lz,
    }
  }

  // Phase 2: Resume Document (Page Border + lines of text + bullets)
  const getResumePosition = (i: number) => {
    let rx = 0
    let ry = 0
    const rz = getDeterministicRandom(i, 20) * 0.03

    if (i < 700) {
      // Page frame: x in [-1.1, 1.1], y in [-1.6, 1.6]
      const borderIdx = i % 4
      const pct = Math.floor(i / 4) / 175
      if (borderIdx === 0) {
        rx = -1.1 + pct * 2.2
        ry = 1.6
      } else if (borderIdx === 1) {
        rx = -1.1 + pct * 2.2
        ry = -1.6
      } else if (borderIdx === 2) {
        rx = -1.1
        ry = -1.6 + pct * 3.2
      } else {
        rx = 1.1
        ry = -1.6 + pct * 3.2
      }
    } else {
      // Inside text lines
      const lineIdx = i - 700
      const linesCount = 9
      const particlesPerLine = Math.floor((PARTICLE_COUNT - 700) / linesCount)
      const currentLine = Math.floor(lineIdx / particlesPerLine)
      const inLineIdx = lineIdx % particlesPerLine

      ry = 1.1 - currentLine * 0.28
      const pct = inLineIdx / particlesPerLine

      if (currentLine === 0) {
        rx = (pct - 0.5) * 0.8
      } else if (currentLine === 1) {
        rx = (pct - 0.5) * 1.2
      } else {
        if (inLineIdx < 20) {
          const bt = (inLineIdx / 20) * Math.PI * 2
          rx = -0.8 + 0.03 * Math.cos(bt)
          ry += 0.03 * Math.sin(bt)
        } else {
          const wordPct = (inLineIdx - 20) / 180
          let xCoord = -0.7 + wordPct * 1.5

          if (xCoord > -0.4 && xCoord < -0.3) xCoord = -0.4
          if (xCoord > 0.0 && xCoord < 0.1) xCoord = 0.0
          if (xCoord > 0.4 && xCoord < 0.5) xCoord = 0.4

          rx = xCoord
        }
      }
    }

    return { x: rx, y: ry, z: rz }
  }

  // Phase 3: Green Validation Tick
  const getTickPosition = (i: number) => {
    let tx = 0
    let ty = 0
    const tz = getDeterministicRandom(i, 30) * 0.12

    if (i < 800) {
      const t = i / 800
      tx = -1.0 + t * 1.0
      ty = 0.0 - t * 1.0

      const angle = -Math.PI / 4
      const perpX = -Math.sin(angle)
      const perpY = Math.cos(angle)
      const spread = getDeterministicRandom(i, 31) * 0.16
      tx += perpX * spread
      ty += perpY * spread
    } else {
      const t = (i - 800) / (PARTICLE_COUNT - 800)
      tx = 0.0 + t * 1.4
      ty = -1.0 + t * 1.8

      const angle = Math.PI / 3
      const perpX = -Math.sin(angle)
      const perpY = Math.cos(angle)
      const spread = getDeterministicRandom(i, 32) * 0.16
      tx += perpX * spread
      ty += perpY * spread
    }

    return { x: tx, y: ty, z: tz }
  }

  // Phase 4: Recruitment Clipboard & Person with Magnifying Glass
  const getEmojiPosition = (i: number) => {
    let ex = 0
    let ey = 0
    const ez = getDeterministicRandom(i, 40) * 0.08

    if (i < 150) {
      // 1. Speech Bubble & Dots
      if (i < 110) {
        // Bubble circle centered at (-0.95, 0.75)
        const t = (i / 110) * Math.PI * 2
        const r = 0.12 * Math.sqrt(getDeterministicRandom(i, 45) + 0.5)
        ex = -0.95 + r * Math.cos(t)
        ey = 0.75 + r * Math.sin(t)
      } else if (i < 130) {
        // Tail pointing down-right
        const t = (i - 110) / 20
        ex = -0.90 + t * 0.08
        ey = 0.65 - t * 0.08
      } else {
        // Three dots inside
        const dotIdx = i - 130
        const dotX = -1.01 + (dotIdx % 3) * 0.06
        const angle = (dotIdx / 20) * Math.PI * 2
        ex = dotX + 0.01 * Math.cos(angle)
        ey = 0.75 + 0.01 * Math.sin(angle)
      }
    } else if (i < 450) {
      // 2. Person's Torso & Arms
      if (i < 350) {
        // Torso/Shirt (y from -0.35 to 0.20)
        const idx = i - 150
        const t = idx / 200
        const torsoY = -0.35 + t * 0.55
        const width = 0.18 + 0.04 * Math.sin(t * Math.PI)
        const xOffset = getDeterministicRandom(i, 46) * width
        ex = -0.73 + xOffset
        ey = torsoY
      } else if (i < 400) {
        // Left arm holding magnifying glass: shoulder (-0.65, 0.15) to (-0.35, 0.20)
        const t = (i - 350) / 50
        ex = -0.65 + t * 0.30 + getDeterministicRandom(i, 47) * 0.03
        ey = 0.15 + t * 0.05 + getDeterministicRandom(i, 48) * 0.03
      } else {
        // Right arm supporting handle: shoulder (-0.68, -0.05) to (-0.32, 0.05)
        const t = (i - 400) / 50
        ex = -0.68 + t * 0.36 + getDeterministicRandom(i, 49) * 0.03
        ey = -0.05 + t * 0.10 + getDeterministicRandom(i, 50) * 0.03
      }
    } else if (i < 550) {
      // 3. Person's Face & Skin
      const idx = i - 450
      const angle = (idx / 100) * Math.PI * 2
      const r = 0.08 * Math.sqrt(getDeterministicRandom(i, 51) + 0.5)
      ex = -0.66 + r * Math.cos(angle)
      ey = 0.35 + r * Math.sin(angle)
    } else if (i < 700) {
      // 4. Person's Hair (black cap with spikes)
      const idx = i - 550
      const angle = Math.PI / 4 + (idx / 150) * Math.PI
      const r = 0.08 + 0.035 * (getDeterministicRandom(idx, 52) + 0.5)
      ex = -0.66 + r * Math.cos(angle)
      ey = 0.35 + r * Math.sin(angle)
      if (idx < 50) {
        ey += 0.02
      }
    } else if (i < 850) {
      // 5. Person's Pants & Shoes
      if (i < 755) {
        // Left leg
        const idx = i - 700
        const t = idx / 55
        ex = -0.76 + getDeterministicRandom(i, 53) * 0.04
        ey = -0.35 - t * 0.80
      } else if (i < 810) {
        // Right leg
        const idx = i - 755
        const t = idx / 55
        ex = -0.66 + getDeterministicRandom(i, 54) * 0.04
        ey = -0.35 - t * 0.80
      } else if (i < 830) {
        // Left shoe
        const idx = i - 810
        const t = idx / 20
        ex = -0.80 + t * 0.08
        ey = -1.18 + getDeterministicRandom(i, 55) * 0.02
      } else {
        // Right shoe
        const idx = i - 830
        const t = idx / 20
        ex = -0.70 + t * 0.08
        ey = -1.18 + getDeterministicRandom(i, 56) * 0.02
      }
    } else if (i < 1150) {
      // 6. Magnifying Glass
      if (i < 1080) {
        // Rim: centered at (0.08, 0.40) over Avatar 1, radius 0.28
        const idx = i - 850
        const angle = (idx / 230) * Math.PI * 2
        const r = 0.26 + 0.03 * (getDeterministicRandom(idx, 57) + 0.5)
        ex = 0.08 + r * Math.cos(angle)
        ey = 0.40 + r * Math.sin(angle)
      } else {
        // Handle: from (-0.35, 0.08) to (-0.12, 0.25)
        const idx = i - 1080
        const t = idx / 70
        ex = -0.35 + t * 0.23 + getDeterministicRandom(i, 58) * 0.015
        ey = 0.08 + t * 0.17 + getDeterministicRandom(i, 59) * 0.015
      }
    } else if (i < 1550) {
      // 7. Clipboard Outer Border & Paper
      const idx = i - 1150
      const perimeter = 2 * (1.1 + 2.2)
      const t = idx / 400
      const edge = t * perimeter
      if (edge < 1.1) {
        ex = -0.05 + edge
        ey = -1.25
      } else if (edge < 3.3) {
        ex = 1.05
        ey = -1.25 + (edge - 1.1)
      } else if (edge < 4.4) {
        ex = 1.05 - (edge - 3.3)
        ey = 0.95
      } else {
        ex = -0.05
        ey = 0.95 - (edge - 4.4)
      }
      ex += getDeterministicRandom(i, 60) * 0.015
      ey += getDeterministicRandom(i, 61) * 0.015
    } else if (i < 1650) {
      // 8. Clipboard Top Clip
      const idx = i - 1550
      const t = idx / 100
      if (t < 0.3) {
        ex = 0.35
        ey = 0.95 + (t / 0.3) * 0.15
      } else if (t < 0.7) {
        const angle = Math.PI - ((t - 0.3) / 0.4) * Math.PI
        ex = 0.5 + 0.15 * Math.cos(angle)
        ey = 1.1 + 0.08 * Math.sin(angle)
      } else {
        ex = 0.65
        ey = 1.1 - ((t - 0.7) / 0.3) * 0.15
      }
      if (idx % 8 === 0) {
        ex = 0.5 + 0.03 * Math.cos(t * Math.PI * 2)
        ey = 1.07 + 0.03 * Math.sin(t * Math.PI * 2)
      }
    } else if (i < 1850) {
      // 9. "Recruitment" Text letter strokes
      const charIdx = i - 1650
      const letterNum = Math.floor(charIdx / 18)
      const letterT = (charIdx % 18) / 18
      const lx = 0.22 + letterNum * 0.055
      const ly = 0.78
      let dx = 0
      let dy = 0

      switch (letterNum) {
        case 0: // R
          if (letterT < 0.4) {
            dx = 0; dy = (letterT / 0.4) * 0.08
          } else if (letterT < 0.8) {
            const a = ((letterT - 0.4) / 0.4) * Math.PI
            dx = 0.02 * Math.sin(a); dy = 0.04 + 0.04 * Math.cos(a)
          } else {
            const t = (letterT - 0.8) / 0.2
            dx = t * 0.02; dy = 0.04 - t * 0.04
          }
          break
        case 1: // e
          if (letterT < 0.3) {
            dx = (letterT / 0.3) * 0.025; dy = 0.02
          } else {
            const a = ((letterT - 0.3) / 0.7) * 1.8 * Math.PI
            dx = 0.0125 + 0.0125 * Math.cos(a)
            dy = 0.02 + 0.02 * Math.sin(a)
          }
          break
        case 2: // c
          {
            const a = Math.PI / 4 + (letterT * 1.5 * Math.PI)
            dx = 0.0125 + 0.0125 * Math.cos(a)
            dy = 0.02 + 0.02 * Math.sin(a)
          }
          break
        case 3: // r
          if (letterT < 0.5) {
            dx = 0; dy = (letterT / 0.5) * 0.04
          } else {
            const t = (letterT - 0.5) / 0.5
            dx = t * 0.02; dy = 0.03 + 0.01 * Math.sin(t * Math.PI / 2)
          }
          break
        case 4: // u
          if (letterT < 0.8) {
            const a = Math.PI + ((letterT / 0.8) * Math.PI)
            dx = 0.0125 + 0.0125 * Math.cos(a)
            dy = 0.02 + 0.02 * Math.sin(a)
          } else {
            dx = 0.025; dy = ((letterT - 0.8) / 0.2) * 0.04
          }
          break
        case 5: // i
          if (letterT < 0.8) {
            dx = 0.012; dy = (letterT / 0.8) * 0.04
          } else {
            dx = 0.012; dy = 0.06
          }
          break
        case 6: // t
          if (letterT < 0.6) {
            dx = 0.012; dy = (letterT / 0.6) * 0.06
          } else {
            dx = ((letterT - 0.6) / 0.4) * 0.025; dy = 0.04
          }
          break
        case 7: // m
          if (letterT < 0.3) {
            dx = 0; dy = (letterT / 0.3) * 0.04
          } else if (letterT < 0.65) {
            const t = (letterT - 0.3) / 0.35
            dx = t * 0.0125; dy = 0.04 * Math.sin(t * Math.PI)
          } else {
            const t = (letterT - 0.65) / 0.35
            dx = 0.0125 + t * 0.0125; dy = 0.04 * Math.sin(t * Math.PI)
          }
          break
        case 8: // e
          if (letterT < 0.3) {
            dx = (letterT / 0.3) * 0.025; dy = 0.02
          } else {
            const a = ((letterT - 0.3) / 0.7) * 1.8 * Math.PI
            dx = 0.0125 + 0.0125 * Math.cos(a)
            dy = 0.02 + 0.02 * Math.sin(a)
          }
          break
        case 9: // n
          if (letterT < 0.5) {
            dx = 0; dy = (letterT / 0.5) * 0.04
          } else {
            const t = (letterT - 0.5) / 0.5
            dx = t * 0.025; dy = 0.04 * Math.sin(t * Math.PI / 2)
          }
          break
        case 10: // t
          if (letterT < 0.6) {
            dx = 0.012; dy = (letterT / 0.6) * 0.06
          } else {
            dx = ((letterT - 0.6) / 0.4) * 0.025; dy = 0.04
          }
          break
      }
      ex = lx + dx
      ey = ly + dy
    } else if (i < 2150) {
      // 10. Clipboard Document Lines
      const lineIdx = i - 1850
      let lx = 0
      let ly = 0
      let w = 0
      if (lineIdx < 40) {
        ly = 0.46; lx = 0.28; w = 0.67
      } else if (lineIdx < 80) {
        ly = 0.34; lx = 0.28; w = 0.57
      } else if (lineIdx < 120) {
        ly = -0.04; lx = 0.28; w = 0.67
      } else if (lineIdx < 160) {
        ly = -0.16; lx = 0.28; w = 0.52
      } else if (lineIdx < 200) {
        ly = -0.54; lx = 0.28; w = 0.67
      } else if (lineIdx < 240) {
        ly = -0.66; lx = 0.28; w = 0.57
      } else if (lineIdx < 260) {
        ly = -0.85; lx = 0.05; w = 0.90
      } else if (lineIdx < 280) {
        ly = -0.98; lx = 0.05; w = 0.90
      } else {
        ly = -1.11; lx = 0.05; w = 0.70
      }
      const t = (lineIdx % 40) / 40
      ex = lx + t * w + getDeterministicRandom(i, 62) * 0.01
      ey = ly + getDeterministicRandom(i, 63) * 0.005
    } else if (i < 2400) {
      // 11. Profile 1 (Red, magnified avatar centered at (0.08, 0.40))
      const idx = i - 2150
      if (idx < 160) {
        // Outer avatar circle: radius 0.16
        const t = (idx / 160) * Math.PI * 2
        const r = 0.16 * Math.sqrt(getDeterministicRandom(idx, 64) + 0.5)
        ex = 0.08 + r * Math.cos(t)
        ey = 0.40 + r * Math.sin(t)
      } else if (idx < 205) {
        // Head silhouette: radius 0.045
        const silhouetteIdx = idx - 160
        const t = (silhouetteIdx / 45) * Math.PI * 2
        const r = 0.045 * Math.sqrt(getDeterministicRandom(silhouetteIdx, 65) + 0.5)
        ex = 0.08 + r * Math.cos(t)
        ey = 0.45 + r * Math.sin(t)
      } else {
        // Shoulder silhouette arc
        const silhouetteIdx = idx - 205
        const t = (silhouetteIdx / 45) * Math.PI
        ex = 0.08 + 0.09 * Math.cos(t + Math.PI)
        ey = 0.28 - 0.06 + 0.07 * Math.sin(t + Math.PI)
      }
    } else if (i < 2700) {
      // 12. Profile 2 (Yellow, regular avatar centered at (0.08, -0.10))
      const idx = i - 2400
      if (idx < 180) {
        // Outer avatar circle: radius 0.08
        const t = (idx / 180) * Math.PI * 2
        const r = 0.08 * Math.sqrt(getDeterministicRandom(idx, 66) + 0.5)
        ex = 0.08 + r * Math.cos(t)
        ey = -0.10 + r * Math.sin(t)
      } else if (idx < 240) {
        // Head silhouette: radius 0.025
        const silhouetteIdx = idx - 180
        const t = (silhouetteIdx / 60) * Math.PI * 2
        const r = 0.025 * Math.sqrt(getDeterministicRandom(silhouetteIdx, 67) + 0.5)
        ex = 0.08 + r * Math.cos(t)
        ey = -0.07 + r * Math.sin(t)
      } else {
        // Shoulder silhouette arc
        const silhouetteIdx = idx - 240
        const t = (silhouetteIdx / 60) * Math.PI
        ex = 0.08 + 0.05 * Math.cos(t + Math.PI)
        ey = -0.16 - 0.03 + 0.045 * Math.sin(t + Math.PI)
      }
    } else {
      // 13. Profile 3 (Green, regular avatar centered at (0.08, -0.60))
      const idx = i - 2700
      if (idx < 180) {
        // Outer avatar circle: radius 0.08
        const t = (idx / 180) * Math.PI * 2
        const r = 0.08 * Math.sqrt(getDeterministicRandom(idx, 68) + 0.5)
        ex = 0.08 + r * Math.cos(t)
        ey = -0.60 + r * Math.sin(t)
      } else if (idx < 240) {
        // Head silhouette: radius 0.025
        const silhouetteIdx = idx - 180
        const t = (silhouetteIdx / 60) * Math.PI * 2
        const r = 0.025 * Math.sqrt(getDeterministicRandom(silhouetteIdx, 69) + 0.5)
        ex = 0.08 + r * Math.cos(t)
        ey = -0.57 + r * Math.sin(t)
      } else {
        // Shoulder silhouette arc
        const silhouetteIdx = idx - 240
        const t = (silhouetteIdx / 60) * Math.PI
        ex = 0.08 + 0.05 * Math.cos(t + Math.PI)
        ey = -0.66 - 0.03 + 0.045 * Math.sin(t + Math.PI)
      }
    }

    return { x: ex, y: ey, z: ez }
  }

  const getSmoothProgress = (p: number) => {
    const base = Math.floor(p)
    const frac = p - base
    if (frac < 0.25) {
      return base
    } else if (frac > 0.75) {
      return base + 1
    } else {
      const t = (frac - 0.25) / 0.5
      const smoothT = t * t * (3 - 2 * t)
      return base + smoothT
    }
  }

  const updateTargets = (progress: number) => {
    const smoothed = getSmoothProgress(progress)
    const p = Math.max(0, Math.min(4, smoothed))
    const baseIndex = Math.floor(p)
    const factor = p - baseIndex

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      let p1 = { x: 0, y: 0, z: 0 }
      let p2 = { x: 0, y: 0, z: 0 }

      if (baseIndex === 0) {
        p1 = getFAANGPosition(i)
        p2 = getFAANGPosition(i)
      } else if (baseIndex === 1) {
        p1 = getFAANGPosition(i)
        p2 = getResumePosition(i)
      } else if (baseIndex === 2) {
        p1 = getResumePosition(i)
        p2 = getTickPosition(i)
      } else if (baseIndex === 3) {
        p1 = getTickPosition(i)
        p2 = getEmojiPosition(i)
      } else {
        p1 = getEmojiPosition(i)
        p2 = p1
      }

      targetPositions.current[i * 3] = p1.x + (p2.x - p1.x) * factor
      targetPositions.current[i * 3 + 1] = p1.y + (p2.y - p1.y) * factor
      targetPositions.current[i * 3 + 2] = p1.z + (p2.z - p1.z) * factor
    }
  }

  const getBaseColor = (index: number, progress: number) => {
    const smoothed = getSmoothProgress(progress)
    const p = Math.max(0, Math.min(4, smoothed))
    const baseIndex = Math.floor(p)
    const factor = p - baseIndex

    // Color definitions for each morph state
    const c1 = new THREE.Color()
    const pt = landPoints.current[index]
    if (pt && pt.isLand) {
      c1.set('#38bdf8') // Electric Blue Land
    } else {
      c1.set('#010204') // Sub-black Ocean
    }

    const c2 = new THREE.Color()
    const group = Math.floor(index / 500)
    const idx = index % 500

    if (group === 0) {
      c2.set('#0081fb') // Meta blue
    } else if (group === 1) {
      c2.set('#e0aa3e') // Anthropic warm copper/gold
    } else if (group === 2) {
      c2.set('#39ff14') // NVIDIA neon green
    } else if (group === 3) {
      // Google: Multi-colored circular segment 'G'
      if (idx >= 380) {
        c2.set('#4285f4') // Shelf is Google Blue
      } else {
        const theta = 30 + 300 * (idx / 380)
        if (theta >= 45 && theta < 135) {
          c2.set('#ea4335') // Google Red
        } else if (theta >= 135 && theta < 225) {
          c2.set('#fbbc05') // Google Yellow
        } else if (theta >= 225 && theta < 315) {
          c2.set('#34a853') // Google Green
        } else {
          c2.set('#4285f4') // Google Blue
        }
      }
    } else if (group === 4) {
      c2.set('#ffffff') // OpenAI clean white
    } else {
      c2.set('#ffffff') // SpaceX clean white
    }

    const c3 = new THREE.Color()
    if (index < 700) {
      c3.set('#9ca3af') // Resume page outline
    } else {
      c3.set('#ffffff') // Resume text lines
    }

    const c4 = new THREE.Color('#10b981') // Green Tick

    const c5 = new THREE.Color()
    if (index < 150) {
      // Speech Bubble & Dots
      if (index >= 130) {
        c5.set('#ffffff') // Dots: white
      } else {
        c5.set('#0d9488') // Bubble: teal/cyan
      }
    } else if (index < 450) {
      c5.set('#818cf8') // Torso & Arms: Purple shirt
    } else if (index < 550) {
      c5.set('#ffffff') // Face/Skin: White
    } else if (index < 700) {
      c5.set('#1e293b') // Hair: Black/dark slate
    } else if (index < 810) {
      c5.set('#ffffff') // Pants: White
    } else if (index < 850) {
      c5.set('#475569') // Shoes: Slate grey
    } else if (index < 1150) {
      c5.set('#3b82f6') // Magnifying glass: Blue
    } else if (index < 1550) {
      c5.set('#e2e8f0') // Clipboard paper outline & board: White/gray
    } else if (index < 1650) {
      c5.set('#3b82f6') // Clipboard Clip: Blue
    } else if (index < 1850) {
      c5.set('#1e293b') // "Recruitment" text: Black/dark slate
    } else if (index < 2150) {
      c5.set('#94a3b8') // Slate gray text lines
    } else if (index < 2400) {
      // Profile 1 (Magnified, inside magnifying glass)
      if (index >= 2310) {
        c5.set('#ffffff') // White head/shoulders
      } else {
        c5.set('#ef4444') // Red circle background
      }
    } else if (index < 2700) {
      // Profile 2: Yellow/orange circle, white head/shoulders
      if (index >= 2580) {
        c5.set('#ffffff')
      } else {
        c5.set('#f59e0b')
      }
    } else {
      // Profile 3: Green circle, white head/shoulders
      if (index >= 2880) {
        c5.set('#ffffff')
      } else {
        c5.set('#10b981')
      }
    }

    if (baseIndex === 0) {
      return c2
    } else if (baseIndex === 1) {
      return c2.clone().lerp(c3, factor)
    } else if (baseIndex === 2) {
      return c3.clone().lerp(c4, factor)
    } else {
      return c4.clone().lerp(c5, factor)
    }
  }

  // Update target progress on prop change
  useEffect(() => {
    scrollProgressRef.current = scrollProgress
  }, [scrollProgress])

  // Mouse move listener
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const container = containerRef.current
      if (!container) return
      mouseActive.current = true
      const rect = container.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      mouse.current.targetX = (x / rect.width) * 2 - 1
      mouse.current.targetY = -(y / rect.height) * 2 + 1
    }
    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  // ── Initialize Three.js Scene ──
  useEffect(() => {
    if (!containerRef.current) return
    const canvas = cobeCanvasRef.current
    if (!canvas) return

    // 1. Precompute Land Points to pack 100% of particles onto continents including polar caps
    startTimeRef.current = Date.now()
    lastTimeRef.current = Date.now()
    const allLandCoords: { phi: number; theta: number; isLand: boolean }[] = []
    const BASE_COUNT = 15000

    for (let i = 0; i < BASE_COUNT; i++) {
      const phi = Math.acos(-1 + (2 * i) / BASE_COUNT)
      const theta = Math.sqrt(BASE_COUNT * Math.PI) * phi

      const lat = Math.PI / 2 - phi
      const lon = ((theta + Math.PI) % (Math.PI * 2)) - Math.PI

      const continents = [
        // North America & Greenland
        { lat: 0.84, lon: -1.75, r: 0.55 },
        { lat: 1.08, lon: -2.6, r: 0.28 },
        { lat: 1.25, lon: -0.7, r: 0.35 },
        { lat: 0.35, lon: -1.75, r: 0.15 },
        { lat: 0.25, lon: -1.3, r: 0.12 },

        // South America
        { lat: -0.15, lon: -1.0, r: 0.38 },
        { lat: -0.6, lon: -1.15, r: 0.35 },

        // Africa
        { lat: 0.4, lon: 0.3, r: 0.42 },
        { lat: -0.25, lon: 0.4, r: 0.35 },
        { lat: -0.35, lon: 0.82, r: 0.12 },

        // Eurasia
        { lat: 1.0, lon: 1.6, r: 0.7 },
        { lat: 0.95, lon: 0.3, r: 0.38 },
        { lat: 1.1, lon: 0.35, r: 0.2 },
        { lat: 0.95, lon: -0.04, r: 0.08 },
        { lat: 0.45, lon: 0.8, r: 0.2 },
        { lat: 0.38, lon: 1.38, r: 0.22 },
        { lat: 0.65, lon: 1.85, r: 0.45 },
        { lat: 0.28, lon: 1.8, r: 0.18 },
        { lat: 0.65, lon: 2.4, r: 0.08 },

        // Australia & Southeast Asia
        { lat: -0.42, lon: 2.35, r: 0.35 },
        { lat: -0.1, lon: 2.1, r: 0.25 },
        { lat: -0.72, lon: 3.0, r: 0.08 },
      ]

      const noise = Math.sin(lat * 18) * Math.cos(lon * 18) * 0.08 + Math.sin(lat * 35) * 0.03

      let isLand = false

      // Arctic polar cap (North Pole)
      const arcticNoise = Math.sin(lon * 6) * 0.04 + Math.cos(lon * 12) * 0.02
      if (lat > 1.2 + arcticNoise) {
        isLand = true
      }

      // Antarctic polar cap (South Pole)
      const antarcticaNoise = Math.sin(lon * 8) * 0.05 + Math.cos(lon * 15) * 0.02
      if (lat < -1.15 + antarcticaNoise) {
        isLand = true
      }

      if (!isLand) {
        for (const c of continents) {
          const dLat = lat - c.lat
          const dLon = lon - c.lon
          const dist = Math.sqrt(dLat * dLat + dLon * dLon)
          if (dist < c.r + noise) {
            isLand = true
            break
          }
        }
      }

      if (isLand) {
        allLandCoords.push({ phi, theta, isLand: true })
      }
    }

    const coords: { phi: number; theta: number; isLand: boolean }[] = []
    if (allLandCoords.length >= PARTICLE_COUNT) {
      for (let j = 0; j < PARTICLE_COUNT; j++) {
        const index = Math.floor((j * allLandCoords.length) / PARTICLE_COUNT)
        coords.push(allLandCoords[index])
      }
    } else {
      coords.push(...allLandCoords)
      let idx = 0
      while (coords.length < PARTICLE_COUNT) {
        const phi = Math.acos(-1 + (2 * idx) / PARTICLE_COUNT)
        const theta = Math.sqrt(PARTICLE_COUNT * Math.PI) * phi
        coords.push({ phi, theta, isLand: false })
        idx++
      }
    }
    landPoints.current = coords

    const container = containerRef.current
    const width = container.clientWidth
    const height = container.clientHeight

    // 2. Scene
    const scene = new THREE.Scene()
    sceneRef.current = scene

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100)
    camera.position.z = 7
    cameraRef.current = camera

    // 3. Renderer
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch (err) {
      console.warn('WebGL context creation failed, falling back to CSS animation:', err)
      setTimeout(() => setHasWebGL(false), 0)
      return
    }
    renderer.setSize(width, height)
    renderer.setPixelRatio(window.devicePixelRatio)
    container.appendChild(renderer.domElement)
    rendererRef.current = renderer

    // 4. Geometry & Particles
    const geometry = new THREE.BufferGeometry()

    // Initialize stable coordinates to globe
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const pos = getGlobePosition(i)
      currentPositions.current[i * 3] = pos.x
      currentPositions.current[i * 3 + 1] = pos.y
      currentPositions.current[i * 3 + 2] = pos.z

      const color = getBaseColor(i, 0)
      currentColors.current[i * 3] = color.r
      currentColors.current[i * 3 + 1] = color.g
      currentColors.current[i * 3 + 2] = color.b
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(currentPositions.current, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(currentColors.current, 3))

    // Soft circle glow texture
    const glowTexture = createGlowTexture()
    const pointsMaterial = new THREE.PointsMaterial({
      size: 0.046,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: glowTexture || undefined,
    })

    const points = new THREE.Points(geometry, pointsMaterial)
    scene.add(points)
    pointsRef.current = points

    // Init targets
    updateTargets(scrollProgress)

    // Initialize Cobe Globe
    let cobeGlobe: any = null
    const initCobe = () => {
      const canvas = cobeCanvasRef.current
      if (!canvas) return

      if (cobeGlobe) {
        cobeGlobe.destroy()
        cobeGlobe = null
      }

      const devicePixelRatio = window.devicePixelRatio || 1
      const size = window.innerHeight * 0.594
      const internalWidth = size * devicePixelRatio
      const internalHeight = size * devicePixelRatio

      canvas.width = internalWidth
      canvas.height = internalHeight

      cobeGlobe = createGlobe(canvas, {
        devicePixelRatio: devicePixelRatio,
        width: internalWidth,
        height: internalHeight,
        phi: phiRef.current,
        theta: thetaRef.current,
        dark: 1,
        scale: 1.1,
        diffuse: 1.2,
        mapSamples: 30000,
        mapBrightness: 12,
        baseColor: [0.4, 0.6509, 1], // sky blue landmasses for visible continents
        markerColor: [1, 1, 1],
        glowColor: [0.2745, 0.5765, 0.898], // glowing blue atmosphere
        opacity: 1,
        offset: [0, 0],
        markers: [],
      } as any)
    }

    initCobe()

    // --- Mouse Interaction Handlers for Dragging Globe ---
    const onMouseDown = (e: MouseEvent) => {
      isDragging.current = true
      lastMouseX.current = e.clientX
      lastMouseY.current = e.clientY
      if (cobeCanvasRef.current) {
        cobeCanvasRef.current.style.cursor = "grabbing"
      }
    }

    const onMouseMove = (e: MouseEvent) => {
      if (isDragging.current) {
        const deltaX = e.clientX - lastMouseX.current
        const deltaY = e.clientY - lastMouseY.current

        const rotationSpeed = 0.005
        phiRef.current += deltaX * rotationSpeed
        thetaRef.current = Math.max(
          -Math.PI / 2,
          Math.min(Math.PI / 2, thetaRef.current - deltaY * rotationSpeed)
        )

        lastMouseX.current = e.clientX
        lastMouseY.current = e.clientY
      }
    }

    const onMouseUp = () => {
      isDragging.current = false
      if (cobeCanvasRef.current) {
        cobeCanvasRef.current.style.cursor = "grab"
      }
    }

    const onMouseLeave = () => {
      if (isDragging.current) {
        isDragging.current = false
        if (cobeCanvasRef.current) {
          cobeCanvasRef.current.style.cursor = "grab"
        }
      }
    }

    canvas.addEventListener("mousedown", onMouseDown)
    canvas.addEventListener("mousemove", onMouseMove)
    canvas.addEventListener("mouseup", onMouseUp)
    canvas.addEventListener("mouseleave", onMouseLeave)

    // Resize handler
    const handleResize = () => {
      const w = container.clientWidth
      const h = container.clientHeight
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      initCobe()
    }
    window.addEventListener('resize', handleResize)

    // ── Animation loop with closure variables ──
    let animationFrameId: number

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate)

      const positionsAttr = geometry.attributes.position as THREE.BufferAttribute
      const colorsAttr = geometry.attributes.color as THREE.BufferAttribute
      const posArr = positionsAttr.array as Float32Array
      const colArr = colorsAttr.array as Float32Array

      // Read current live progress from ref
      const currentProgress = scrollProgressRef.current
      updateTargets(currentProgress)

      // Calculate target shift based on current text block positions (left vs right alignment)
      // Phase 0: Left text -> Shift Right (+2.2)
      // Phase 1: Right text -> Shift Left (-2.2)
      // Phase 2: Left text -> Shift Right (+2.2)
      // Phase 3: Right text -> Shift Left (-2.2)
      // Phase 4: Left text -> Shift Right (+2.2)
      const shifts = [2.2, -2.65, 2.2, -2.2, 2.2]
      const base = Math.floor(currentProgress)
      const next = Math.min(shifts.length - 1, base + 1)
      const factor = currentProgress - base
      const targetShiftX = shifts[base] + (shifts[next] - shifts[base]) * factor

      // Smoothly slide the points container x position
      points.position.x += (targetShiftX - points.position.x) * 0.05

      if (cobeCanvasRef.current) {
        const shiftX_vh = points.position.x * 12.3718
        cobeCanvasRef.current.style.transform = `translate(-50%, -50%) translate3d(${shiftX_vh}vh, 0, 0)`
      }

      // Smooth mouse coordinate tracking (increased to 0.2 for fast responsiveness)
      mouse.current.x += (mouse.current.targetX - mouse.current.x) * 0.2
      mouse.current.y += (mouse.current.targetY - mouse.current.y) * 0.2

      // Calculate world coordinates of the mouse at z = 0 based on canvas aspect ratio
      const aspect = container.clientWidth / container.clientHeight
      const vHeight = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360)
      const vWidth = vHeight * aspect

      const mouseVector = new THREE.Vector3(
        mouse.current.x * (vWidth / 2),
        mouse.current.y * (vHeight / 2),
        0
      )
      const repulsionRadius = MOUSE_REPULSION_RADIUS
      const repulsionStrength = MOUSE_REPULSION_STRENGTH

      // Adjust mouse repulsion vector relative to the shifted points position
      const localMouseX = mouseVector.x - points.position.x

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const i3 = i * 3

        let cx = posArr[i3]
        let cy = posArr[i3 + 1]
        let cz = posArr[i3 + 2]

        const tx = targetPositions.current[i3]
        const ty = targetPositions.current[i3 + 1]
        const tz = targetPositions.current[i3 + 2]

        // Spring dynamics
        velocities.current[i3] += (tx - cx) * 0.015 - velocities.current[i3] * 0.08
        velocities.current[i3 + 1] += (ty - cy) * 0.015 - velocities.current[i3 + 1] * 0.08
        velocities.current[i3 + 2] += (tz - cz) * 0.015 - velocities.current[i3 + 2] * 0.08

        cx += velocities.current[i3]
        cy += velocities.current[i3 + 1]
        cz += velocities.current[i3 + 2]

        // Mouse displacement repulsion
        if (mouseActive.current) {
          const dx = cx - localMouseX
          const dy = cy - mouseVector.y
          const dz = cz - mouseVector.z
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)

          if (dist < repulsionRadius) {
            const force = (repulsionRadius - dist) / repulsionRadius * repulsionStrength
            const rx = (dx / (dist + 0.001)) * force
            const ry = (dy / (dist + 0.001)) * force
            const rz = (dz / (dist + 0.001)) * force

            cx += rx
            cy += ry
            cz += rz
          }
        }

        posArr[i3] = cx
        posArr[i3 + 1] = cy
        posArr[i3 + 2] = cz

        // Colors blending
        const targetColor = getBaseColor(i, currentProgress)
        colArr[i3] += (targetColor.r - colArr[i3]) * 0.05
        colArr[i3 + 1] += (targetColor.g - colArr[i3 + 1]) * 0.05
        colArr[i3 + 2] += (targetColor.b - colArr[i3 + 2]) * 0.05
      }

      positionsAttr.needsUpdate = true
      colorsAttr.needsUpdate = true

      // Frame-rate independent rotation update
      const now = Date.now()
      const delta = (now - lastTimeRef.current) * 0.001
      lastTimeRef.current = now

      if (!isDragging.current) {
        phiRef.current += delta * 0.15
      }

      // Three.js particles are aligned flat to the screen (FAANG, Resume, Tick, Emoji) so they remain stable and stationary.
      points.rotation.y = 0
      points.rotation.x = 0

      // Particle opacity: fully opaque when globe is visible (progress < 1), fade in after that
      // At progress=0: globe shows, particles hidden behind globe (opacity 0 → fade in at 0.6+)
      // At progress=1+: globe gone, particles fully visible
      if (points.material) {
        const particleOpacity = currentProgress < 0.6
          ? 0                                                // hidden behind globe
          : Math.min(1, (currentProgress - 0.6) / 0.4)     // fade in 0.6 → 1.0
        ;(points.material as THREE.PointsMaterial).opacity = particleOpacity
      }

      // Update Cobe globe rotation
      if (cobeGlobe && currentProgress < 0.8) {
        cobeGlobe.update({
          phi: phiRef.current,
          theta: thetaRef.current,
        })
      }

      renderer.render(scene, camera)
    }

    animate()

    // ── Safe Cleanup ──
    return () => {
      window.removeEventListener('resize', handleResize)
      if (animationFrameId) cancelAnimationFrame(animationFrameId)
      if (renderer) {
        renderer.dispose()
        if (renderer.domElement && container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement)
        }
      }
      if (cobeGlobe) {
        cobeGlobe.destroy()
      }
      if (canvas) {
        canvas.removeEventListener("mousedown", onMouseDown)
        canvas.removeEventListener("mousemove", onMouseMove)
        canvas.removeEventListener("mouseup", onMouseUp)
        canvas.removeEventListener("mouseleave", onMouseLeave)
      }
    }
  }, [])

  if (!hasWebGL) {
    // Elegant CSS Fallback that shifts based on scrollProgress
    const shifts = [30, -30, 30, -30, 30] // Percentage translations
    const base = Math.floor(scrollProgress)
    const next = Math.min(shifts.length - 1, base + 1)
    const factor = scrollProgress - base
    const shiftX = shifts[base] + (shifts[next] - shifts[base]) * factor

    return (
      <div className="fixed inset-0 w-screen h-screen -z-10 pointer-events-none bg-[#030303] flex items-center justify-center overflow-hidden">
        {/* Ambient background glows */}
        <div className="absolute w-[500px] h-[500px] rounded-full bg-blue-500/5 blur-[120px] animate-pulse duration-[8s]" />

        {/* Glowing CSS Orb */}
        <div
          className="relative w-80 h-80 rounded-full flex items-center justify-center transition-transform duration-500 ease-out"
          style={{
            transform: `translateX(${shiftX}%) scale(${1 + (scrollProgress * 0.05)})`,
          }}
        >
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#5b73ff]/15 to-[#00c781]/15 blur-2xl animate-pulse" />
          <div className="w-44 h-44 rounded-full bg-gradient-to-br from-[#38bdf8]/35 via-[#5b73ff]/25 to-[#00c781]/35 blur-xl animate-spin" style={{ animationDuration: '25s' }} />
          <div className="absolute w-24 h-24 rounded-full bg-white/[0.03] backdrop-blur-xl border border-white/10 shadow-2xl flex items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#5b73ff] to-[#00c781] animate-ping opacity-60" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 w-screen h-screen -z-10 pointer-events-none bg-[#030303]">
      <canvas
        ref={cobeCanvasRef}
        className="absolute transition-opacity duration-500"
        style={{
          width: '59.4vh',
          height: '59.4vh',
          left: 'calc(50vw - 2.5vh)',
          top: '50%',
          transform: 'translateY(-50%)',
          opacity: Math.max(0, 1 - scrollProgress * 1.5),
          display: scrollProgress >= 0.8 ? 'none' : 'block',
          pointerEvents: scrollProgress >= 0.8 ? 'none' : 'auto',
          cursor: 'grab',
        }}
      />
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full"
      />
    </div>
  )
}

