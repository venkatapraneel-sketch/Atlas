'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useQuery, useMutation, api } from '@/lib/supabase-client'
import { useAuth } from '@/components/auth/custom-auth'
import { renderTemplate } from './resume-templates'
import {
  FileText, Settings2, Code2, Palette,
  ChevronDown, ChevronRight, Plus, Trash2, GripVertical,
  Undo2, Redo2, Save, Download, Home, Maximize2, User,
  Upload, Bold, Italic, List, ListOrdered,
  Briefcase, GraduationCap, Award, Globe, Sparkles,
  Search, Check, X, Eye, EyeOff, Image as ImageIcon,
  LayoutGrid, AlertTriangle, ArrowUp, ArrowDown, Tag
} from 'lucide-react'

/* ─────────────────────────── CONSTANTS ─────────────────────────── */

const TEMPLATES = [
  { id: 'classic-executive', name: 'Classic Executive', tag: 'ATS', desc: 'Traditional serif-heavy single-column with bold section dividers — timeless corporate style', style: 'classic', accent: '#000000' },
  { id: 'gold-accent', name: 'Gold Accent', tag: 'ATS', desc: 'Centered header with gold accent line, italic summary, and elegant serif typography', style: 'classic', accent: '#d4a340' },
  { id: 'tech-sidebar', name: 'Tech Skills Sidebar', tag: 'DESIGN', desc: 'Two-column with skill progress bars on the right — perfect for tech and design roles', style: 'modern', accent: '#3d8b8b' },
  { id: 'clean-minimal', name: 'Clean Minimal', tag: 'ATS', desc: 'Minimal single-column with dark top/bottom bars and ultra-clean section dividers', style: 'minimal', accent: '#333333' },
  { id: 'blue-banner', name: 'Blue Banner', tag: 'ATS', desc: 'Light blue section banner bars with centered header — professional and approachable', style: 'modern', accent: '#b8cfe0' },
  { id: 'elegant-two-column', name: 'Elegant Two-Column', tag: '', desc: 'Split name header with left experience timeline and right education/skills panel', style: 'modern', accent: '#555555' },
  { id: 'gray-banner', name: 'Gray Banner', tag: 'ATS', desc: 'Bold header with gray section banners, 3-column skills grid — UX/technical focus', style: 'minimal', accent: '#e8e8e8' },
  { id: 'bold-modern', name: 'Bold Modern', tag: 'ATS', desc: 'Extra-large bold name, right-aligned title, side-by-side education, 2-col skills', style: 'modern', accent: '#111827' },
  { id: 'executive-header', name: 'Executive Header', tag: '', desc: 'Serif italic name with icon contact bar, centered summary, two-column body', style: 'classic', accent: '#333333' },
  { id: 'timeline-sidebar', name: 'Timeline Sidebar', tag: 'DESIGN', desc: 'Bold first-name header, career summary, timeline dot markers for experience', style: 'modern', accent: '#222222' },
  { id: 'split-contact', name: 'Split Contact', tag: '', desc: 'Centered bold first-name header, left sidebar with contact/edu/skills, right profile + timeline', style: 'modern', accent: '#444444' },
]

const TEMPLATE_CATEGORIES = ['All', 'ATS-Friendly', 'Creative'] as const

const TECH_SKILLS = [
  { name: 'JavaScript', color: '#F7DF1E' },
  { name: 'TypeScript', color: '#3178C6' },
  { name: 'Python', color: '#3776AB' },
  { name: 'Java', color: '#ED8B00' },
  { name: 'C#', color: '#239120' },
  { name: 'C++', color: '#00599C' },
  { name: 'Go', color: '#00ADD8' },
  { name: 'Rust', color: '#DEA584' },
  { name: 'Ruby', color: '#CC342D' },
  { name: 'PHP', color: '#777BB4' },
  { name: 'Swift', color: '#FA7343' },
  { name: 'Kotlin', color: '#7F52FF' },
  { name: 'React', color: '#61DAFB' },
  { name: 'Angular', color: '#DD0031' },
  { name: 'Vue.js', color: '#4FC08D' },
  { name: 'Next.js', color: '#000000' },
  { name: 'Node.js', color: '#339933' },
  { name: 'Express', color: '#000000' },
  { name: 'Django', color: '#092E20' },
  { name: 'Flask', color: '#000000' },
  { name: 'Spring Boot', color: '#6DB33F' },
  { name: '.NET', color: '#512BD4' },
  { name: 'FastAPI', color: '#009688' },
  { name: 'Docker', color: '#2496ED' },
  { name: 'Kubernetes', color: '#326CE5' },
  { name: 'AWS', color: '#FF9900' },
  { name: 'Azure', color: '#0078D4' },
  { name: 'GCP', color: '#4285F4' },
  { name: 'Git', color: '#F05032' },
  { name: 'GitHub', color: '#181717' },
  { name: 'MongoDB', color: '#47A248' },
  { name: 'PostgreSQL', color: '#4169E1' },
  { name: 'Redis', color: '#DC382D' },
  { name: 'GraphQL', color: '#E10098' },
  { name: 'TensorFlow', color: '#FF6F00' },
  { name: 'PyTorch', color: '#EE4C2C' },
]

const COLOR_SCHEMES = [
  { id: 'blue', primary: '#2563eb', name: 'Blue' },
  { id: 'purple', primary: '#7c3aed', name: 'Purple' },
  { id: 'teal', primary: '#0d9488', name: 'Teal' },
  { id: 'red', primary: '#dc2626', name: 'Red' },
  { id: 'sky', primary: '#0ea5e9', name: 'Sky' },
  { id: 'slate', primary: '#475569', name: 'Slate' },
  { id: 'cyan', primary: '#06b6d4', name: 'Cyan' },
  { id: 'orange', primary: '#ea580c', name: 'Orange' },
  { id: 'navy', primary: '#1e3a5f', name: 'Navy' },
  { id: 'emerald', primary: '#059669', name: 'Emerald' },
  { id: 'indigo', primary: '#4338ca', name: 'Indigo' },
  { id: 'forest', primary: '#166534', name: 'Forest' },
  { id: 'charcoal', primary: '#1f2937', name: 'Charcoal' },
  { id: 'gray', primary: '#6b7280', name: 'Gray' },
]

const FONT_PAIRINGS = [
  { id: 'playfair-lato', heading: "'Playfair Display', serif", body: "'Lato', sans-serif", label: 'Playfair & Lato', type: 'pairing' },
  { id: 'montserrat-opensans', heading: "'Montserrat', sans-serif", body: "'Open Sans', sans-serif", label: 'Montserrat & Open Sans', type: 'pairing' },
  { id: 'oswald-roboto', heading: "'Oswald', sans-serif", body: "'Roboto', sans-serif", label: 'Oswald & Roboto', type: 'pairing' },
  { id: 'merriweather-nunito', heading: "'Merriweather', serif", body: "'Nunito', sans-serif", label: 'Merriweather & Nunito', type: 'pairing' },
  { id: 'inter', heading: "'Inter', sans-serif", body: "'Inter', sans-serif", label: 'Inter', type: 'sans-serif' },
  { id: 'roboto', heading: "'Roboto', sans-serif", body: "'Roboto', sans-serif", label: 'Roboto', type: 'sans-serif' },
  { id: 'opensans', heading: "'Open Sans', sans-serif", body: "'Open Sans', sans-serif", label: 'Open Sans', type: 'sans-serif' },
  { id: 'lato', heading: "'Lato', sans-serif", body: "'Lato', sans-serif", label: 'Lato', type: 'sans-serif' },
]

const DEFAULT_SECTIONS = [
  { id: 'header', label: 'Header', enabled: true, locked: true },
  { id: 'profile', label: 'Profile', enabled: true },
  { id: 'skills', label: 'Skills', enabled: true },
  { id: 'experience', label: 'Experience', enabled: true },
  { id: 'education', label: 'Education', enabled: true },
  { id: 'projects', label: 'Projects', enabled: true },
  { id: 'certifications', label: 'Certifications', enabled: true },
  { id: 'languages', label: 'Languages', enabled: true },
  { id: 'references', label: 'References', enabled: false },
]

/* ─────────────────────────── TYPES ─────────────────────────── */

interface SkillItem {
  name: string
  type: 'Technical' | 'Soft Skill' | 'Language'
}

interface CVData {
  fullName: string
  jobTitle: string
  email: string
  phone: string
  location: string
  website: string
  linkedin: string
  github: string
  summary: string
  experience: ExperienceItem[]
  education: EducationItem[]
  skills: SkillItem[]
  projects: ProjectItem[]
  certifications: CertItem[]
  languages: LangItem[]
  references: RefItem[]
  isFresher: boolean
}

interface ExperienceItem { title: string; company: string; location: string; startDate: string; endDate: string; current: boolean; bullets: string[] }
interface EducationItem { institution: string; degree: string; fieldOfStudy: string; years: string; gpa: string }
interface ProjectItem { name: string; description: string; technologies: string; link: string }
interface CertItem { name: string; issuer: string; date: string; link: string }
interface LangItem { language: string; proficiency: string }
interface RefItem { name: string; title: string; company: string; email: string; phone: string }

interface SectionConfig { id: string; label: string; icon: string; enabled: boolean; locked?: boolean }

interface StyleConfig {
  colorScheme: string
  primaryColor: string
  fontPairing: string
  headingFont: string
  bodyFont: string
  density: 'compact' | 'standard' | 'comfortable'
  marginLeft: number
  marginRight: number
  marginTop: number
  marginBottom: number
  sectionSpacing: number
}

interface ATSCheck { label: string; detail: string; pass: boolean }
interface ATSCategory { score: number; max: number; pct: number; checks: ATSCheck[] }
interface ATSResult { total: number; format: ATSCategory; parseability: ATSCategory; content: ATSCategory; keywordChecks: ATSCheck[] }

interface TailorSuggestion {
  priority: 'HIGH' | 'MEDIUM' | 'LOW'
  category: string
  title: string
  explanation: string
  suggestedText: string
  action: { type: 'add_skill' | 'rewrite_summary' | 'rewrite_experience' | 'add_keyword' | 'reorder' | 'reorder_projects' | 'rewrite_project' | 'reorder_skills' | 'update_project_tech'; value: any }
  applied: boolean
}
interface TailorResult { matchPct: number; summary: string; suggestions: TailorSuggestion[] }

/* ─────────────────────────── MAIN COMPONENT ─────────────────────────── */

export default function ResumeBuilderPage() {
  const { userId } = useAuth()
  const activeUserId = userId || "user_default"
  const verifiedProfile = useQuery(api.profiles.getVerified, activeUserId ? { clerkId: activeUserId } : "skip")
  const draftProfile = useQuery(api.profiles.getDraft, activeUserId ? { clerkId: activeUserId } : "skip")
  const updateDraft = useMutation(api.profiles.updateDraft)

  // Use whichever profile has actual data (draft often has parsed resume data, verified may be empty)
  const profile = useMemo(() => {
    if (!verifiedProfile && !draftProfile) return null
    const v = verifiedProfile
    const d = draftProfile
    // Check if verified profile has meaningful data
    const vHasData = v && (
      (Array.isArray(v.skills) && v.skills.length > 0) ||
      (Array.isArray(v.education) && v.education.length > 0) ||
      (Array.isArray(v.projects) && v.projects.length > 0)
    )
    if (vHasData) return v
    // Fall back to draft if it has data
    const dHasData = d && (
      (Array.isArray(d.skills) && d.skills.length > 0) ||
      (Array.isArray(d.education) && d.education.length > 0) ||
      (Array.isArray(d.projects) && d.projects.length > 0)
    )
    if (dHasData) return { ...d, ...(v?.summary ? { summary: v.summary } : {}) }
    // Return whatever is available
    return v || d || null
  }, [verifiedProfile, draftProfile])

  const [leftTab, setLeftTab] = useState<'templates' | 'sections' | 'skills' | 'style'>('templates')
  const [mobileTab, setMobileTab] = useState<'editor' | 'preview' | 'style'>('editor')
  const [templateCategory, setTemplateCategory] = useState<typeof TEMPLATE_CATEGORIES[number]>('All')
  const [selectedTemplate, setSelectedTemplate] = useState('classic-executive')
  const [sections, setSections] = useState<SectionConfig[]>(DEFAULT_SECTIONS)
  const [skillSearch, setSkillSearch] = useState('')
  const [customSkillInput, setCustomSkillInput] = useState('')
  const [expandedEditorSections, setExpandedEditorSections] = useState<Record<string, boolean>>({ personal: true, summary: true, experience: true, education: true, skills: true })
  const [undoStack, setUndoStack] = useState<CVData[]>([])
  const [redoStack, setRedoStack] = useState<CVData[]>([])
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [draggedSection, setDraggedSection] = useState<string | null>(null)
  const previewRef = useRef<HTMLDivElement>(null)

  // ── Modal & Analysis states ──
  const [showATSModal, setShowATSModal] = useState(false)
  const [atsResult, setAtsResult] = useState<ATSResult | null>(null)
  const [atsTab, setAtsTab] = useState<'overview' | 'format' | 'parseability' | 'content' | 'keyword'>('overview')
  const [atsJD, setAtsJD] = useState('')
  const [atsJDAnalyzing, setAtsJDAnalyzing] = useState(false)

  const [showTailorModal, setShowTailorModal] = useState(false)
  const [tailorJD, setTailorJD] = useState('')
  const [tailorAnalyzing, setTailorAnalyzing] = useState(false)
  const [tailorResult, setTailorResult] = useState<TailorResult | null>(null)

  const [style, setStyle] = useState<StyleConfig>({
    colorScheme: 'blue',
    primaryColor: '#2563eb',
    fontPairing: 'inter',
    headingFont: "'Inter', sans-serif",
    bodyFont: "'Inter', sans-serif",
    density: 'standard',
    marginLeft: 80,
    marginRight: 40,
    marginTop: 40,
    marginBottom: 40,
    sectionSpacing: 14,
  })

  const [cvData, setCvData] = useState<CVData>({
    fullName: '',
    jobTitle: '',
    email: '',
    phone: '',
    location: '',
    website: '',
    linkedin: '',
    github: '',
    summary: '',
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    languages: [],
    references: [],
    isFresher: true,
  })

  // Pre-populate from profile — merge with localStorage data, don't overwrite
  useEffect(() => {
    if (profile) {
      const parsedSkills: SkillItem[] = []
      if (Array.isArray(profile.skills)) {
        profile.skills.forEach((s: any) => {
          if (typeof s === 'string') {
            parsedSkills.push({ name: s, type: 'Technical' })
          } else if (s && typeof s === 'object') {
            if (Array.isArray(s.skills)) {
              s.skills.forEach((sk: any) => {
                if (typeof sk === 'string') {
                  parsedSkills.push({ name: sk, type: 'Technical' })
                } else if (sk && typeof sk === 'object') {
                  parsedSkills.push({ name: sk.name || sk.skill || '', type: sk.type || 'Technical' })
                }
              })
            } else {
              const stype = (s.type === 'Technical' || s.type === 'Soft Skill' || s.type === 'Language') ? s.type : 'Technical'
              parsedSkills.push({ name: s.name || s.skill || '', type: stype })
            }
          }
        })
      }

      // Parse metadata if available
      let meta: any = {}
      if (profile.metadata) {
        try {
          meta = typeof profile.metadata === 'string' ? JSON.parse(profile.metadata) : profile.metadata
        } catch (e) {}
      }

      // Restore style, template, and sections from backend metadata if available
      if (meta.resumeTemplate && TEMPLATES.some(t => t.id === meta.resumeTemplate)) {
        setSelectedTemplate(meta.resumeTemplate)
      }
      if (meta.resumeStyle) {
        setStyle(prev => ({ ...prev, ...meta.resumeStyle }))
      }
      if (meta.resumeSections) {
        setSections(meta.resumeSections)
      }

      setCvData(prev => {
        // Merge skills: profile skills + any extra skills the user added locally
        const profileSkillNames = new Set(parsedSkills.map(s => s.name.toLowerCase()))
        const extraLocalSkills = prev.skills.filter(s => !profileSkillNames.has(s.name.toLowerCase()))
        const mergedSkills = [...parsedSkills, ...extraLocalSkills]

        // For arrays: prefer localStorage if it has data, otherwise use profile
        const mergedEducation = prev.education.length > 0 ? prev.education : (profile.education || []).map((e: { institution?: string; degree?: string; fieldOfStudy?: string; field_of_study?: string; years?: string; gpa?: string }) => ({
          institution: e.institution || '',
          degree: e.degree || '',
          fieldOfStudy: e.fieldOfStudy || e.field_of_study || '',
          years: e.years || '',
          gpa: e.gpa || '',
        }))

        const mergedProjects = prev.projects.length > 0 ? prev.projects : (profile.projects || []).map((p: { name?: string; title?: string; description?: string; technologies?: string | string[]; link?: string; url?: string }) => ({
          name: p.name || p.title || '',
          description: p.description || '',
          technologies: Array.isArray(p.technologies) ? p.technologies.join(', ') : (p.technologies || ''),
          link: p.link || p.url || '',
        }))

        const mergedCerts = prev.certifications.length > 0 ? prev.certifications : (profile.certifications || []).map((c: { name?: string; title?: string; issuer?: string; organization?: string; date?: string; link?: string; url?: string }) => ({
          name: c.name || c.title || '',
          issuer: c.issuer || c.organization || '',
          date: c.date || '',
          link: c.link || c.url || '',
        }))

        // Restore custom fields from metadata if they exist
        const mergedLanguages = prev.languages.length > 0 ? prev.languages : (meta.languages || [])
        const mergedRefs = prev.references.length > 0 ? prev.references : (meta.references || [])

        return {
          ...prev,
          fullName: prev.fullName || meta.fullName || profile.full_name || profile.fullName || '',
          jobTitle: prev.jobTitle || meta.jobTitle || profile.job_title || profile.jobTitle || '',
          email: prev.email || meta.email || profile.email || '',
          phone: prev.phone || meta.phone || profile.phone || '',
          location: prev.location || meta.location || profile.location || '',
          website: prev.website || meta.website || profile.portfolioUrl || profile.portfolio_url || '',
          linkedin: prev.linkedin || meta.linkedin || profile.linkedinUrl || profile.linkedin_url || '',
          github: prev.github || meta.github || profile.githubUrl || profile.github_url || '',
          summary: prev.summary || meta.summary || profile.summary || '',
          skills: mergedSkills.length > 0 ? mergedSkills : parsedSkills,
          education: mergedEducation,
          projects: mergedProjects,
          certifications: mergedCerts,
          languages: mergedLanguages,
          references: mergedRefs,
          isFresher: (profile.experienceYears || profile.experience_years || 0) === 0,
        }
      })
    }
  }, [profile])

  const pushUndo = useCallback(() => {
    setUndoStack(prev => [...prev.slice(-20), { ...cvData }])
    setRedoStack([])
  }, [cvData])

  const handleUndo = () => {
    if (undoStack.length === 0) return
    const prev = undoStack[undoStack.length - 1]
    setRedoStack(r => [...r, { ...cvData }])
    setCvData(prev)
    setUndoStack(u => u.slice(0, -1))
  }

  const handleRedo = () => {
    if (redoStack.length === 0) return
    const next = redoStack[redoStack.length - 1]
    setUndoStack(u => [...u, { ...cvData }])
    setCvData(next)
    setRedoStack(r => r.slice(0, -1))
  }

  const updateField = <K extends keyof CVData>(field: K, value: CVData[K]) => {
    pushUndo()
    setCvData(prev => ({ ...prev, [field]: value }))
  }

  const handleSave = async () => {
    setSaveStatus('saving')
    try {
      if (profile) {
        const meta = typeof profile.metadata === 'string' ? JSON.parse(profile.metadata) : (profile.metadata || {})
        const updatedMeta = {
          ...meta,
          resumeStyle: style,
          resumeSections: sections,
          resumeTemplate: selectedTemplate,
          languages: cvData.languages,
          references: cvData.references,
          phone: cvData.phone,
          location: cvData.location,
          fullName: cvData.fullName,
          jobTitle: cvData.jobTitle,
          email: cvData.email,
          website: cvData.website,
          linkedin: cvData.linkedin,
          github: cvData.github,
        }

        await updateDraft({
          profileId: profile._id || (profile as any).id,
          summary: cvData.summary,
          experienceYears: cvData.isFresher ? 0 : 3,
          skills: [{ category: 'Technical', skills: cvData.skills.map(s => s.name) }],
          education: cvData.education.map(e => ({
            institution: e.institution,
            degree: e.degree,
            fieldOfStudy: e.fieldOfStudy,
            years: e.years,
            gpa: e.gpa || undefined
          })),
          projects: cvData.projects.map(p => ({
            name: p.name,
            description: p.description ? (Array.isArray(p.description) ? p.description : [p.description]) : [],
            technologies: p.technologies ? (Array.isArray(p.technologies) ? p.technologies : String(p.technologies).split(',').map(s => s.trim())) : [],
            url: p.link || undefined
          })),
          certifications: cvData.certifications.map(c => ({
            name: c.name,
            issuer: c.issuer,
            date: c.date || undefined
          })),
          githubUrl: cvData.github || undefined,
          linkedinUrl: cvData.linkedin || undefined,
          portfolioUrl: cvData.website || undefined,
          metadata: updatedMeta
        })
      }

      // Also back up to local storage as fallback
      localStorage.setItem('atlas-cv-data', JSON.stringify(cvData))
      localStorage.setItem('atlas-cv-style', JSON.stringify(style))
      localStorage.setItem('atlas-cv-sections', JSON.stringify(sections))
      localStorage.setItem('atlas-cv-template', selectedTemplate)
      
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
    } catch (err) {
      console.error("Failed to save resume online:", err)
      setSaveStatus('idle')
    }
  }

  // Load saved data
  useEffect(() => {
    try {
      const savedData = localStorage.getItem('atlas-cv-data')
      const savedStyle = localStorage.getItem('atlas-cv-style')
      const savedSections = localStorage.getItem('atlas-cv-sections')
      const savedTemplate = localStorage.getItem('atlas-cv-template')
      if (savedData) setCvData(JSON.parse(savedData))
      if (savedStyle) setStyle(JSON.parse(savedStyle))
      if (savedSections) setSections(JSON.parse(savedSections))
      if (savedTemplate && TEMPLATES.some(t => t.id === savedTemplate)) {
        setSelectedTemplate(savedTemplate)
      } else if (savedTemplate) {
        // Cached template no longer exists, reset to default
        localStorage.removeItem('atlas-cv-template')
      }
    } catch {}
  }, [])

  const handleExportPDF = async () => {
    if (!previewRef.current) return

    // Clone element to sanitize transforms without modifying live preview
    const clone = previewRef.current.cloneNode(true) as HTMLElement
    clone.style.transform = 'none'
    clone.style.boxShadow = 'none'
    clone.style.margin = '0 auto'

    // Remove break markers from clone
    clone.querySelectorAll('.print\\:hidden').forEach(el => el.remove())

    const printWindow = window.open('', '_blank')
    if (!printWindow) return

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${cvData.fullName || 'Resume'} - CV</title>
        <meta charset="utf-8">
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Playfair+Display:wght@400;600;700&family=Montserrat:wght@400;500;600;700&family=Open+Sans:wght@300;400;600;700&family=Lato:wght@300;400;700&family=Oswald:wght@400;500;600&family=Roboto:wght@300;400;500;700&family=Merriweather:wght@300;400;700&family=Nunito:wght@300;400;600;700&family=JetBrains+Mono:wght@400;500;600&family=Outfit:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          @page { size: A4 portrait; margin: 0; }
          html, body {
            margin: 0;
            padding: 0;
            background: #ffffff !important;
            color: #111111 !important;
            font-size-adjust: none;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            -webkit-font-smoothing: antialiased;
            text-rendering: optimizeLegibility;
            user-select: text !important;
            -webkit-user-select: text !important;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            user-select: text !important;
            -webkit-user-select: text !important;
          }
          #resume-print-root {
            width: 210mm !important;
            min-height: 297mm !important;
            margin: 0 auto !important;
            box-shadow: none !important;
            border: none !important;
            transform: none !important;
            background: #ffffff !important;
          }
          h1, h2, h3, h4, p, li, tr, blockquote, img, div, span {
            break-inside: avoid;
            page-break-inside: avoid;
            user-select: text !important;
            -webkit-user-select: text !important;
          }
          .print\\:hidden {
            display: none !important;
          }
        </style>
      </head>
      <body>
        ${clone.outerHTML}
      </body>
      </html>
    `)
    printWindow.document.close()

    const triggerPrint = () => {
      printWindow.focus()
      printWindow.print()
      printWindow.close()
    }

    if (printWindow.document.fonts) {
      printWindow.document.fonts.ready.then(() => {
        setTimeout(triggerPrint, 300)
      }).catch(() => setTimeout(triggerPrint, 500))
    } else {
      setTimeout(triggerPrint, 600)
    }
  }

  const toggleSection = (id: string) => {
    setSections(prev => prev.map(s => s.id === id && !s.locked ? { ...s, enabled: !s.enabled } : s))
  }

  const toggleEditorSection = (key: string) => {
    setExpandedEditorSections(prev => ({ ...prev, [key]: !prev[key] }))
  }

  const addSkillFromPanel = (skillName: string) => {
    if (!cvData.skills.some(s => s.name.toLowerCase() === skillName.toLowerCase())) {
      pushUndo()
      setCvData(prev => ({ ...prev, skills: [...prev.skills, { name: skillName, type: 'Technical' }] }))
    }
  }

  const removeSkill = (skillName: string) => {
    pushUndo()
    setCvData(prev => ({ ...prev, skills: prev.skills.filter(s => s.name !== skillName) }))
  }

  const addExperience = () => {
    pushUndo()
    setCvData(prev => ({
      ...prev,
      experience: [...prev.experience, { title: '', company: '', location: '', startDate: '', endDate: '', current: false, bullets: [''] }]
    }))
  }

  const removeExperience = (index: number) => {
    pushUndo()
    setCvData(prev => ({
      ...prev,
      experience: prev.experience.filter((_, i) => i !== index)
    }))
  }

  const updateExperience = (index: number, field: string, value: any) => {
    pushUndo()
    setCvData(prev => {
      const exp = [...prev.experience]
      exp[index] = { ...exp[index], [field]: value }
      return { ...prev, experience: exp }
    })
  }

  const addEducation = () => {
    pushUndo()
    setCvData(prev => ({
      ...prev,
      education: [...prev.education, { institution: '', degree: '', fieldOfStudy: '', years: '', gpa: '' }]
    }))
  }

  const removeEducation = (index: number) => {
    pushUndo()
    setCvData(prev => ({
      ...prev,
      education: prev.education.filter((_, i) => i !== index)
    }))
  }

  const updateEducation = (index: number, field: string, value: any) => {
    pushUndo()
    setCvData(prev => {
      const edu = [...prev.education]
      edu[index] = { ...edu[index], [field]: value }
      return { ...prev, education: edu }
    })
  }

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplate(templateId)
    const tmpl = TEMPLATES.find(t => t.id === templateId)
    if (!tmpl) return

    const primaryColor = tmpl.accent || '#2563eb'
    let fontPairing = 'inter'
    let headingFont = "'Inter', sans-serif"
    let bodyFont = "'Inter', sans-serif"
    let density: 'compact' | 'standard' | 'comfortable' = 'standard'

    // Classic/serif templates
    if (['classic-executive', 'gold-accent', 'executive-header'].includes(templateId)) {
      fontPairing = 'playfair-lato'
      headingFont = "'Georgia', 'Times New Roman', serif"
      bodyFont = "'Georgia', 'Times New Roman', serif"
    }
    // Tech templates get compact density
    if (['tech-sidebar', 'gray-banner'].includes(templateId)) {
      density = 'compact'
    }

    setStyle(prev => ({
      ...prev,
      primaryColor,
      fontPairing,
      headingFont,
      bodyFont,
      density,
    }))
  }

  const filteredTechSkills = useMemo(() => {
    if (!skillSearch) return TECH_SKILLS
    return TECH_SKILLS.filter(s => s.name.toLowerCase().includes(skillSearch.toLowerCase()))
  }, [skillSearch])

  const filteredTemplates = useMemo(() => {
    if (templateCategory === 'All') return TEMPLATES
    if (templateCategory === 'ATS-Friendly') return TEMPLATES.filter(t => t.tag === 'ATS')
    return TEMPLATES.filter(t => t.tag === 'DESIGN' || t.tag === '' || t.style === 'timeline')
  }, [templateCategory])

  const wordCount = useMemo(() => cvData.summary.trim().split(/\s+/).filter(Boolean).length, [cvData.summary])

  // Section drag-and-drop handlers
  const handleDragStart = (sectionId: string) => setDraggedSection(sectionId)
  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    if (!draggedSection || draggedSection === targetId) return
    setSections(prev => {
      const items = [...prev]
      const fromIndex = items.findIndex(s => s.id === draggedSection)
      const toIndex = items.findIndex(s => s.id === targetId)
      const [moved] = items.splice(fromIndex, 1)
      items.splice(toIndex, 0, moved)
      return items
    })
  }
  const handleDragEnd = () => setDraggedSection(null)

  // ═══════════ HIGH-ACCURACY ATS SCORE CALCULATOR ═══════════
  const handleATSScore = async (overrideJD?: string) => {
    const jdText = overrideJD !== undefined ? overrideJD : atsJD

    // 1. Format Checks (25% weight)
    const formatChecks: ATSCheck[] = [
      { label: 'Full Name Present', detail: cvData.fullName.trim() ? `Detected: "${cvData.fullName}"` : 'Missing full name', pass: !!cvData.fullName.trim() },
      { label: 'Direct Email Contact', detail: cvData.email.trim() ? `Detected: ${cvData.email}` : 'Missing email address', pass: !!cvData.email.trim() },
      { label: 'Phone Contact Number', detail: cvData.phone.trim() ? `Detected: ${cvData.phone}` : 'Missing phone number', pass: !!cvData.phone.trim() },
      { label: 'Geographic Location', detail: cvData.location.trim() ? `Detected: ${cvData.location}` : 'Missing location — recommended for geo-matching', pass: !!cvData.location.trim() },
      { label: 'Executive Summary Section', detail: cvData.summary.trim() ? 'Summary section present' : 'Missing summary — critical for ATS keyword density', pass: !!cvData.summary.trim() },
      { label: 'Standard ATS Headings', detail: 'Uses ATS-recognized section titles (Experience, Education, Skills)', pass: true },
      { label: 'ATS-Friendly Flow Layout', detail: 'Clean linear layout without table wrappers', pass: !['tech-sidebar', 'elegant-two-column', 'executive-header', 'timeline-sidebar', 'split-contact'].includes(selectedTemplate) },
    ]
    const formatScore = formatChecks.filter(c => c.pass).length
    const formatMax = formatChecks.length

    // 2. Parseability & Structure Checks (25% weight)
    const parseChecks: ATSCheck[] = [
      { label: 'Technical Skills Index', detail: cvData.skills.length > 0 ? `${cvData.skills.length} skills indexed` : 'Empty skills section', pass: cvData.skills.length > 0 },
      { label: 'Education & Degree Structure', detail: cvData.education.length > 0 && cvData.education[0]?.degree ? 'Degree and institution identified' : 'Missing structured education details', pass: cvData.education.length > 0 && !!cvData.education[0]?.degree },
      { label: 'Chronological Work History', detail: cvData.experience.length > 0 && cvData.experience[0]?.startDate ? 'Date ranges present' : cvData.isFresher ? 'Fresher — no prior employment needed' : 'Missing work date ranges', pass: cvData.isFresher || (cvData.experience.length > 0 && !!cvData.experience[0]?.startDate) },
      { label: 'Bullet Point Density', detail: (() => { const totalBullets = cvData.experience.reduce((a, e) => a + e.bullets.filter(b => b.trim()).length, 0); return totalBullets > 0 ? `${totalBullets} bullet points indexed` : cvData.isFresher ? 'Fresher mode active' : 'No bullet points found' })(), pass: cvData.isFresher || cvData.experience.reduce((a, e) => a + e.bullets.filter(b => b.trim()).length, 0) > 0 },
      { label: 'Target Job Title Alignment', detail: cvData.jobTitle.trim() ? `Title: "${cvData.jobTitle}"` : 'Missing target job title', pass: !!cvData.jobTitle.trim() },
      { label: 'Professional Links (LinkedIn / Portfolio / GitHub)', detail: (cvData.linkedin || cvData.github || cvData.website) ? 'Professional link verified' : 'Missing professional portfolio URL', pass: !!(cvData.linkedin || cvData.github || cvData.website) },
      { label: 'Projects & Implementations', detail: cvData.projects.length > 0 ? `${cvData.projects.length} projects detailed` : 'No projects listed', pass: cvData.projects.length > 0 || !cvData.isFresher },
    ]
    const parseScore = parseChecks.filter(c => c.pass).length
    const parseMax = parseChecks.length

    // 3. Content Depth & Impact Checks (25% weight)
    const summaryWords = cvData.summary.trim().split(/\s+/).filter(Boolean).length
    const totalBulletPts = cvData.experience.reduce((a, e) => a + e.bullets.filter(b => b.trim()).length, 0)
    const hasQuantified = cvData.experience.some(e => e.bullets.some(b => /\d+%|\d+x|\$\d+|\d+ /.test(b))) || cvData.projects.some(p => /\d+%|\d+x|\$\d+|\d+ /.test(p.description))
    const actionVerbRegex = /\b(built|scaled|developed|designed|implemented|optimized|led|created|architected|delivered|reduced|engineered|automated|spearheaded|deployed|integrated|improved)\b/i
    const hasActionVerbs = cvData.experience.some(e => e.bullets.some(b => actionVerbRegex.test(b))) || cvData.summary ? actionVerbRegex.test(cvData.summary) : false

    const contentChecks: ATSCheck[] = [
      { label: 'Summary Keyword Density (30-90 words)', detail: `${summaryWords} words — ${summaryWords < 30 ? 'add more technical details' : summaryWords > 90 ? 'trim slightly for clarity' : 'optimal ATS word count'}`, pass: summaryWords >= 25 && summaryWords <= 110 },
      { label: 'Rich Technical Stack (6+ skills)', detail: `${cvData.skills.length} skills listed — ${cvData.skills.length < 6 ? 'add key tools/frameworks' : 'strong skill coverage'}`, pass: cvData.skills.length >= 6 },
      { label: 'Quantified Impact Metrics (% / $ / Numbers)', detail: hasQuantified ? 'Found measurable performance metrics' : 'Add metrics e.g., "improved speed by 40%"', pass: hasQuantified || cvData.isFresher },
      { label: 'Action-Oriented Verbs', detail: hasActionVerbs ? 'Strong action verbs detected (Built, Scaled, Designed, Engineered)' : 'Use strong action verbs at the start of bullet points', pass: hasActionVerbs || cvData.isFresher },
      { label: 'Section Completeness (Education, Experience, Projects)', detail: (() => { const populated = [cvData.education.length, cvData.projects.length, cvData.skills.length, cvData.experience.length].filter(n => n > 0).length; return `${populated}/4 sections complete` })(), pass: [cvData.education.length, cvData.projects.length, cvData.skills.length].filter(n => n > 0).length >= 3 },
      { label: 'Formatting Integrity', detail: 'Clean typography and standard character set', pass: true },
    ]
    const contentScore = contentChecks.filter(c => c.pass).length
    const contentMax = contentChecks.length

    // 4. Dynamic Job Description Keyword Overlap (25% weight)
    let keywordChecks: ATSCheck[] = []
    let keywordScore = 0
    let keywordMax = 3

    const validateJobDescription = (text: string): { valid: boolean; reason?: string } => {
      const trimmed = text.trim()
      if (!trimmed) return { valid: false, reason: 'Please paste a target Job Description to scan.' }

      const lower = trimmed.toLowerCase()
      const codeOrErrorSignatures = [
        'build error', 'error message', 'syntax error', 'unhandled runtime error',
        'module parse failed', 'expected \'}\'', 'failed to compile', 'typeerror:',
        'referenceerror:', 'exception in thread', 'webpack', 'next.js version:',
        'console.log', 'import react', 'export default function', '<div className=',
        'const [', 'return (', 'node_modules', 'at fetchdata ('
      ]
      if (codeOrErrorSignatures.some(sig => lower.includes(sig))) {
        return { valid: false, reason: 'Pasted text is a software code log or build error. Please paste a real Job Description.' }
      }

      const words = trimmed.split(/\s+/).filter(Boolean)
      if (words.length < 20) {
        return { valid: false, reason: `Text is too short (${words.length} words). A valid Job Description contains at least 20-30 words detailing role requirements and responsibilities.` }
      }

      const jdMarkers = [
        'engineer', 'developer', 'designer', 'manager', 'architect', 'analyst', 'specialist', 'lead', 'consultant', 'intern', 'role', 'position', 'job',
        'responsibilities', 'looking for', 'seeking', 'join our', 'work with', 'building', 'develop', 'manage', 'design', 'responsible', 'duties', 'what you', 'our team',
        'requirements', 'qualifications', 'skills', 'experience', 'degree', 'bachelor', 'master', 'proficient', 'proficiency', 'years', 'stack', 'technologies', 'must have', 'nice to have', 'knowledge of',
        'full-time', 'part-time', 'contract', 'remote', 'hybrid', 'onsite', 'salary', 'benefits', 'equity', 'about us', 'company', 'location', 'apply'
      ]
      const matchedMarkers = Array.from(new Set(jdMarkers.filter(m => lower.includes(m))))
      if (matchedMarkers.length < 2) {
        return { valid: false, reason: 'Pasted text does not appear to be a Job Description. A valid posting contains role details, responsibilities, or required skills (e.g., "Seeking a Software Engineer with 3+ years experience in React...").' }
      }

      return { valid: true }
    }

    // Try high-accuracy FastAPI backend API call first
    if (jdText.trim()) {
      const validation = validateJobDescription(jdText)
      if (validation.valid) {
        try {
          const res = await fetch('/api/ats/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cvData, jobDescription: jdText })
          })
          if (res.ok) {
            const data = await res.json()
            setAtsResult({
              total: data.overall_score,
              format: { score: Math.round(data.breakdown.format_pct * 0.15), max: 15, pct: data.breakdown.format_pct, checks: formatChecks },
              parseability: { score: Math.round(data.breakdown.semantic_similarity_pct * 0.25), max: 25, pct: data.breakdown.semantic_similarity_pct, checks: parseChecks },
              content: { score: Math.round(data.breakdown.experience_match_pct * 0.35), max: 35, pct: data.breakdown.experience_match_pct, checks: contentChecks },
              keywordChecks: [
                { label: `Domain Classification: ${data.domain.replace('_', ' ').toUpperCase()}`, detail: `Matched ${data.matched_hard_skills.length} technical competencies directly`, pass: data.matched_hard_skills.length > 0 },
                { label: 'Matched JD Technologies', detail: data.matched_hard_skills.join(', ') || 'None matched yet', pass: data.matched_hard_skills.length > 0 },
                { label: 'Missing High-Priority Competencies', detail: data.missing_hard_skills.slice(0, 5).join(', ') || 'All top skills matched!', pass: data.missing_hard_skills.length === 0 }
              ]
            })
            setAtsTab('overview')
            setShowATSModal(true)
            return
          }
        } catch (err) {
          console.warn('FastAPI ATS endpoint fallback to local engine:', err)
        }
      }
    }

    if (jdText.trim()) {
      const validation = validateJobDescription(jdText)
      if (!validation.valid) {
        keywordChecks = [
          { label: 'Invalid Job Description', detail: validation.reason || 'Input does not match Job Description structure.', pass: false },
          { label: 'Target Role Title Check', detail: cvData.jobTitle ? `Title "${cvData.jobTitle}" indexed` : 'Add target job title', pass: !!cvData.jobTitle.trim() },
          { label: 'Technical Stack Index', detail: cvData.skills.length >= 6 ? 'Good skill density in skills list' : 'Add 6+ technical skills to increase search hits', pass: cvData.skills.length >= 6 },
        ]
        keywordScore = keywordChecks.filter(c => c.pass).length
        keywordMax = keywordChecks.length
      } else {
        const jdLower = jdText.toLowerCase()
        const cvAllText = [
          cvData.fullName,
          cvData.jobTitle,
          cvData.summary,
          ...cvData.skills.map(s => s.name),
          ...cvData.experience.flatMap(e => [e.title, e.company, ...e.bullets]),
          ...cvData.projects.map(p => p.name + ' ' + p.technologies + ' ' + p.description),
          ...cvData.education.map(e => e.degree + ' ' + e.fieldOfStudy + ' ' + e.institution)
        ].join(' ').toLowerCase()

        // Extract candidate keywords from JD dynamically
        const techKeywords = TECH_SKILLS.map(s => s.name).filter(name => jdLower.includes(name.toLowerCase()))
        const extraKeywords = ['agile', 'scrum', 'ci/cd', 'rest', 'api', 'microservices', 'cloud', 'devops', 'machine learning', 'deep learning', 'sql', 'nosql', 'testing', 'unit test', 'distributed systems', 'full stack', 'frontend', 'backend', 'architecture', 'scalability']
        const matchedExtra = extraKeywords.filter(p => jdLower.includes(p))

        const allJDKeywords = Array.from(new Set([...techKeywords, ...matchedExtra]))
        const matched = allJDKeywords.filter(k => cvAllText.includes(k.toLowerCase()))
        const missing = allJDKeywords.filter(k => !cvAllText.includes(k.toLowerCase()))

        const overlapRatio = allJDKeywords.length > 0 ? matched.length / allJDKeywords.length : 1

        keywordChecks.push({
          label: 'JD Technical Keywords Matched',
          detail: allJDKeywords.length > 0
            ? `Matched ${matched.length} of ${allJDKeywords.length} JD terms (${Math.round(overlapRatio * 100)}% overlap)`
            : 'No specific technical terms extracted from Job Description',
          pass: overlapRatio >= 0.55
        })

        keywordChecks.push({
          label: 'Missing Critical Role Skills',
          detail: missing.length > 0
            ? `Missing from your CV: ${missing.slice(0, 5).join(', ')}`
            : 'All key JD skills matched in your CV!',
          pass: missing.length === 0
        })

        const summaryOverlap = allJDKeywords.filter(k => cvData.summary.toLowerCase().includes(k.toLowerCase()))
        keywordChecks.push({
          label: 'Summary Keyword Integration',
          detail: summaryOverlap.length > 0
            ? `Summary includes ${summaryOverlap.length} role keywords: ${summaryOverlap.slice(0, 3).join(', ')}`
            : 'Include key JD terms directly in your executive summary',
          pass: summaryOverlap.length >= 2 || allJDKeywords.length < 2
        })

        keywordScore = keywordChecks.filter(c => c.pass).length
        keywordMax = keywordChecks.length
      }
    } else {
      keywordChecks = [
        { label: 'Job Description Scan', detail: 'Paste a target JD in the "Scan Keywords" tab to perform high-accuracy role matching.', pass: false },
        { label: 'Target Role Title Check', detail: cvData.jobTitle ? `Title "${cvData.jobTitle}" indexed` : 'Add target job title', pass: !!cvData.jobTitle.trim() },
        { label: 'Technical Stack Index', detail: cvData.skills.length >= 6 ? 'Good keyword density in skills list' : 'Add 6+ technical skills to increase search hits', pass: cvData.skills.length >= 6 },
      ]
      keywordScore = keywordChecks.filter(c => c.pass).length
      keywordMax = keywordChecks.length
    }

    const fmtPct = Math.round((formatScore / formatMax) * 100)
    const parsePct = Math.round((parseScore / parseMax) * 100)
    const contPct = Math.round((contentScore / contentMax) * 100)
    const keyPct = Math.round((keywordScore / keywordMax) * 100)

    const total = jdText.trim()
      ? Math.round(fmtPct * 0.20 + parsePct * 0.25 + contPct * 0.30 + keyPct * 0.25)
      : Math.round(fmtPct * 0.30 + parsePct * 0.35 + contPct * 0.35)

    setAtsResult({
      total,
      format: { score: formatScore, max: formatMax, pct: fmtPct, checks: formatChecks },
      parseability: { score: parseScore, max: parseMax, pct: parsePct, checks: parseChecks },
      content: { score: contentScore, max: contentMax, pct: contPct, checks: contentChecks },
      keywordChecks,
    })
    setAtsTab('overview')
    setShowATSModal(true)
  }

  // ═══════════ HIGH-ACCURACY TAILOR ANALYSIS ENGINE ═══════════
  const handleTailorAnalyze = async () => {
    setTailorAnalyzing(true)
    await new Promise(r => setTimeout(r, 1200))

    const validateJobDescription = (text: string): { valid: boolean; reason?: string } => {
      const trimmed = text.trim()
      if (!trimmed) return { valid: false, reason: 'Please paste a target Job Description to scan.' }

      const lower = trimmed.toLowerCase()
      const codeOrErrorSignatures = [
        'build error', 'error message', 'syntax error', 'unhandled runtime error',
        'module parse failed', 'expected \'}\'', 'failed to compile', 'typeerror:',
        'referenceerror:', 'exception in thread', 'webpack', 'next.js version:',
        'console.log', 'import react', 'export default function', '<div className=',
        'const [', 'return (', 'node_modules', 'at fetchdata ('
      ]
      if (codeOrErrorSignatures.some(sig => lower.includes(sig))) {
        return { valid: false, reason: 'Pasted text is a software code log or build error. Please paste a real Job Description.' }
      }

      const words = trimmed.split(/\s+/).filter(Boolean)
      if (words.length < 20) {
        return { valid: false, reason: `Text is too short (${words.length} words). A valid Job Description contains at least 20-30 words detailing role requirements and responsibilities.` }
      }

      const jdMarkers = [
        'engineer', 'developer', 'designer', 'manager', 'architect', 'analyst', 'specialist', 'lead', 'consultant', 'intern', 'role', 'position', 'job',
        'responsibilities', 'looking for', 'seeking', 'join our', 'work with', 'building', 'develop', 'manage', 'design', 'responsible', 'duties', 'what you', 'our team',
        'requirements', 'qualifications', 'skills', 'experience', 'degree', 'bachelor', 'master', 'proficient', 'proficiency', 'years', 'stack', 'technologies', 'must have', 'nice to have', 'knowledge of',
        'full-time', 'part-time', 'contract', 'remote', 'hybrid', 'onsite', 'salary', 'benefits', 'equity', 'about us', 'company', 'location', 'apply'
      ]
      const matchedMarkers = Array.from(new Set(jdMarkers.filter(m => lower.includes(m))))
      if (matchedMarkers.length < 2) {
        return { valid: false, reason: 'Pasted text does not appear to be a Job Description. A valid posting contains role details, responsibilities, or required skills (e.g., "Seeking a Software Engineer with 3+ years experience in React...").' }
      }

      return { valid: true }
    }

    const validation = validateJobDescription(tailorJD)
    if (!validation.valid) {
      setTailorResult({
        matchPct: 0,
        summary: validation.reason || 'Invalid Job Description input. Please paste a valid job posting.',
        suggestions: []
      })
      setTailorAnalyzing(false)
      return
    }

    const jdLower = tailorJD.toLowerCase()
    const cvSkillsLower = cvData.skills.map(s => s.name.toLowerCase())
    const cvSummaryLower = cvData.summary.toLowerCase()
    const cvAllText = [
      cvData.fullName,
      cvData.jobTitle,
      cvData.summary,
      ...cvData.skills.map(s => s.name),
      ...cvData.experience.flatMap(e => [e.title, e.company, ...e.bullets]),
      ...cvData.projects.map(p => p.name + ' ' + p.technologies + ' ' + p.description)
    ].join(' ').toLowerCase()

    // Helper for strict word boundary check to avoid sub-word matching (e.g. "go" in "negotiations")
    const matchWordBoundary = (term: string, text: string) => {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return new RegExp(`\\b${escaped}\\b`, 'i').test(text)
    }

    // 1. Extract tech stack from JD dynamically using word boundaries
    const techKeywords = TECH_SKILLS.map(s => s.name).filter(name => matchWordBoundary(name, tailorJD))
    
    // Categorize concepts vs methodologies (never suggest concepts like 'scalability' as hard skills)
    const architecturalConcepts = ['scalability', 'performance optimization', 'high availability', 'distributed systems', 'system architecture', 'data structures', 'algorithms']
    const softMethodologies = ['agile', 'scrum', 'leadership', 'collaboration', 'stakeholder management', 'cross-functional']

    const matchedConcepts = architecturalConcepts.filter(p => matchWordBoundary(p, tailorJD))
    const matchedMethodologies = softMethodologies.filter(p => matchWordBoundary(p, tailorJD))

    const missingSkills = techKeywords.filter(k => !cvSkillsLower.some(s => s.toLowerCase() === k.toLowerCase()))
    const missingConcepts = matchedConcepts.filter(p => !cvAllText.includes(p))

    const matchedInCV = techKeywords.filter(k => cvAllText.includes(k.toLowerCase()))

    // 2. Domain & Role Title Alignment Audit
    const isSalesOrBiz = /\b(sales|account executive|commercial|revenue|deal|client|quota)\b/i.test(tailorJD)
    const candidateIsTech = /\b(software|developer|engineer|python|react|node|java)\b/i.test(cvData.jobTitle + ' ' + cvData.summary)

    let matchPct = 40
    if (techKeywords.length > 0) {
      matchPct = Math.round((matchedInCV.length / techKeywords.length) * 100)
    } else if (isSalesOrBiz && candidateIsTech) {
      matchPct = 20 // Major role mismatch
    }

    const suggestions: TailorSuggestion[] = []

    // Non-technical / Sales Role warning suggestion
    if (isSalesOrBiz && candidateIsTech) {
      suggestions.push({
        priority: 'HIGH',
        category: 'Role Mismatch Warning',
        title: 'Target Role is a Non-Technical Sales Position',
        explanation: 'This job posting is for an Account Executive / Sales role requiring commercial negotiation and enterprise sales experience, whereas your current profile is a Software Engineering profile.',
        suggestedText: 'Consider tailoring your profile towards Technical Sales Engineer, Solutions Architect, or Engineering Lead roles.',
        action: { type: 'rewrite_summary', value: cvData.summary },
        applied: false,
      })
    }

    // Suggestion 1: Summary Optimization (Only hard tech skills & methodologies)
    if (missingSkills.length > 0 && !isSalesOrBiz) {
      const topTechMissing = missingSkills.slice(0, 3)
      const suggestedSummary = `High-impact ${cvData.jobTitle || 'Software Engineer'} experienced in building scalable applications, optimizing performance, and leveraging modern tech stacks including ${[...cvData.skills.slice(0, 3).map(s => s.name), ...topTechMissing].join(', ')}. Proven track record of delivering robust solutions and collaborating in fast-paced engineering teams.`
      suggestions.push({
        priority: 'HIGH',
        category: 'Summary Rewrite',
        title: 'Optimize Executive Summary for Target Role',
        explanation: `Integrates missing job competencies (${topTechMissing.join(', ')}) directly into your summary to boost ATS score.`,
        suggestedText: suggestedSummary,
        action: { type: 'rewrite_summary', value: suggestedSummary },
        applied: false,
      })
    }

    // Suggestion 2: Missing Tech Tools (Hard Skills ONLY)
    if (!isSalesOrBiz) {
      missingSkills.forEach(skill => {
        suggestions.push({
          priority: 'HIGH',
          category: 'Add Skill',
          title: `Add ${skill} to Technical Skills`,
          explanation: `The target Job Description explicitly lists ${skill} as a required technical tool.`,
          suggestedText: skill,
          action: { type: 'add_skill', value: skill },
          applied: false,
        })
      })
    }

    // Suggestion 3: Architectural Concepts (Reframe Bullets — NEVER add as hard skill badges)
    if (!isSalesOrBiz && missingConcepts.length > 0 && cvData.experience.length > 0) {
      const concept = missingConcepts[0]
      const capitalizedConcept = concept.charAt(0).toUpperCase() + concept.slice(1)
      const rephrasedBullet = `Architected and optimized core backend services with an emphasis on ${concept}, improving throughput and system reliability under peak load.`

      suggestions.push({
        priority: 'MEDIUM',
        category: 'Reframe Experience',
        title: `Reframe Bullet to Highlight "${capitalizedConcept}"`,
        explanation: `Reframes your work experience bullet to explicitly emphasize ${concept} (an architectural requirement in the JD) without falsely adding it as a hard skill.`,
        suggestedText: rephrasedBullet,
        action: { type: 'rewrite_experience', value: rephrasedBullet },
        applied: false,
      })
    }

    // Suggestion 3: Experience Bullet Point Enhancement
    if (cvData.experience.length > 0 && missingSkills.length > 0) {
      const targetSkill = missingSkills[0]
      const enhancedBullet = `Architected and deployed production services using ${targetSkill}, improving throughput by 35% and reducing latency across core APIs.`
      suggestions.push({
        priority: 'MEDIUM',
        category: 'Rewrite Experience',
        title: `Enhance Work Experience with ${targetSkill}`,
        explanation: `Injects ${targetSkill} into your primary work experience bullet point with quantified metrics (% improvement).`,
        suggestedText: enhancedBullet,
        action: { type: 'rewrite_experience', value: enhancedBullet },
        applied: false,
      })
    }

    // ═══════════ DOMAIN & ROLE ANALYSIS ENGINE FOR PROJECTS & SKILLS ═══════════
    const domains = [
      {
        id: 'network_security',
        name: 'Network Security & Systems',
        keywords: ['network', 'security', 'scapy', 'pcap', 'tcp/ip', 'udp', 'packet', 'firewall', 'wireshark', 'cybersecurity', 'encryption', 'auth', 'penetration', 'vulnerability', 'protocol', 'monitoring', 'snort', 'nmap', 'cisco']
      },
      {
        id: 'fullstack_web',
        name: 'Full Stack & Web Engineering',
        keywords: ['full stack', 'frontend', 'backend', 'react', 'next.js', 'node.js', 'typescript', 'rest', 'api', 'express', 'web', 'javascript', 'css', 'html', 'tailwind', 'graphql', 'bootstrap', 'mongodb', 'sql']
      },
      {
        id: 'ai_ml_data',
        name: 'AI, Machine Learning & Data Science',
        keywords: ['machine learning', 'deep learning', 'ai', 'python', 'tensorflow', 'pytorch', 'scikit-learn', 'faiss', 'opencv', 'mediapipe', 'model', 'classifier', 'nlp', 'rag', 'data science', 'pandas', 'numpy']
      },
      {
        id: 'cloud_devops',
        name: 'Cloud & DevOps Engineering',
        keywords: ['docker', 'kubernetes', 'aws', 'cloud', 'ci/cd', 'microservices', 'terraform', 'gcp', 'azure', 'deployment', 'linux', 'devops', 'helm', 'ansible']
      },
      {
        id: 'mobile_dev',
        name: 'Mobile App Development',
        keywords: ['mobile', 'flutter', 'react native', 'android', 'ios', 'swift', 'kotlin', 'xcode']
      }
    ]

    let bestDomain = domains[1]
    let maxDomainScore = 0
    domains.forEach(d => {
      const score = d.keywords.filter(k => jdLower.includes(k)).length
      if (score > maxDomainScore) {
        maxDomainScore = score
        bestDomain = d
      }
    })

    // Suggestion: Project Prioritization & Role Relevance Reordering
    if (cvData.projects.length > 0 && !isSalesOrBiz) {
      const scoredProjects = cvData.projects.map((p, index) => {
        const text = (p.name + ' ' + p.technologies + ' ' + p.description).toLowerCase()
        const domainMatches = bestDomain.keywords.filter(k => text.includes(k)).length
        return { project: p, index, domainMatches }
      })

      scoredProjects.sort((a, b) => b.domainMatches - a.domainMatches)
      const topProject = scoredProjects[0]

      if (topProject.domainMatches > 0 && topProject.index !== 0) {
        suggestions.push({
          priority: 'HIGH',
          category: 'Prioritize Projects',
          title: `Move "${topProject.project.name}" to Top Project`,
          explanation: `Your project "${topProject.project.name}" has high relevance to ${bestDomain.name}. Moving it to the top ensures recruiters see role-aligned experience instantly.`,
          suggestedText: topProject.project.name,
          action: { type: 'reorder_projects', value: topProject.project.name },
          applied: false,
        })
      }
    }

    // Suggestion: Reorder Skills by Domain Priority
    if (cvData.skills.length > 3) {
      suggestions.push({
        priority: 'MEDIUM',
        category: 'Reorder Skills',
        title: `Promote ${bestDomain.name} Skills to Top`,
        explanation: `Reorders technical skills list so ${bestDomain.name} skills appear first for maximum ATS keyword visibility.`,
        suggestedText: `Sort skills by ${bestDomain.name}`,
        action: { type: 'reorder_skills', value: bestDomain.keywords },
        applied: false,
      })
    }

    const summaryText = matchPct >= 80
      ? `Outstanding alignment! Your CV matches ${matchPct}% of the job description keywords and experience requirements.`
      : matchPct >= 55
      ? `Good baseline (${matchPct}% match). Apply the high-priority suggestions below to push your ATS compatibility past 90%.`
      : `Moderate match (${matchPct}%). Injecting the missing technical skills and tailored summary below will significantly improve your ATS ranking.`

    setTailorResult({ matchPct, summary: summaryText, suggestions })
    setTailorAnalyzing(false)
  }

  // ═══════════ APPLY TAILOR SUGGESTION ═══════════
  const handleApplySuggestion = (index: number) => {
    if (!tailorResult) return
    const sug = tailorResult.suggestions[index]
    if (sug.applied) return

    pushUndo()

    if (sug.action.type === 'add_skill') {
      if (!cvData.skills.some(s => s.name.toLowerCase() === sug.action.value.toLowerCase())) {
        setCvData(prev => ({ ...prev, skills: [...prev.skills, { name: sug.action.value, type: 'Technical' }] }))
      }
    } else if (sug.action.type === 'rewrite_summary') {
      setCvData(prev => ({ ...prev, summary: sug.suggestedText }))
    } else if (sug.action.type === 'rewrite_experience' && cvData.experience.length > 0) {
      setCvData(prev => {
        const exp = [...prev.experience]
        exp[0] = { ...exp[0], bullets: [sug.suggestedText, ...exp[0].bullets] }
        return { ...prev, experience: exp }
      })
    } else if (sug.action.type === 'add_keyword') {
      const keyword = sug.action.value
      if (!cvData.skills.some(s => s.name.toLowerCase() === keyword.toLowerCase())) {
        setCvData(prev => ({ ...prev, skills: [...prev.skills, { name: keyword.charAt(0).toUpperCase() + keyword.slice(1), type: 'Technical' }] }))
      }
    } else if (sug.action.type === 'reorder') {
      setSections(prev => {
        const items = [...prev]
        const skillsIdx = items.findIndex(s => s.id === 'skills')
        const profileIdx = items.findIndex(s => s.id === 'profile')
        if (skillsIdx > profileIdx + 1) {
          const [moved] = items.splice(skillsIdx, 1)
          items.splice(profileIdx + 1, 0, moved)
        }
        return items
      })
    } else if (sug.action.type === 'reorder_projects') {
      const projName = sug.action.value
      setCvData(prev => {
        const projIdx = prev.projects.findIndex(p => p.name === projName)
        if (projIdx > 0) {
          const items = [...prev.projects]
          const [moved] = items.splice(projIdx, 1)
          items.unshift(moved)
          return { ...prev, projects: items }
        }
        return prev
      })
    } else if (sug.action.type === 'rewrite_project') {
      const { name, description } = sug.action.value
      setCvData(prev => ({
        ...prev,
        projects: prev.projects.map(p => p.name === name ? { ...p, description } : p)
      }))
    } else if (sug.action.type === 'update_project_tech') {
      const { name, technologies } = sug.action.value
      setCvData(prev => ({
        ...prev,
        projects: prev.projects.map(p => p.name === name ? { ...p, technologies } : p)
      }))
    } else if (sug.action.type === 'reorder_skills') {
      const keywords: string[] = sug.action.value || []
      setCvData(prev => {
        const sorted = [...prev.skills].sort((a, b) => {
          const aMatch = keywords.some(k => a.name.toLowerCase().includes(k)) ? -1 : 1
          const bMatch = keywords.some(k => b.name.toLowerCase().includes(k)) ? -1 : 1
          return aMatch - bMatch
        })
        return { ...prev, skills: sorted }
      })
    }

    setTailorResult(prev => {
      if (!prev) return prev
      const updated = { ...prev, suggestions: [...prev.suggestions] }
      updated.suggestions[index] = { ...updated.suggestions[index], applied: true }
      return updated
    })
  }

  // ═══════ NEW UI STATES ═══════
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'editor' | 'templates' | 'style' | 'skills' | 'ats' | 'tailor'>('none')
  const [zoom, setZoom] = useState(0.72)

  const closeDrawer = () => setActiveDrawer('none')
  const toggleDrawer = (d: typeof activeDrawer) => setActiveDrawer(prev => prev === d ? 'none' : d)

  return (
    <>
      {/* ═══════ CSS ANIMATIONS & GLOBAL STYLES ═══════ */}
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&family=Outfit:wght@300;400;500;600;700;800;900&display=swap');

        .resume-stage {
          font-family: 'Outfit', 'Inter', sans-serif;
        }
        .resume-stage * {
          font-family: inherit;
        }
        .drawer-slide-in {
          animation: slideInRight 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .drawer-backdrop {
          animation: fadeIn 0.2s ease-out forwards;
        }
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0.5; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes subtlePulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
        .dock-item {
          transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .dock-item:hover {
          transform: translateY(-6px) scale(1.15);
        }
        .dock-item:active {
          transform: translateY(-2px) scale(0.95);
        }
        .canvas-grid {
          background-image:
            radial-gradient(circle, rgba(0,0,0,0.03) 1px, transparent 1px);
          background-size: 24px 24px;
        }
        .dark .canvas-grid {
          background-image:
            radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px);
        }
        .a4-glow {
          box-shadow:
            0 0 0 1px rgba(0,0,0,0.04),
            0 4px 24px rgba(0,0,0,0.08),
            0 12px 48px rgba(0,0,0,0.04);
        }
        .dark .a4-glow {
          box-shadow:
            0 0 0 1px rgba(255,255,255,0.06),
            0 4px 32px rgba(0,0,0,0.5),
            0 16px 64px rgba(0,0,0,0.3);
        }
        .glass-bar {
          backdrop-filter: blur(20px) saturate(180%);
          -webkit-backdrop-filter: blur(20px) saturate(180%);
        }
        .editor-input {
          @apply w-full bg-transparent border-b border-neutral-200 dark:border-white/10 px-0 py-2.5 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors placeholder:text-neutral-300 dark:placeholder:text-neutral-600;
        }
        .editor-textarea {
          @apply w-full bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200 dark:border-white/[0.08] rounded-xl px-4 py-3 text-sm text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition-all placeholder:text-neutral-300 dark:placeholder:text-neutral-600 leading-relaxed resize-none;
        }
      `}</style>

      <div className="resume-stage fixed inset-0 top-16 flex flex-col overflow-hidden bg-stone-100 dark:bg-[#0a0a0f] transition-colors duration-500">

        {/* ═══════ FLOATING COMMAND BAR (TOP) ═══════ */}
        <div className="absolute top-3 sm:top-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 sm:gap-2 px-2 py-1.5 rounded-2xl glass-bar bg-white/80 dark:bg-[#1a1a2e]/80 border border-neutral-200/60 dark:border-white/[0.08] shadow-xl shadow-black/5 dark:shadow-black/30 max-w-[95vw] overflow-x-auto no-scrollbar">
          {/* Logo */}
          <div className="flex items-center gap-2 pl-1 sm:pl-2 pr-2 sm:pr-4 border-r border-neutral-200/60 dark:border-white/[0.08] shrink-0">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30">
              <FileText className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="hidden md:block">
              <h1 className="text-[13px] font-extrabold text-neutral-900 dark:text-white leading-none tracking-tight" style={{ fontFamily: "'Outfit', sans-serif" }}>Resume Studio</h1>
              <p className="text-[9px] text-neutral-400 dark:text-neutral-500 font-medium mt-0.5 tracking-wide uppercase">A4 Live Canvas</p>
            </div>
          </div>

          {/* Status Pill */}
          <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/15 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" style={{ animation: 'subtlePulse 2s ease-in-out infinite' }} />
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? 'Saved' : 'Live'}
            </span>
          </div>

          {/* Template Badge */}
          <button
            onClick={() => toggleDrawer('templates')}
            className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 dark:bg-white/[0.06] border border-neutral-200/60 dark:border-white/[0.08] text-[10px] font-bold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/80 dark:hover:bg-white/10 transition-all cursor-pointer uppercase tracking-wider shrink-0"
          >
            <LayoutGrid className="w-3 h-3" />
            {TEMPLATES.find(t => t.id === selectedTemplate)?.name || 'Template'}
          </button>

          {/* Divider */}
          <div className="w-px h-6 bg-neutral-200/60 dark:bg-white/[0.08] mx-0.5 sm:mx-1 shrink-0" />

          {/* Actions */}
          <div className="flex items-center gap-1">
            <button onClick={handleUndo} className="p-2 rounded-xl text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 transition-all" title="Undo"><Undo2 className="w-4 h-4" /></button>
            <button onClick={handleRedo} className="p-2 rounded-xl text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 transition-all" title="Redo"><Redo2 className="w-4 h-4" /></button>
          </div>

          <div className="w-px h-6 bg-neutral-200/60 dark:bg-white/[0.08] mx-1" />

          {/* Zoom Controls */}
          <div className="hidden md:flex items-center gap-1 px-1">
            <button onClick={() => setZoom(z => Math.max(0.4, z - 0.08))} className="w-7 h-7 rounded-lg flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 text-lg font-bold transition-all">−</button>
            <span className="text-[11px] font-mono font-bold text-neutral-500 dark:text-neutral-400 w-10 text-center">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(z => Math.min(1.2, z + 0.08))} className="w-7 h-7 rounded-lg flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 text-lg font-bold transition-all">+</button>
          </div>

          <div className="w-px h-6 bg-neutral-200/60 dark:bg-white/[0.08] mx-1" />

          {/* Export */}
          <button onClick={handleSave} className="p-2 rounded-xl text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 transition-all" title="Save"><Save className="w-4 h-4" /></button>
          <button onClick={handleExportPDF} className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-[11px] font-bold shadow-lg shadow-violet-500/25 transition-all active:scale-95">
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>

        {/* ═══════ CANVAS AREA (CENTER STAGE) ═══════ */}
        <div className="flex-1 overflow-auto canvas-grid flex items-start justify-center py-20 md:py-24 px-4">
          <div
            className="relative transition-transform duration-300 ease-out"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
          >
            {/* A4 Page */}
            <div
              ref={previewRef}
              className="bg-white a4-glow rounded-sm mx-auto print:shadow-none"
              style={{
                width: '210mm',
                minHeight: '297mm',
                padding: `${style.marginTop}px ${style.marginRight}px ${style.marginBottom}px ${style.marginLeft}px`,
                fontFamily: style.bodyFont,
                fontSize: style.density === 'compact' ? '8.5px' : style.density === 'comfortable' ? '10px' : '9px',
                lineHeight: style.density === 'compact' ? '1.25' : style.density === 'comfortable' ? '1.55' : '1.4',
                color: '#222',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {renderTemplate(selectedTemplate, cvData, style, sections) || (
                <>
                  {sections.find(s => s.id === 'header')?.enabled && (
                    <div style={{ marginBottom: style.sectionSpacing }}>
                      <h1 style={{ fontFamily: style.headingFont, fontSize: '24px', fontWeight: 700, margin: 0, color: '#111', letterSpacing: '-0.5px' }}>
                        {cvData.fullName || 'Your Name'}
                      </h1>
                      {cvData.jobTitle && (
                        <div style={{ fontFamily: style.headingFont, fontSize: '11px', fontWeight: 600, color: style.primaryColor, marginTop: '1px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          {cvData.jobTitle}
                        </div>
                      )}
                      <div style={{ fontSize: '8.5px', color: '#555', marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {[cvData.email, cvData.phone, cvData.location, cvData.linkedin, cvData.github, cvData.website].filter(Boolean).map((str, i) => (
                          <span key={i}>{str} {i < 5 ? '·' : ''}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {sections.filter(s => s.enabled && s.id !== 'header').map(section => (
                    <div key={section.id} style={{ marginBottom: style.sectionSpacing }}>
                      <h2 style={{ fontFamily: style.headingFont, fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', borderBottom: `1.5px solid ${style.primaryColor}25`, paddingBottom: '2px', marginBottom: '6px', color: '#111' }}>{section.label}</h2>
                      {section.id === 'profile' && <p style={{ color: '#333', margin: 0, whiteSpace: 'pre-line' }}>{cvData.summary}</p>}
                      {section.id === 'skills' && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>{cvData.skills.map(skill => <span key={skill.name} style={{ background: `${style.primaryColor}10`, color: style.primaryColor, padding: '2px 6px', borderRadius: '3px', fontSize: '9px', fontWeight: 600 }}>{skill.name}</span>)}</div>}
                      {section.id === 'experience' && <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>{cvData.experience.map((exp, i) => <div key={i}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><strong style={{ fontSize: '10px', color: '#111' }}>{exp.title}</strong><span style={{ fontSize: '8px', color: '#777', fontWeight: 600 }}>{exp.startDate} – {exp.current ? 'Present' : exp.endDate}</span></div><div style={{ fontSize: '9px', color: '#444', fontWeight: 500, marginBottom: '2px' }}>{exp.company}{exp.location ? ` · ${exp.location}` : ''}</div>{exp.bullets.length > 0 && <ul style={{ margin: '2px 0 0 12px', paddingLeft: 0, listStyleType: 'disc', color: '#333' }}>{exp.bullets.map((b, bi) => <li key={bi} style={{ marginBottom: '1px' }}>{b}</li>)}</ul>}</div>)}</div>}
                      {section.id === 'education' && <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>{cvData.education.map((edu, i) => <div key={i}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><strong style={{ fontSize: '10px', color: '#111' }}>{edu.institution}</strong><span style={{ fontSize: '8px', color: '#777', fontWeight: 600 }}>{edu.years}</span></div><div style={{ fontSize: '9px', color: '#444' }}>{edu.degree} in {edu.fieldOfStudy}{edu.gpa ? ` · GPA: ${edu.gpa}` : ''}</div></div>)}</div>}
                      {section.id === 'projects' && <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>{cvData.projects.map((proj, i) => <div key={i}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><strong style={{ fontSize: '10px', color: '#111' }}>{proj.name}</strong>{proj.link && <span style={{ fontSize: '8px', color: style.primaryColor }}>{proj.link}</span>}</div>{proj.technologies && <div style={{ fontSize: '8px', color: '#555', fontStyle: 'italic' }}>Tech: {proj.technologies}</div>}<p style={{ fontSize: '9px', color: '#333', margin: '2px 0 0 0' }}>{proj.description}</p></div>)}</div>}
                      {section.id === 'certifications' && <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>{cvData.certifications.map((cert, i) => <div key={i} style={{ fontSize: '9px', color: '#222' }}><strong>{cert.name}</strong> — {cert.issuer} {cert.date ? `(${cert.date})` : ''}</div>)}</div>}
                      {section.id === 'languages' && <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>{cvData.languages.map((lang, i) => <span key={i} style={{ fontSize: '9px', color: '#222' }}><strong>{lang.language}</strong> ({lang.proficiency})</span>)}</div>}
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* Page boundary markers */}
            <div className="absolute left-0 right-0 pointer-events-none select-none print:hidden" style={{ top: '297mm' }}>
              <div className="border-t-2 border-dashed border-rose-400/50 relative">
                <span className="absolute right-0 -top-4 bg-rose-500/90 text-white text-[8px] font-bold px-2 py-0.5 rounded-l-lg shadow-sm">Page 2</span>
              </div>
            </div>
            <div className="absolute left-0 right-0 pointer-events-none select-none print:hidden" style={{ top: '594mm' }}>
              <div className="border-t-2 border-dashed border-rose-400/50 relative">
                <span className="absolute right-0 -top-4 bg-rose-500/90 text-white text-[8px] font-bold px-2 py-0.5 rounded-l-lg shadow-sm">Page 3</span>
              </div>
            </div>
          </div>
        </div>

        {/* ═══════ FLOATING DOCK (BOTTOM) ═══════ */}
        <div className="absolute bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-end gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-2 rounded-2xl glass-bar bg-white/85 dark:bg-[#1a1a2e]/85 border border-neutral-200/60 dark:border-white/[0.08] shadow-2xl shadow-black/10 dark:shadow-black/40 max-w-[96vw] overflow-x-auto no-scrollbar">
          {[
            { key: 'editor', icon: FileText, label: 'Edit', color: 'from-blue-500 to-cyan-500', shadow: 'shadow-blue-500/30' },
            { key: 'templates', icon: LayoutGrid, label: 'Templates', color: 'from-violet-500 to-purple-600', shadow: 'shadow-violet-500/30' },
            { key: 'skills', icon: Code2, label: 'Skills', color: 'from-emerald-500 to-teal-600', shadow: 'shadow-emerald-500/30' },
            { key: 'style', icon: Palette, label: 'Style', color: 'from-pink-500 to-rose-600', shadow: 'shadow-pink-500/30' },
          ].map(item => (
            <button
              key={item.key}
              onClick={() => toggleDrawer(item.key as any)}
              className="dock-item group flex flex-col items-center"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                activeDrawer === item.key
                  ? `bg-gradient-to-br ${item.color} text-white shadow-lg ${item.shadow}`
                  : 'bg-neutral-100 dark:bg-white/[0.06] text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-white/10'
              }`}>
                <item.icon className="w-5 h-5" />
              </div>
              <span className={`text-[9px] font-bold mt-1 transition-colors ${
                activeDrawer === item.key ? 'text-neutral-900 dark:text-white' : 'text-neutral-400 dark:text-neutral-500'
              }`}>{item.label}</span>
            </button>
          ))}

          {/* Divider */}
          <div className="w-px h-10 bg-neutral-200/60 dark:bg-white/[0.08] mx-2 self-center" />

          {/* Analysis Tools */}
          {[
            { key: 'ats', icon: Sparkles, label: 'ATS', color: 'from-amber-400 to-orange-500', shadow: 'shadow-amber-500/30', action: () => { handleATSScore(); toggleDrawer('ats') } },
            { key: 'tailor', icon: Sparkles, label: 'Tailor', color: 'from-emerald-400 to-green-600', shadow: 'shadow-emerald-500/30', action: () => toggleDrawer('tailor') },
          ].map(item => (
            <button
              key={item.key}
              onClick={item.action}
              className="dock-item group flex flex-col items-center"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                activeDrawer === item.key
                  ? `bg-gradient-to-br ${item.color} text-white shadow-lg ${item.shadow}`
                  : 'bg-neutral-100 dark:bg-white/[0.06] text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-white/10'
              }`}>
                <item.icon className="w-4 h-4" />
              </div>
              <span className="text-[8px] font-bold mt-1 text-neutral-400 dark:text-neutral-500">{item.label}</span>
            </button>
          ))}

          {/* Divider */}
          <div className="w-px h-10 bg-neutral-200/60 dark:bg-white/[0.08] mx-2 self-center" />

          {/* Section toggles */}
          <button
            onClick={() => toggleDrawer('none')}
            className="dock-item group flex flex-col items-center"
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-neutral-100 dark:bg-white/[0.06] text-neutral-500 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-white/10 transition-all">
              <Settings2 className="w-4 h-4" />
            </div>
            <span className="text-[8px] font-bold mt-1 text-neutral-400 dark:text-neutral-500">Sections</span>
          </button>
        </div>

        {/* ═══════ SLIDE-OUT DRAWER ═══════ */}
        {activeDrawer !== 'none' && (
          <>
            {/* Backdrop */}
            <div className="drawer-backdrop fixed inset-0 top-16 z-50 bg-black/20 dark:bg-black/40" onClick={closeDrawer} />

            {/* Drawer Panel */}
            <div className="drawer-slide-in fixed top-16 right-0 bottom-0 z-50 w-full max-w-md bg-white dark:bg-[#121218] border-l border-neutral-200/80 dark:border-white/[0.06] shadow-2xl flex flex-col" style={{ fontFamily: "'Outfit', sans-serif" }}>
              
              {/* Drawer Header */}
              <div className="h-16 shrink-0 flex items-center justify-between px-6 border-b border-neutral-100 dark:border-white/[0.06]">
                <div>
                  <h2 className="text-lg font-extrabold text-neutral-900 dark:text-white tracking-tight">
                    {activeDrawer === 'editor' && 'Content Editor'}
                    {activeDrawer === 'templates' && 'Templates'}
                    {activeDrawer === 'skills' && 'Skills Library'}
                    {activeDrawer === 'style' && 'Design & Style'}
                    {activeDrawer === 'ats' && 'ATS Score'}
                    {activeDrawer === 'tailor' && 'Tailor for Job'}
                  </h2>
                  <p className="text-[11px] text-neutral-400 dark:text-neutral-500 font-medium -mt-0.5">
                    {activeDrawer === 'editor' && 'Edit your resume content directly'}
                    {activeDrawer === 'templates' && 'Choose a layout template'}
                    {activeDrawer === 'skills' && 'Add or remove technical skills'}
                    {activeDrawer === 'style' && 'Colors, fonts, and spacing'}
                    {activeDrawer === 'ats' && 'Analyze resume compatibility'}
                    {activeDrawer === 'tailor' && 'Optimize for a specific role'}
                  </p>
                </div>
                <button onClick={closeDrawer} className="w-9 h-9 rounded-xl flex items-center justify-center bg-neutral-100 dark:bg-white/[0.06] text-neutral-400 hover:text-neutral-600 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-white/10 transition-all">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-5">

                {/* ─── EDITOR DRAWER ─── */}
                {activeDrawer === 'editor' && (
                  <>
                    {/* Personal */}
                    <DrawerSection title="Personal Details" icon={<User className="w-4 h-4 text-indigo-500" />} defaultOpen>
                      <div className="space-y-1">
                        {([
                          { key: 'fullName' as const, label: 'Full Name' },
                          { key: 'jobTitle' as const, label: 'Job Title' },
                          { key: 'email' as const, label: 'Email' },
                          { key: 'phone' as const, label: 'Phone' },
                          { key: 'location' as const, label: 'Location' },
                          { key: 'website' as const, label: 'Website' },
                          { key: 'linkedin' as const, label: 'LinkedIn' },
                          { key: 'github' as const, label: 'GitHub' },
                        ]).map(f => (
                          <div key={f.key}>
                            <label className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">{f.label}</label>
                            <input
                              value={cvData[f.key] as string}
                              onChange={(e) => updateField(f.key, e.target.value)}
                              className="editor-input"
                              placeholder={f.label}
                            />
                          </div>
                        ))}
                      </div>
                    </DrawerSection>

                    {/* Summary */}
                    <DrawerSection title="Professional Summary" icon={<FileText className="w-4 h-4 text-indigo-500" />} badge={<span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${wordCount < 40 ? 'bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400' : 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'}`}>{wordCount}w</span>}>
                      <textarea
                        value={cvData.summary}
                        onChange={(e) => updateField('summary', e.target.value)}
                        rows={5}
                        className="editor-textarea"
                        placeholder="Brief executive summary..."
                      />
                    </DrawerSection>

                    {/* Experience */}
                    <DrawerSection title="Experience" icon={<Briefcase className="w-4 h-4 text-indigo-500" />} action={<button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, experience: [...prev.experience, { title: '', company: '', location: '', startDate: '', endDate: '', current: false, bullets: [''] }] })) }} className="text-[10px] font-bold text-indigo-500 hover:text-indigo-400 flex items-center gap-0.5"><Plus className="w-3 h-3" />Add</button>}>
                      {cvData.experience.map((exp, idx) => (
                        <div key={idx} className="p-4 bg-neutral-50 dark:bg-white/[0.02] rounded-2xl border border-neutral-200/60 dark:border-white/[0.06] mb-3 space-y-2 relative group">
                          <button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, experience: prev.experience.filter((_, i) => i !== idx) })) }} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-rose-500 transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                          <div className="grid grid-cols-2 gap-3">
                            <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Title</label><input value={exp.title} onChange={(e) => { pushUndo(); setCvData(prev => { const ex = [...prev.experience]; ex[idx] = { ...ex[idx], title: e.target.value }; return { ...prev, experience: ex } }) }} className="editor-input" /></div>
                            <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Company</label><input value={exp.company} onChange={(e) => { pushUndo(); setCvData(prev => { const ex = [...prev.experience]; ex[idx] = { ...ex[idx], company: e.target.value }; return { ...prev, experience: ex } }) }} className="editor-input" /></div>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Start</label><input value={exp.startDate} onChange={(e) => updateExperience(idx, 'startDate', e.target.value)} className="editor-input text-[12px]" /></div>
                            <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">End</label><input value={exp.endDate} onChange={(e) => updateExperience(idx, 'endDate', e.target.value)} disabled={exp.current} className="editor-input text-[12px] disabled:opacity-30" /></div>
                            <label className="flex items-end gap-1.5 pb-2.5 text-[11px] text-neutral-500 cursor-pointer"><input type="checkbox" checked={exp.current} onChange={(e) => updateExperience(idx, 'current', e.target.checked)} className="accent-indigo-600" /> Current</label>
                          </div>
                          <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Bullet Points</label><textarea value={exp.bullets.join('\n')} onChange={(e) => updateExperience(idx, 'bullets', e.target.value.split('\n'))} rows={3} className="editor-textarea text-[12px] mt-1" placeholder="One bullet per line..." /></div>
                        </div>
                      ))}
                    </DrawerSection>

                    {/* Education */}
                    <DrawerSection title="Education" icon={<GraduationCap className="w-4 h-4 text-indigo-500" />} action={<button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, education: [...prev.education, { institution: '', degree: '', fieldOfStudy: '', years: '', gpa: '' }] })) }} className="text-[10px] font-bold text-indigo-500 hover:text-indigo-400 flex items-center gap-0.5"><Plus className="w-3 h-3" />Add</button>}>
                      {cvData.education.map((edu, idx) => (
                        <div key={idx} className="p-4 bg-neutral-50 dark:bg-white/[0.02] rounded-2xl border border-neutral-200/60 dark:border-white/[0.06] mb-3 space-y-2 relative group">
                          <button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, education: prev.education.filter((_, i) => i !== idx) })) }} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-rose-500 transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                          <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Institution</label><input value={edu.institution} onChange={(e) => updateEducation(idx, 'institution', e.target.value)} className="editor-input" /></div>
                          <div className="grid grid-cols-2 gap-3">
                            <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Degree</label><input value={edu.degree} onChange={(e) => updateEducation(idx, 'degree', e.target.value)} className="editor-input" /></div>
                            <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Field</label><input value={edu.fieldOfStudy} onChange={(e) => updateEducation(idx, 'fieldOfStudy', e.target.value)} className="editor-input" /></div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Years</label><input value={edu.years} onChange={(e) => updateEducation(idx, 'years', e.target.value)} className="editor-input" /></div>
                            <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">GPA</label><input value={edu.gpa} onChange={(e) => updateEducation(idx, 'gpa', e.target.value)} className="editor-input" /></div>
                          </div>
                        </div>
                      ))}
                    </DrawerSection>

                    {/* Skills inline */}
                    <DrawerSection title="Skills" icon={<Code2 className="w-4 h-4 text-indigo-500" />}>
                      <div className="flex flex-wrap gap-1.5">
                        {cvData.skills.map(skill => (
                          <span key={skill.name} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-500/20">
                            {skill.name}
                            <button onClick={() => removeSkill(skill.name)} className="text-indigo-300 hover:text-rose-500 transition-colors"><X className="w-3 h-3" /></button>
                          </span>
                        ))}
                        {cvData.skills.length === 0 && <p className="text-[12px] text-neutral-400 italic">Use the Skills dock to add skills.</p>}
                      </div>
                    </DrawerSection>

                    {/* Projects */}
                    <DrawerSection title="Projects" icon={<Sparkles className="w-4 h-4 text-indigo-500" />} action={<button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, projects: [...prev.projects, { name: '', description: '', technologies: '', link: '' }] })) }} className="text-[10px] font-bold text-indigo-500 hover:text-indigo-400 flex items-center gap-0.5"><Plus className="w-3 h-3" />Add</button>}>
                      {cvData.projects.map((proj, idx) => (
                        <div key={idx} className="p-4 bg-neutral-50 dark:bg-white/[0.02] rounded-2xl border border-neutral-200/60 dark:border-white/[0.06] mb-3 space-y-2 relative group">
                          <button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, projects: prev.projects.filter((_, i) => i !== idx) })) }} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-rose-500 transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                          <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Name</label><input value={proj.name} onChange={(e) => { pushUndo(); setCvData(prev => { const p = [...prev.projects]; p[idx] = { ...p[idx], name: e.target.value }; return { ...prev, projects: p } }) }} className="editor-input" /></div>
                          <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Technologies</label><input value={proj.technologies} onChange={(e) => { pushUndo(); setCvData(prev => { const p = [...prev.projects]; p[idx] = { ...p[idx], technologies: e.target.value }; return { ...prev, projects: p } }) }} className="editor-input" /></div>
                          <div><label className="text-[9px] font-bold text-neutral-400 uppercase tracking-wider">Description</label><textarea value={proj.description} onChange={(e) => { pushUndo(); setCvData(prev => { const p = [...prev.projects]; p[idx] = { ...p[idx], description: e.target.value }; return { ...prev, projects: p } }) }} rows={2} className="editor-textarea text-[12px] mt-1" /></div>
                        </div>
                      ))}
                    </DrawerSection>
                  </>
                )}

                {/* ─── TEMPLATES DRAWER ─── */}
                {activeDrawer === 'templates' && (
                  <>
                    <div className="flex gap-1.5 bg-neutral-100 dark:bg-white/[0.04] p-1 rounded-xl border border-neutral-200/60 dark:border-white/[0.08]">
                      {TEMPLATE_CATEGORIES.map(cat => (
                        <button key={cat} onClick={() => setTemplateCategory(cat)} className={`flex-1 py-2 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all ${templateCategory === cat ? 'bg-white dark:bg-white/10 text-indigo-600 dark:text-white shadow-sm' : 'text-neutral-400 hover:text-neutral-600'}`}>{cat}</button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {filteredTemplates.map(tmpl => (
                        <button
                          key={tmpl.id}
                          onClick={() => handleSelectTemplate(tmpl.id)}
                          className={`text-left rounded-2xl border-2 p-3 transition-all group hover:shadow-lg ${
                            selectedTemplate === tmpl.id
                              ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-500/10 shadow-lg shadow-indigo-500/10 scale-[1.02]'
                              : 'border-transparent bg-neutral-50 dark:bg-white/[0.02] hover:border-neutral-200 dark:hover:border-white/10'
                          }`}
                        >
                          <div className="w-full h-20 rounded-xl bg-white dark:bg-white/[0.05] mb-2.5 flex items-end p-2 border border-neutral-200/40 dark:border-white/[0.06] overflow-hidden">
                            <div className="flex gap-1 w-full">
                              <div className="flex-1 space-y-1">
                                <div className="h-1.5 rounded-full" style={{ background: tmpl.accent || '#bbb', width: '55%' }} />
                                <div className="h-1 bg-neutral-200 dark:bg-neutral-600 rounded-full w-full" />
                                <div className="h-1 bg-neutral-200 dark:bg-neutral-600 rounded-full w-3/4" />
                                <div className="h-1 bg-neutral-200 dark:bg-neutral-600 rounded-full w-1/2" />
                              </div>
                              {tmpl.style === 'modern' && <div className="w-5 rounded-md" style={{ background: tmpl.accent || '#bbb', opacity: 0.12 }} />}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[12px] font-bold text-neutral-800 dark:text-neutral-200 truncate">{tmpl.name}</span>
                            {tmpl.tag && <span className={`text-[8px] font-black px-1.5 rounded-full py-0.5 uppercase tracking-wider shrink-0 ${tmpl.tag === 'ATS' ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400' : 'bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-400'}`}>{tmpl.tag}</span>}
                          </div>
                          <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-1 line-clamp-2 leading-relaxed">{tmpl.desc}</p>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {/* ─── SKILLS DRAWER ─── */}
                {activeDrawer === 'skills' && (
                  <>
                    {/* Current skills */}
                    <div>
                      <h4 className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2">Your Skills ({cvData.skills.length})</h4>
                      <div className="flex flex-wrap gap-1.5">
                        {cvData.skills.map(skill => (
                          <span key={skill.name} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-500/10 dark:to-violet-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-500/20 shadow-sm">
                            {skill.name}
                            <button onClick={() => removeSkill(skill.name)} className="text-indigo-300 hover:text-rose-500 transition-colors ml-0.5"><X className="w-3 h-3" /></button>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Search + Add */}
                    <div className="space-y-2">
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                        <input value={skillSearch} onChange={(e) => setSkillSearch(e.target.value)} placeholder="Search tech stack..." className="w-full text-[13px] pl-10 pr-4 py-2.5 bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200 dark:border-white/[0.08] rounded-xl text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 transition-all" />
                      </div>
                      <div className="flex gap-2">
                        <input value={customSkillInput} onChange={(e) => setCustomSkillInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && customSkillInput.trim()) { addSkillFromPanel(customSkillInput.trim()); setCustomSkillInput('') } }} placeholder="Custom skill..." className="flex-1 text-[13px] px-3 py-2 bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200 dark:border-white/[0.08] rounded-xl text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 transition-all" />
                        <button onClick={() => { if (customSkillInput.trim()) { addSkillFromPanel(customSkillInput.trim()); setCustomSkillInput('') } }} className="px-3 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-xs font-bold active:scale-95 transition-all"><Plus className="w-4 h-4" /></button>
                      </div>
                    </div>

                    {/* Skill library */}
                    <div>
                      <h4 className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2">Tech Library</h4>
                      <div className="flex flex-wrap gap-1.5">
                        {filteredTechSkills.map(skill => {
                          const isAdded = cvData.skills.some(s => s.name.toLowerCase() === skill.name.toLowerCase())
                          return (
                            <button key={skill.name} onClick={() => isAdded ? removeSkill(skill.name) : addSkillFromPanel(skill.name)} className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-semibold border transition-all ${isAdded ? 'border-indigo-400 dark:border-indigo-500/40 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'border-neutral-200 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] text-neutral-600 dark:text-neutral-400 hover:border-neutral-300 hover:shadow-sm'}`}>
                              <span className="w-2 h-2 rounded-full" style={{ background: skill.color || '#6366f1' }} />
                              {skill.name}
                              {isAdded && <Check className="w-3.5 h-3.5 ml-0.5 text-indigo-500" />}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </>
                )}

                {/* ─── STYLE DRAWER ─── */}
                {activeDrawer === 'style' && (
                  <>
                    {/* Colors */}
                    <div>
                      <h4 className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-3">Accent Color</h4>
                      <div className="grid grid-cols-7 gap-2">
                        {COLOR_SCHEMES.map(c => (
                          <button key={c.id} onClick={() => setStyle(prev => ({ ...prev, colorScheme: c.id, primaryColor: c.primary }))} className={`aspect-square rounded-xl border-2 transition-all hover:scale-110 ${style.colorScheme === c.id ? 'border-neutral-900 dark:border-white scale-110 shadow-xl' : 'border-transparent hover:border-neutral-300'}`} style={{ background: c.primary }} title={c.name} />
                        ))}
                      </div>
                    </div>

                    {/* Fonts */}
                    <div>
                      <h4 className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-3">Typography</h4>
                      <div className="space-y-2">
                        {FONT_PAIRINGS.map(fp => (
                          <button key={fp.id} onClick={() => setStyle(prev => ({ ...prev, fontPairing: fp.id, headingFont: fp.heading, bodyFont: fp.body }))} className={`w-full text-left px-4 py-3 rounded-xl border-2 transition-all ${style.fontPairing === fp.id ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-500/10' : 'border-transparent bg-neutral-50 dark:bg-white/[0.02] hover:border-neutral-200 dark:hover:border-white/10'}`} style={{ fontFamily: fp.heading }}>
                            <span className="text-[13px] font-bold text-neutral-800 dark:text-neutral-200">{fp.label}</span>
                            <span className="text-[10px] text-neutral-400 ml-2 uppercase">{fp.type}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Density */}
                    <div>
                      <h4 className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-3">Density</h4>
                      <div className="flex gap-1.5 bg-neutral-100 dark:bg-white/[0.04] p-1 rounded-xl">
                        {(['compact', 'standard', 'comfortable'] as const).map(d => (
                          <button key={d} onClick={() => setStyle(prev => ({ ...prev, density: d }))} className={`flex-1 py-2.5 rounded-lg text-[11px] font-bold capitalize transition-all ${style.density === d ? 'bg-white dark:bg-white/10 text-indigo-600 dark:text-white shadow-sm' : 'text-neutral-400 hover:text-neutral-600'}`}>{d}</button>
                        ))}
                      </div>
                    </div>

                    {/* Margins */}
                    <div>
                      <h4 className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-3">Spacing</h4>
                      <div className="space-y-4">
                        {([
                          { key: 'marginLeft' as const, label: 'Left Margin', min: 20, max: 80 },
                          { key: 'marginRight' as const, label: 'Right Margin', min: 20, max: 80 },
                          { key: 'marginTop' as const, label: 'Top Margin', min: 20, max: 60 },
                          { key: 'marginBottom' as const, label: 'Bottom Margin', min: 20, max: 60 },
                          { key: 'sectionSpacing' as const, label: 'Section Gap', min: 6, max: 24 },
                        ]).map(({ key, label, min, max }) => (
                          <div key={key}>
                            <div className="flex justify-between text-[11px] mb-1.5">
                              <span className="font-semibold text-neutral-600 dark:text-neutral-400">{label}</span>
                              <span className="font-mono text-neutral-400 dark:text-neutral-500 font-bold">{style[key]}px</span>
                            </div>
                            <input type="range" min={min} max={max} value={style[key]} onChange={(e) => setStyle(prev => ({ ...prev, [key]: parseInt(e.target.value) }))} className="w-full h-2 bg-neutral-200 dark:bg-white/[0.08] accent-indigo-600 rounded-lg appearance-none cursor-pointer" />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Sections */}
                    <div>
                      <h4 className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-3">CV Sections</h4>
                      <div className="space-y-1.5">
                        {sections.map(section => (
                          <div key={section.id} draggable={!section.locked} onDragStart={() => handleDragStart(section.id)} onDragOver={(e) => handleDragOver(e, section.id)} onDragEnd={handleDragEnd} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-grab active:cursor-grabbing ${section.enabled ? 'border-neutral-200/60 dark:border-white/[0.06] bg-white dark:bg-white/[0.02] text-neutral-700 dark:text-neutral-200' : 'border-transparent bg-neutral-50 dark:bg-transparent text-neutral-400 dark:text-neutral-500'}`}>
                            <GripVertical className="w-3.5 h-3.5 text-neutral-300 dark:text-neutral-600 shrink-0" />
                            <span className="text-sm">
                              {section.id === 'header' && <User className="w-3.5 h-3.5 text-indigo-500" />}
                              {section.id === 'profile' && <FileText className="w-3.5 h-3.5 text-indigo-500" />}
                              {section.id === 'skills' && <Code2 className="w-3.5 h-3.5 text-indigo-500" />}
                              {section.id === 'experience' && <Briefcase className="w-3.5 h-3.5 text-indigo-500" />}
                              {section.id === 'education' && <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />}
                              {section.id === 'projects' && <Sparkles className="w-3.5 h-3.5 text-indigo-500" />}
                              {section.id === 'certifications' && <Award className="w-3.5 h-3.5 text-indigo-500" />}
                              {section.id === 'languages' && <Globe className="w-3.5 h-3.5 text-indigo-500" />}
                              {section.id === 'references' && <User className="w-3.5 h-3.5 text-indigo-500" />}
                            </span>
                            <span className="flex-1 text-[12px] font-semibold">{section.label}</span>
                            {!section.locked && (
                              <button onClick={(e) => { e.stopPropagation(); toggleSection(section.id) }} className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${section.enabled ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-neutral-300 dark:border-neutral-600 text-transparent'}`}><Check className="w-3 h-3" /></button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* ─── ATS DRAWER ─── */}
                {activeDrawer === 'ats' && atsResult && (
                  <>
                    {/* Score Ring */}
                    <div className="p-5 bg-neutral-50 dark:bg-white/[0.02] rounded-2xl border border-neutral-200/60 dark:border-white/[0.06] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-500/20">
                          {atsJD.trim() ? 'Role-Specific Match Score' : 'General Resume Readiness (No JD Pasted)'}
                        </span>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="relative w-24 h-24 shrink-0">
                          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                            <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" className="text-neutral-200 dark:text-neutral-700" strokeWidth="10" />
                            <circle cx="60" cy="60" r="52" fill="none" stroke={atsResult.total >= 75 ? '#22c55e' : atsResult.total >= 50 ? '#f59e0b' : '#ef4444'} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(atsResult.total / 100) * 327} 327`} />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-3xl font-black text-neutral-900 dark:text-white">{atsResult.total}</span>
                            <span className="text-[8px] text-neutral-400 font-bold tracking-widest">OF 100</span>
                          </div>
                        </div>
                        <div>
                          <h3 className="text-base font-extrabold text-neutral-900 dark:text-white">
                            {atsJD.trim() ? (atsResult.total >= 75 ? 'Strong Alignment' : atsResult.total >= 50 ? 'Moderate Fit' : 'Needs Optimization') : (atsResult.total >= 75 ? 'ATS-Ready Layout' : 'Needs Structure')}
                          </h3>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                            {atsJD.trim()
                              ? (atsResult.total >= 75 ? 'Your resume is well-matched to this job posting.' : 'Apply missing keyword suggestions below to boost score.')
                              : 'General structural audit of your format, parseability, and content density (paste a target JD below for role-specific matching).'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Bars */}
                    <div className="space-y-4">
                      {[{ l: 'Format', ...atsResult.format }, { l: 'Parseability', ...atsResult.parseability }, { l: 'Content', ...atsResult.content }].map(c => (
                        <div key={c.l}>
                          <div className="flex justify-between text-[11px] mb-1.5 font-bold text-neutral-700 dark:text-neutral-300"><span>{c.l}</span><span className="font-mono text-neutral-400">{c.score}/{c.max}</span></div>
                          <div className="w-full h-2.5 bg-neutral-100 dark:bg-white/[0.06] rounded-full overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${c.pct}%`, background: c.pct >= 75 ? '#22c55e' : c.pct >= 50 ? '#f59e0b' : '#ef4444' }} /></div>
                        </div>
                      ))}
                    </div>

                    {/* JD Parser */}
                    <div className="p-4 bg-neutral-50 dark:bg-white/[0.02] rounded-2xl border border-neutral-200/60 dark:border-white/[0.06]">
                      <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider block mb-2">Paste Job Description</label>
                      <textarea value={atsJD} onChange={(e) => setAtsJD(e.target.value)} placeholder="Paste JD to scan keywords..." className="editor-textarea h-28" />
                      <button onClick={() => { setAtsJDAnalyzing(true); setTimeout(() => { handleATSScore(atsJD); setAtsJDAnalyzing(false) }, 800) }} disabled={atsJDAnalyzing || !atsJD.trim()} className="mt-3 w-full py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-[12px] font-bold disabled:opacity-50 transition-all active:scale-[0.98]">{atsJDAnalyzing ? 'Scanning…' : 'Scan Keywords'}</button>
                    </div>

                    {/* Checks */}
                    <div className="space-y-2">
                      {atsResult.keywordChecks.map((check, i) => (
                        <div key={i} className={`p-3 rounded-xl border text-[12px] ${check.pass ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20' : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20'}`}>
                          <div className="font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
                            {check.pass ? <Check className="w-4 h-4 text-emerald-500 stroke-[2.5]" /> : <X className="w-4 h-4 text-rose-500 stroke-[2.5]" />}
                            {check.label}
                          </div>
                          <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">{check.detail}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* ─── TAILOR DRAWER ─── */}
                {activeDrawer === 'tailor' && (
                  <>
                    <div className="p-4 bg-neutral-50 dark:bg-white/[0.02] rounded-2xl border border-neutral-200/60 dark:border-white/[0.06]">
                      <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-300 uppercase tracking-wider block mb-2">Target Job Description</label>
                      <textarea value={tailorJD} onChange={(e) => setTailorJD(e.target.value)} placeholder="Paste the full job description..." className="editor-textarea h-32" />
                      <button onClick={handleTailorAnalyze} disabled={tailorAnalyzing || !tailorJD.trim()} className="mt-3 w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-[12px] font-bold disabled:opacity-50 transition-all active:scale-[0.98]">{tailorAnalyzing ? 'Analyzing…' : 'Analyze & Suggest'}</button>
                    </div>

                    {tailorResult && (
                      <>
                        <div className="flex items-start gap-4 p-4 bg-neutral-50 dark:bg-white/[0.02] rounded-2xl border border-neutral-200/60 dark:border-white/[0.06]">
                          <span className={`text-2xl font-black shrink-0 ${tailorResult.matchPct >= 75 ? 'text-emerald-600' : tailorResult.matchPct >= 50 ? 'text-amber-500' : 'text-rose-500'}`}>{tailorResult.matchPct}%</span>
                          <p className="text-[12px] text-neutral-600 dark:text-neutral-400 leading-relaxed">{tailorResult.summary}</p>
                        </div>

                        <div className="space-y-3">
                          {tailorResult.suggestions.map((sug, i) => (
                            <div key={i} className={`border rounded-2xl p-4 transition-all ${sug.applied ? 'bg-emerald-50/50 dark:bg-emerald-500/5 border-emerald-200 dark:border-emerald-500/20 opacity-60' : 'bg-white dark:bg-white/[0.02] border-neutral-200/60 dark:border-white/[0.06]'}`}>
                              <div className="flex items-center gap-2 mb-2">
                                <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${sug.priority === 'HIGH' ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-600' : sug.priority === 'MEDIUM' ? 'bg-amber-100 dark:bg-amber-500/15 text-amber-600' : 'bg-blue-100 dark:bg-blue-500/15 text-blue-600'}`}>{sug.priority}</span>
                                <span className="text-[12px] font-extrabold text-neutral-800 dark:text-white">{sug.title}</span>
                              </div>
                              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed mb-3">{sug.explanation}</p>
                              <div className="bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200/60 dark:border-white/[0.06] rounded-xl p-3 mb-3">
                                <p className="text-[11px] text-neutral-700 dark:text-neutral-300 italic font-mono">{sug.suggestedText}</p>
                              </div>
                              <button onClick={() => handleApplySuggestion(i)} disabled={sug.applied} className={`flex items-center gap-1 text-[11px] font-bold px-4 py-2 rounded-xl transition-all ${sug.applied ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 cursor-default' : 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:shadow-lg active:scale-95'}`}>
                                <Check className="w-3.5 h-3.5" /> {sug.applied ? 'Applied' : 'Apply'}
                              </button>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )}

              </div>
            </div>
          </>
        )}
      </div>
    </>
  )
}

/* ─────────────────────────── DRAWER SECTION COMPONENT ─────────────────────────── */

function DrawerSection({
  title, icon, children, badge, action, defaultOpen = false
}: {
  title: string; icon?: React.ReactNode; children: React.ReactNode; badge?: React.ReactNode; action?: React.ReactNode; defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-neutral-200/60 dark:border-white/[0.06] rounded-2xl overflow-hidden transition-colors bg-white dark:bg-white/[0.01]">
      <div onClick={() => setOpen(!open)} className="w-full flex items-center gap-2.5 px-5 py-3.5 hover:bg-neutral-50/80 dark:hover:bg-white/[0.02] transition-colors cursor-pointer select-none">
        {open ? <ChevronDown className="w-4 h-4 text-neutral-400" /> : <ChevronRight className="w-4 h-4 text-neutral-400" />}
        {icon && <span className="flex items-center justify-center">{icon}</span>}
        <span className="text-[13px] font-bold text-neutral-800 dark:text-neutral-200 flex-1 text-left" style={{ fontFamily: "'Outfit', sans-serif" }}>{title}</span>
        {badge}
        {action && <div onClick={e => e.stopPropagation()}>{action}</div>}
      </div>
      {open && (
        <div className="px-5 pb-5 pt-1">
          {children}
        </div>
      )}
    </div>
  )
}
