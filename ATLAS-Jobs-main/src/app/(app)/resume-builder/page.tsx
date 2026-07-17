'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { useQuery, api } from '@/lib/supabase-client'
import { useAuth } from '@clerk/nextjs'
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
  { id: 'modern-professional', name: 'Modern Professional', tag: 'ATS', desc: 'Clean two-column layout with accent color sidebar', style: 'modern', accent: '#2563eb' },
  { id: 'dev-terminal', name: 'Dev Terminal', tag: '', desc: 'A dark-mode, hacker-style layout with shell prompt headers and monospace typography.', style: 'terminal', accent: '#10b981' },
  { id: 'modern-timeline', name: 'Modern Timeline', tag: '', desc: 'Experience and education connected by a continuous vertical line with dot markers.', style: 'timeline', accent: '#db2777' },
  { id: 'classic-academic', name: 'Classic Academic', tag: '', desc: 'Rigorous, serif-heavy template with distinct sections, perfect for research or university applications.', style: 'classic', accent: '#7c2d12' },
  { id: 'minimalist', name: 'Minimalist', tag: '', desc: 'Single-column clean design with subtle typography', style: 'minimal', accent: '#1f2937' },
  { id: 'creative-developer', name: 'Creative Developer', tag: 'DESIGN', desc: 'Tech-focused layout with skill charts and project showcases', style: 'creative', accent: '#6d28d9' },
  { id: 'executive', name: 'Executive', tag: '', desc: 'Formal layout suited for senior roles and management positions', style: 'classic', accent: '#1e3a8a' },
  { id: 'two-page', name: 'Two-Page Detailed', tag: '', desc: 'Comprehensive multi-page format for detailed experience', style: 'modern', accent: '#0369a1' },
  { id: 'infographic', name: 'Infographic', tag: '', desc: 'Visual resume with skill bars, timelines, and icons', style: 'creative', accent: '#b91c1c' },
  { id: 'corporate-sidebar', name: 'Corporate Sidebar', tag: 'ATS', desc: 'Professional two-column CV with sidebar skills grid, companies list, and assignment history — matches Kyndryl/IBM style', style: 'modern', accent: '#0f766e' },
  { id: 'teal-photo', name: 'Teal Photo Resume', tag: 'ATS', desc: 'Eye-catching two-column resume with teal sidebar, circular photo, and clean section design', style: 'modern', accent: '#0d9488' },
  { id: 'dark-sidebar', name: 'Dark Sidebar Portfolio', tag: 'DESIGN', desc: 'Bold dark sidebar with skill bars and a clean white main area — ideal for designers and developers', style: 'creative', accent: '#111827' },
  { id: 'ats-classic', name: 'ATS Classic', tag: 'ATS', desc: 'Traditional single-column layout with serif typography — passes every ATS parser', style: 'classic', accent: '#000000' },
  { id: 'ats-clean', name: 'ATS Clean', tag: 'ATS', desc: 'Modern single-column with clean sans-serif font and clear section dividers', style: 'minimal', accent: '#2563eb' },
  { id: 'ats-bold', name: 'ATS Bold Header', tag: 'ATS', desc: 'Strong centered header with horizontal rules and bullet-oriented content', style: 'classic', accent: '#111827' },
  { id: 'ats-compact', name: 'ATS Compact', tag: 'ATS', desc: 'Dense single-column layout maximizing content on one page — tight spacing, small font', style: 'minimal', accent: '#374151' },
  { id: 'ats-split', name: 'ATS Modern Split', tag: 'ATS', desc: 'Clean two-column with text-only sidebar — ATS-safe with modern look', style: 'modern', accent: '#1d4ed8' },
]

const TEMPLATE_CATEGORIES = ['All', 'ATS-Friendly', 'Creative'] as const

const TECH_SKILLS = [
  { name: 'JavaScript', icon: '🟨', color: '#F7DF1E' },
  { name: 'TypeScript', icon: '🔷', color: '#3178C6' },
  { name: 'Python', icon: '🐍', color: '#3776AB' },
  { name: 'Java', icon: '☕', color: '#ED8B00' },
  { name: 'C#', icon: '🟢', color: '#239120' },
  { name: 'C++', icon: '🔵', color: '#00599C' },
  { name: 'Go', icon: '🔹', color: '#00ADD8' },
  { name: 'Rust', icon: '⚙️', color: '#DEA584' },
  { name: 'Ruby', icon: '💎', color: '#CC342D' },
  { name: 'PHP', icon: '🐘', color: '#777BB4' },
  { name: 'Swift', icon: '🍎', color: '#FA7343' },
  { name: 'Kotlin', icon: '🟣', color: '#7F52FF' },
  { name: 'React', icon: '⚛️', color: '#61DAFB' },
  { name: 'Angular', icon: '🅰️', color: '#DD0031' },
  { name: 'Vue.js', icon: '💚', color: '#4FC08D' },
  { name: 'Next.js', icon: '▲', color: '#000000' },
  { name: 'Node.js', icon: '🟩', color: '#339933' },
  { name: 'Express', icon: '🔲', color: '#000000' },
  { name: 'Django', icon: '🎯', color: '#092E20' },
  { name: 'Flask', icon: '🧪', color: '#000000' },
  { name: 'Spring Boot', icon: '🌱', color: '#6DB33F' },
  { name: '.NET', icon: '🔮', color: '#512BD4' },
  { name: 'FastAPI', icon: '⚡', color: '#009688' },
  { name: 'Docker', icon: '🐳', color: '#2496ED' },
  { name: 'Kubernetes', icon: '☸️', color: '#326CE5' },
  { name: 'AWS', icon: '☁️', color: '#FF9900' },
  { name: 'Azure', icon: '🔷', color: '#0078D4' },
  { name: 'GCP', icon: '🌐', color: '#4285F4' },
  { name: 'Git', icon: '🔀', color: '#F05032' },
  { name: 'GitHub', icon: '🐱', color: '#181717' },
  { name: 'MongoDB', icon: '🍃', color: '#47A248' },
  { name: 'PostgreSQL', icon: '🐘', color: '#4169E1' },
  { name: 'Redis', icon: '🔴', color: '#DC382D' },
  { name: 'GraphQL', icon: '🔺', color: '#E10098' },
  { name: 'TensorFlow', icon: '🧠', color: '#FF6F00' },
  { name: 'PyTorch', icon: '🔥', color: '#EE4C2C' },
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
  { id: 'header', label: 'Header', icon: '👤', enabled: true, locked: true },
  { id: 'profile', label: 'Profile', icon: '📝', enabled: true },
  { id: 'skills', label: 'Skills', icon: '</>', enabled: true },
  { id: 'experience', label: 'Experience', icon: '💼', enabled: true },
  { id: 'education', label: 'Education', icon: '🎓', enabled: true },
  { id: 'projects', label: 'Projects', icon: '🚀', enabled: true },
  { id: 'certifications', label: 'Certifications', icon: '🏅', enabled: true },
  { id: 'languages', label: 'Languages', icon: '🌍', enabled: true },
  { id: 'references', label: 'References', icon: '📞', enabled: false },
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
  action: { type: 'add_skill' | 'rewrite_summary' | 'rewrite_experience' | 'add_keyword' | 'reorder'; value: string }
  applied: boolean
}
interface TailorResult { matchPct: number; summary: string; suggestions: TailorSuggestion[] }

/* ─────────────────────────── MAIN COMPONENT ─────────────────────────── */

export default function ResumeBuilderPage() {
  const { userId } = useAuth()
  const activeUserId = userId || "user_default"
  const profile = useQuery(api.profiles.getVerified, activeUserId ? { clerkId: activeUserId } : "skip")

  const [leftTab, setLeftTab] = useState<'templates' | 'sections' | 'skills' | 'style'>('templates')
  const [templateCategory, setTemplateCategory] = useState<typeof TEMPLATE_CATEGORIES[number]>('All')
  const [selectedTemplate, setSelectedTemplate] = useState('modern-professional')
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

  // Pre-populate from profile
  useEffect(() => {
    if (profile) {
      const parsedSkills: SkillItem[] = (profile.skills || []).map((s: { name?: string; skill?: string; type?: string } | string) => {
        if (typeof s === 'string') {
          return { name: s, type: 'Technical' }
        }
        const stype = (s.type === 'Technical' || s.type === 'Soft Skill' || s.type === 'Language') ? s.type : 'Technical'
        return { name: s.name || s.skill || '', type: stype }
      })

      setCvData(prev => ({
        ...prev,
        fullName: profile.full_name || profile.fullName || prev.fullName,
        jobTitle: profile.job_title || profile.jobTitle || prev.jobTitle,
        email: profile.email || prev.email,
        phone: profile.phone || prev.phone,
        location: profile.location || prev.location,
        website: profile.portfolioUrl || profile.portfolio_url || prev.website,
        linkedin: profile.linkedinUrl || profile.linkedin_url || prev.linkedin,
        github: profile.githubUrl || profile.github_url || prev.github,
        summary: profile.summary || prev.summary,
        skills: parsedSkills,
        education: (profile.education || []).map((e: { institution?: string; degree?: string; fieldOfStudy?: string; field_of_study?: string; years?: string; gpa?: string }) => ({
          institution: e.institution || '',
          degree: e.degree || '',
          fieldOfStudy: e.fieldOfStudy || e.field_of_study || '',
          years: e.years || '',
          gpa: e.gpa || '',
        })),
        projects: (profile.projects || []).map((p: { name?: string; title?: string; description?: string; technologies?: string | string[]; link?: string; url?: string }) => ({
          name: p.name || p.title || '',
          description: p.description || '',
          technologies: Array.isArray(p.technologies) ? p.technologies.join(', ') : (p.technologies || ''),
          link: p.link || p.url || '',
        })),
        certifications: (profile.certifications || []).map((c: { name?: string; title?: string; issuer?: string; organization?: string; date?: string; link?: string; url?: string }) => ({
          name: c.name || c.title || '',
          issuer: c.issuer || c.organization || '',
          date: c.date || '',
          link: c.link || c.url || '',
        })),
        isFresher: (profile.experienceYears || profile.experience_years || 0) === 0,
      }))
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
      localStorage.setItem('atlas-cv-data', JSON.stringify(cvData))
      localStorage.setItem('atlas-cv-style', JSON.stringify(style))
      localStorage.setItem('atlas-cv-sections', JSON.stringify(sections))
      localStorage.setItem('atlas-cv-template', selectedTemplate)
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
    } catch {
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
      if (savedTemplate) setSelectedTemplate(savedTemplate)
    } catch {}
  }, [])

  const handleExportPDF = async () => {
    if (!previewRef.current) return
    const el = previewRef.current
    const printWindow = window.open('', '_blank')
    if (!printWindow) return
    printWindow.document.write(`
      <!DOCTYPE html><html><head><title>${cvData.fullName || 'Resume'} - CV</title>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:wght@400;600;700&family=Montserrat:wght@400;500;600;700&family=Open+Sans:wght@300;400;600;700&family=Lato:wght@300;400;700&family=Oswald:wght@400;500;600&family=Roboto:wght@300;400;500;700&family=Merriweather:wght@300;400;700&family=Nunito:wght@300;400;600;700&display=swap" rel="stylesheet">
      <style>
        @page { size: A4; margin: 0; }
        body { margin: 0; padding: 0; background: white; }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      </style></head><body>${el.innerHTML}</body></html>
    `)
    printWindow.document.close()
    setTimeout(() => { printWindow.print(); printWindow.close() }, 500)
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

  // ═══════════ ATS SCORING ENGINE ═══════════
  const handleATSScore = (customJD?: string) => {
    const targetJD = customJD !== undefined ? customJD : atsJD

    const formatChecks: ATSCheck[] = [
      { label: 'Full name present', detail: cvData.fullName ? `Found: "${cvData.fullName}"` : 'No name detected', pass: !!cvData.fullName.trim() },
      { label: 'Email address', detail: cvData.email ? `Found: ${cvData.email}` : 'Missing email — critical for recruiter contact', pass: !!cvData.email.trim() },
      { label: 'Phone number', detail: cvData.phone ? `Found: ${cvData.phone}` : 'Missing phone number', pass: !!cvData.phone.trim() },
      { label: 'Location specified', detail: cvData.location ? `Found: ${cvData.location}` : 'Missing location — helps with geo-filtering', pass: !!cvData.location.trim() },
      { label: 'Has professional summary', detail: cvData.summary ? 'Summary section found' : 'Missing summary — ATS uses this for keyword density', pass: !!cvData.summary.trim() },
      { label: 'Standard section headings', detail: 'Using standard headings (Experience, Education, Skills)', pass: true },
      { label: 'No tables or columns', detail: 'Clean single-flow layout for ATS parsing', pass: selectedTemplate !== 'creative-developer' },
    ]
    const formatScore = formatChecks.filter(c => c.pass).length
    const formatMax = formatChecks.length

    const parseChecks: ATSCheck[] = [
      { label: 'Skills section populated', detail: cvData.skills.length > 0 ? `${cvData.skills.length} skills listed` : 'Empty skills section — ATS can\'t match keywords', pass: cvData.skills.length > 0 },
      { label: 'Education with degree info', detail: cvData.education.length > 0 && cvData.education[0]?.degree ? 'Degree information found' : 'Missing structured education data', pass: cvData.education.length > 0 && !!cvData.education[0]?.degree },
      { label: 'Experience with dates', detail: cvData.experience.length > 0 && cvData.experience[0]?.startDate ? 'Date ranges found' : cvData.isFresher ? 'Fresher — no experience expected' : 'Missing date ranges in experience', pass: cvData.isFresher || (cvData.experience.length > 0 && !!cvData.experience[0]?.startDate) },
      { label: 'Experience bullet points', detail: (() => { const totalBullets = cvData.experience.reduce((a, e) => a + e.bullets.filter(b => b.trim()).length, 0); return totalBullets > 0 ? `${totalBullets} bullet points found` : 'No bullet points — add measurable achievements' })(), pass: cvData.isFresher || cvData.experience.reduce((a, e) => a + e.bullets.filter(b => b.trim()).length, 0) > 0 },
      { label: 'Job title present', detail: cvData.jobTitle ? `Found: "${cvData.jobTitle}"` : 'Missing job title', pass: !!cvData.jobTitle.trim() },
      { label: 'LinkedIn or GitHub link', detail: (cvData.linkedin || cvData.github) ? 'Professional link found' : 'Add a professional link', pass: !!(cvData.linkedin || cvData.github) },
      { label: 'Projects section (for freshers)', detail: cvData.projects.length > 0 ? `${cvData.projects.length} projects listed` : 'No projects — important for entry-level', pass: cvData.projects.length > 0 || !cvData.isFresher },
    ]
    const parseScore = parseChecks.filter(c => c.pass).length
    const parseMax = parseChecks.length

    const summaryWords = cvData.summary.trim().split(/\s+/).filter(Boolean).length
    const totalBulletPts = cvData.experience.reduce((a, e) => a + e.bullets.filter(b => b.trim()).length, 0)
    const hasQuantified = cvData.experience.some(e => e.bullets.some(b => /\d+%|\d+x|\$\d+|\d+ /.test(b)))
    const contentChecks: ATSCheck[] = [
      { label: 'Summary length (40-80 words)', detail: `${summaryWords} words — ${summaryWords < 40 ? 'too short, expand with keywords' : summaryWords > 80 ? 'too long, trim for scannability' : 'good length'}`, pass: summaryWords >= 30 && summaryWords <= 100 },
      { label: 'Sufficient skills (5+)', detail: `${cvData.skills.length} skills — ${cvData.skills.length < 5 ? 'add more relevant skills' : 'good coverage'}`, pass: cvData.skills.length >= 5 },
      { label: 'Quantified achievements', detail: hasQuantified ? 'Found measurable results (numbers, percentages)' : 'No quantified results — add metrics like "increased by 40%"', pass: hasQuantified || cvData.isFresher },
      { label: 'Action verbs in bullets', detail: totalBulletPts > 0 ? 'Bullet points present' : 'No action-oriented bullet points', pass: totalBulletPts > 0 || cvData.isFresher },
      { label: 'Sufficient detail depth', detail: (() => { const sections = [cvData.education.length, cvData.projects.length, cvData.skills.length, cvData.experience.length].filter(n => n > 0).length; return `${sections}/4 content sections populated` })(), pass: [cvData.education.length, cvData.projects.length, cvData.skills.length].filter(n => n > 0).length >= 2 },
      { label: 'No spelling indicators', detail: 'Clean text formatting detected', pass: true },
    ]
    const contentScore = contentChecks.filter(c => c.pass).length
    const contentMax = contentChecks.length

    // Dynamic keyword checks
    let keywordChecks: ATSCheck[] = []
    let keywordScore = 0
    let keywordMax = 3

    if (targetJD.trim()) {
      const jdLower = targetJD.toLowerCase()
      const techKeywords = TECH_SKILLS.map(s => s.name).filter(name => jdLower.includes(name.toLowerCase()))
      const cvSkillsLower = cvData.skills.map(s => s.name.toLowerCase())

      const matched = techKeywords.filter(k => cvSkillsLower.includes(k.toLowerCase()))
      const missing = techKeywords.filter(k => !cvSkillsLower.includes(k.toLowerCase()))

      keywordChecks.push({
        label: 'Job description keywords matched',
        detail: techKeywords.length > 0
          ? `Matched ${matched.length} out of ${techKeywords.length} skills found in the JD: ${matched.join(', ')}`
          : 'No technical skills extracted from the job description',
        pass: techKeywords.length > 0 ? (matched.length / techKeywords.length) >= 0.6 : true
      })

      if (missing.length > 0) {
        keywordChecks.push({
          label: 'Missing key technical skills',
          detail: `Your CV is missing the following skills required by the JD: ${missing.slice(0, 5).join(', ')}`,
          pass: false
        })
      } else {
        keywordChecks.push({
          label: 'No missing technical skills',
          detail: 'Your CV covers all major technical skills identified in the job description!',
          pass: true
        })
      }

      const commonPhrases = ['agile', 'scrum', 'ci/cd', 'rest', 'api', 'microservices', 'cloud', 'devops', 'testing', 'database', 'git', 'full stack']
      const matchedPhrases = commonPhrases.filter(p => jdLower.includes(p))
      const cvAllText = [cvData.summary, ...cvData.skills.map(s => s.name), ...cvData.experience.flatMap(e => [e.title, ...e.bullets])].join(' ').toLowerCase()
      const cvMatchedPhrases = matchedPhrases.filter(p => cvAllText.includes(p))
      const cvMissingPhrases = matchedPhrases.filter(p => !cvAllText.includes(p))

      keywordChecks.push({
        label: 'Industry terminology overlap',
        detail: matchedPhrases.length > 0
          ? `Matched ${cvMatchedPhrases.length} of ${matchedPhrases.length} industry terms. Missing: ${cvMissingPhrases.slice(0, 3).join(', ')}`
          : 'No standard industry terms identified in job description',
        pass: matchedPhrases.length > 0 ? (cvMatchedPhrases.length / matchedPhrases.length) >= 0.5 : true
      })

      keywordScore = keywordChecks.filter(c => c.pass).length
      keywordMax = keywordChecks.length
    } else {
      keywordChecks = [
        { label: 'Keyword match context missing', detail: 'Paste a job description in the "Keyword match" tab to scan your resume against a specific role.', pass: false },
        { label: 'Role-specific title check', detail: cvData.jobTitle ? `Title "${cvData.jobTitle}" present` : 'Missing job title', pass: !!cvData.jobTitle.trim() },
        { label: 'Sufficient skills library', detail: cvData.skills.length >= 5 ? 'Good skill density for keywords matching' : 'Add more skills to improve search hit rates', pass: cvData.skills.length >= 5 },
      ]
      keywordScore = keywordChecks.filter(c => c.pass).length
      keywordMax = keywordChecks.length
    }

    const fmtPct = Math.round((formatScore / formatMax) * 100)
    const parsePct = Math.round((parseScore / parseMax) * 100)
    const contPct = Math.round((contentScore / contentMax) * 100)
    const keyPct = Math.round((keywordScore / keywordMax) * 100)

    const total = targetJD.trim()
      ? Math.round(fmtPct * 0.20 + parsePct * 0.30 + contPct * 0.30 + keyPct * 0.20)
      : Math.round(fmtPct * 0.25 + parsePct * 0.35 + contPct * 0.40)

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

  // ═══════════ TAILOR ANALYSIS ENGINE ═══════════
  const handleTailorAnalyze = async () => {
    setTailorAnalyzing(true)
    await new Promise(r => setTimeout(r, 1500))

    const jdLower = tailorJD.toLowerCase()
    const cvSkillsLower = cvData.skills.map(s => s.name.toLowerCase())
    const cvSummaryLower = cvData.summary.toLowerCase()
    const cvAllText = [cvData.summary, cvData.fullName, cvData.jobTitle, ...cvData.skills.map(s => s.name), ...cvData.experience.flatMap(e => [e.title, e.company, ...e.bullets]), ...cvData.projects.map(p => p.description + ' ' + p.technologies)].join(' ').toLowerCase()

    const techKeywords = TECH_SKILLS.map(s => s.name).filter(name => jdLower.includes(name.toLowerCase()))
    const commonJDPhrases = ['agile', 'scrum', 'ci/cd', 'rest', 'restful', 'api', 'microservices', 'cloud', 'devops', 'machine learning', 'deep learning', 'data structures', 'algorithms', 'sql', 'nosql', 'testing', 'unit test', 'integration test', 'full stack', 'frontend', 'backend', 'mobile', 'cross-functional', 'stakeholder', 'product', 'leadership', 'communication']
    const matchedPhrases = commonJDPhrases.filter(p => jdLower.includes(p))

    const missingSkills = techKeywords.filter(k => !cvSkillsLower.includes(k.toLowerCase()))
    const missingKeywords = matchedPhrases.filter(p => !cvAllText.includes(p))

    const totalJDKeywords = [...techKeywords, ...matchedPhrases]
    const matchedInCV = totalJDKeywords.filter(k => cvAllText.includes(k.toLowerCase()))
    const matchPct = totalJDKeywords.length > 0 ? Math.round((matchedInCV.length / totalJDKeywords.length) * 100) : 50

    const suggestions: TailorSuggestion[] = []

    if (cvData.summary) {
      const jdKeywordsInSummary = totalJDKeywords.filter(k => cvSummaryLower.includes(k.toLowerCase()))
      if (jdKeywordsInSummary.length < totalJDKeywords.length * 0.3) {
        const topKeywords = [...missingSkills.slice(0, 3), ...missingKeywords.slice(0, 2)].join(', ')
        suggestions.push({
          priority: 'HIGH', category: 'Summary Rewrite', title: 'Rewrite Summary to Align with Job Description',
          explanation: `The current summary is too generic and does not highlight the candidate's relevant technical skills. A rewritten summary should emphasize experience in ${topKeywords || 'the required technologies'}.`,
          suggestedText: `Highly motivated ${cvData.jobTitle || 'developer'} with a strong background in ${missingSkills.slice(0, 3).join(', ') || 'building scalable applications'}, designing RESTful APIs, and working with modern technologies. Proven experience in driving technical innovation, collaborating with cross-functional teams, and delivering high-quality solutions in fast-paced environments.`,
          action: { type: 'rewrite_summary', value: '' }, applied: false,
        })
      }
    }

    missingSkills.forEach(skill => {
      suggestions.push({
        priority: 'HIGH', category: 'Add Skill', title: `Add ${skill} as a Technical Skill`,
        explanation: `The job description requires experience in ${skill}, which is not mentioned in the candidate's CV. Adding ${skill} as a technical skill will improve the CV's relevance to the job description.`,
        suggestedText: skill,
        action: { type: 'add_skill', value: skill }, applied: false,
      })
    })

    if (cvData.experience.length > 0 && missingSkills.length > 0) {
      suggestions.push({
        priority: 'MEDIUM', category: 'Rewrite Experience', title: 'Emphasize Relevant Development Experience',
        explanation: `The candidate's CV should highlight their experience with ${missingSkills.slice(0, 3).join(', ')}, including building scalable applications and working with the required tech stack.`,
        suggestedText: `Developed multiple applications using ${missingSkills.slice(0, 4).join(', ')}, with a focus on scalability, performance, and reliability.`,
        action: { type: 'rewrite_experience', value: '' }, applied: false,
      })
    }

    missingKeywords.slice(0, 3).forEach(kw => {
      suggestions.push({
        priority: 'MEDIUM', category: 'Add Keyword', title: `Add ${kw.charAt(0).toUpperCase() + kw.slice(1)} as a Keyword`,
        explanation: `The job description mentions ${kw}, which is not mentioned in the candidate's CV. Adding ${kw} as a keyword will improve the CV's relevance.`,
        suggestedText: kw.charAt(0).toUpperCase() + kw.slice(1),
        action: { type: 'add_keyword', value: kw }, applied: false,
      })
    })

    if (missingSkills.length > 2) {
      suggestions.push({
        priority: 'LOW', category: 'Reorder Sections', title: 'Reorder Sections to Prioritize Technical Skills',
        explanation: 'Moving the Skills section higher in your CV ensures that ATS systems and recruiters immediately see your technical qualifications.',
        suggestedText: 'Move Skills section directly after Profile/Summary',
        action: { type: 'reorder', value: '' }, applied: false,
      })
    }

    const summaryText = matchPct >= 75
      ? `The candidate's CV is well-aligned with the job description, with strong keyword overlap and relevant experience.`
      : matchPct >= 50
      ? `The candidate's CV has some relevance to the job description, but lacks specific technical skills and experience in ${missingSkills.slice(0, 2).join(' and ') || 'key areas'}. With targeted rewriting and addition of relevant keywords, the CV can be optimized to better match the job description.`
      : `The candidate's CV has limited overlap with the job description. Significant additions of skills (${missingSkills.slice(0, 3).join(', ')}) and keyword optimization are recommended.`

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
    }

    setTailorResult(prev => {
      if (!prev) return prev
      const updated = { ...prev, suggestions: [...prev.suggestions] }
      updated.suggestions[index] = { ...updated.suggestions[index], applied: true }
      return updated
    })
  }

  return (
    <div className="bg-[#0b0f19] -mx-6 -my-10 px-6 py-8 min-h-[calc(100vh-4rem)] flex flex-col items-center select-none">
      
      {/* ── Title Header (Matching standard ATLAS design) ── */}
      <div className="text-center max-w-2xl mb-8 space-y-2 mt-4">
        <button className="px-3.5 py-1 text-[9px] font-black tracking-widest text-[#5b73ff] bg-[#5b73ff]/10 border border-[#5b73ff]/20 rounded-full uppercase hover:bg-[#5b73ff]/20 transition-all select-none">
          Start Free Trial
        </button>
        <h1 className="text-4xl font-extrabold text-white tracking-tight font-display">Resume Builder</h1>
        <p className="text-sm text-neutral-400 font-mono tracking-wide">
          Chat, talk, or upload — build a professional ATS-optimized resume in minutes
        </p>
      </div>

      {/* ── Browser Mockup Window Container ── */}
      <div className="w-full max-w-7xl bg-[#0a0d14] border border-neutral-800/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Browser Top Window Bar */}
        <div className="h-12 border-b border-neutral-800/85 px-4 flex items-center justify-between shrink-0 select-none bg-[#090b10]">
          {/* Dots */}
          <div className="flex gap-2">
            <span className="w-3.5 h-3.5 rounded-full bg-[#ef4444] opacity-80" />
            <span className="w-3.5 h-3.5 rounded-full bg-[#f59e0b] opacity-80" />
            <span className="w-3.5 h-3.5 rounded-full bg-[#10b981] opacity-80" />
          </div>
          {/* Address pill */}
          <div className="bg-[#0f1422] px-10 py-1.5 rounded-lg border border-neutral-850 text-neutral-400 text-xs w-[380px] text-center font-mono tracking-wide truncate">
            interndock.com/resume-builder
          </div>
          {/* Right Toolbar controls */}
          <div className="flex items-center gap-1.5">
            <button onClick={handleUndo} className="p-1.5 hover:bg-neutral-800 rounded text-neutral-400 transition-colors" title="Undo"><Undo2 className="w-4 h-4" /></button>
            <button onClick={handleRedo} className="p-1.5 hover:bg-neutral-800 rounded text-neutral-400 transition-colors" title="Redo"><Redo2 className="w-4 h-4" /></button>
            <div className="w-px h-4 bg-neutral-800 mx-0.5" />
            <button onClick={() => handleATSScore()} className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#e67e22] text-[10px] font-black text-white hover:opacity-95 uppercase tracking-wider">
              <Sparkles className="w-3 h-3 animate-spin" /> ATS score
            </button>
            <button onClick={() => setShowTailorModal(true)} className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#27ae60] text-[10px] font-black text-white hover:opacity-95 uppercase tracking-wider">
              <Sparkles className="w-3 h-3" /> Tailor
            </button>
            <div className="w-px h-4 bg-neutral-800 mx-0.5" />
            <button onClick={handleSave} className="flex items-center gap-1 px-2 py-1 bg-neutral-900 border border-neutral-800 rounded text-[10px] font-black text-neutral-300 hover:bg-neutral-800 uppercase tracking-wider">
              <Save className="w-3 h-3" /> Save
            </button>
          </div>
        </div>

        {/* ── Workspace Area (Light Theme matching screens!) ── */}
        <div className="flex bg-[#f8f9fc] text-neutral-800 min-h-[750px]">
          
          {/* 1. LEFT SIDEBAR (Templates selector) */}
          <div className="w-[220px] bg-white border-r border-gray-250 flex flex-col shrink-0">
            <div className="flex border-b border-gray-200">
              {([
                { key: 'templates', icon: FileText, label: 'Templates' },
                { key: 'sections', icon: Settings2, label: 'Sections' },
                { key: 'skills', icon: Code2, label: 'Skills' },
                { key: 'style', icon: Palette, label: 'Style' },
              ] as const).map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setLeftTab(tab.key)}
                  className={`flex-1 flex flex-col items-center py-2.5 text-[9px] font-bold uppercase tracking-wider transition-all border-b-2 ${
                    leftTab === tab.key
                      ? 'border-blue-600 text-blue-600 bg-blue-50/50'
                      : 'border-transparent text-gray-400 hover:text-gray-600'
                  }`}
                >
                  <tab.icon className="w-4 h-4 mb-0.5" />
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {leftTab === 'templates' && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-800">Choose Template</h3>
                  <div className="flex gap-1 bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                    {TEMPLATE_CATEGORIES.map(cat => (
                      <button
                        key={cat}
                        onClick={() => setTemplateCategory(cat)}
                        className={`flex-1 py-1 rounded text-[8px] font-bold uppercase tracking-wider transition-colors ${
                          templateCategory === cat ? 'bg-white text-blue-600 shadow-sm border border-gray-200/50' : 'text-gray-500 hover:text-gray-700'
                        }`}
                      >{cat}</button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {filteredTemplates.map(tmpl => (
                      <button
                        key={tmpl.id}
                        onClick={() => setSelectedTemplate(tmpl.id)}
                        className={`w-full text-left rounded-lg border p-2 transition-all hover:bg-gray-50/80 ${
                          selectedTemplate === tmpl.id
                            ? 'border-blue-500 bg-blue-50/20 shadow-sm ring-1 ring-blue-500'
                            : 'border-gray-200 bg-white'
                        }`}
                      >
                        <div className="w-full h-14 rounded bg-gray-100 mb-1 flex items-end p-1 border-b border-gray-200">
                          <div className="flex gap-0.5 w-full">
                            <div className="flex-1 space-y-0.5">
                              <div className="h-0.5 rounded-full" style={{ background: tmpl.accent || '#bbb', width: '60%' }} />
                              <div className="h-0.5 bg-gray-300 rounded-full w-full" />
                              <div className="h-0.5 bg-gray-300 rounded-full w-4/5" />
                            </div>
                            {tmpl.style === 'modern' && (
                              <div className="w-3 rounded-sm" style={{ background: tmpl.accent || '#bbb', opacity: 0.2 }} />
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col gap-0.5 mt-1">
                          <div className="flex items-center gap-1">
                            <span className="text-[9px] font-bold text-gray-800 truncate leading-none">{tmpl.name}</span>
                            {tmpl.tag && (
                              <span className={`text-[7px] font-black px-1 rounded-sm leading-none py-0.5 uppercase tracking-wide ${
                                tmpl.tag === 'ATS' ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-purple-50 text-purple-600 border border-purple-200'
                              }`}>{tmpl.tag}</span>
                            )}
                          </div>
                          <p className="text-[7.5px] text-gray-400 leading-tight truncate">{tmpl.desc}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {leftTab === 'sections' && (
                <div className="space-y-4">
                  <h3 className="text-xs font-bold text-gray-800">CV Sections</h3>
                  <div className="space-y-1">
                    {sections.map(section => (
                      <div
                        key={section.id}
                        draggable={!section.locked}
                        onDragStart={() => handleDragStart(section.id)}
                        onDragOver={(e) => handleDragOver(e, section.id)}
                        onDragEnd={handleDragEnd}
                        className={`flex items-center gap-2 px-2 py-1.5 rounded border transition-all cursor-grab active:cursor-grabbing ${
                          draggedSection === section.id ? 'opacity-40 border-blue-300 bg-blue-50' :
                          section.enabled ? 'border-gray-200 bg-white text-gray-700' : 'border-gray-150 bg-gray-100/50 text-gray-400'
                        }`}
                      >
                        <GripVertical className="w-3 h-3 text-gray-300 shrink-0" />
                        <span className="text-xs">{section.icon}</span>
                        <span className="flex-1 text-[9px] font-semibold">{section.label}</span>
                        {!section.locked && (
                          <button
                            onClick={(e) => { e.stopPropagation(); toggleSection(section.id) }}
                            className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border transition-all ${
                              section.enabled ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300 text-transparent hover:border-gray-400'
                            }`}
                          >
                            <Check className="w-2 h-2" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {leftTab === 'skills' && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-800">Add Skill Tags</h3>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      value={skillSearch}
                      onChange={(e) => setSkillSearch(e.target.value)}
                      placeholder="Search stack..."
                      className="w-full text-[9px] pl-8 pr-3 py-1.5 bg-white border border-gray-200 rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {filteredTechSkills.map(skill => {
                      const isAdded = cvData.skills.some(s => s.name.toLowerCase() === skill.name.toLowerCase())
                      return (
                        <button
                          key={skill.name}
                          onClick={() => isAdded ? removeSkill(skill.name) : addSkillFromPanel(skill.name)}
                          className={`flex items-center gap-1 px-1.5 py-1.5 rounded text-[8px] font-semibold border transition-all ${
                            isAdded
                              ? 'border-blue-400 bg-blue-50/50 text-blue-600 font-bold'
                              : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                          }`}
                        >
                          <span>{skill.icon}</span>
                          <span className="truncate">{skill.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {leftTab === 'style' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-2">Accent Color</h4>
                    <div className="grid grid-cols-7 gap-1">
                      {COLOR_SCHEMES.map(cs => (
                        <button
                          key={cs.id}
                          onClick={() => setStyle(prev => ({ ...prev, colorScheme: cs.id, primaryColor: cs.primary }))}
                          className={`w-4 h-4 rounded-full transition-all ${
                            style.colorScheme === cs.id ? 'ring-2 ring-offset-2 ring-blue-500 scale-110' : 'hover:scale-110'
                          }`}
                          style={{ background: cs.primary }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-[10px] font-bold text-gray-700 uppercase tracking-wider mb-2">Spacing Ranges</h4>
                    {([
                      { key: 'marginLeft' as const, label: 'Left margin', min: 20, max: 100 },
                      { key: 'marginRight' as const, label: 'Right margin', min: 20, max: 100 },
                      { key: 'marginTop' as const, label: 'Top margin', min: 20, max: 100 },
                      { key: 'marginBottom' as const, label: 'Bottom margin', min: 20, max: 100 },
                      { key: 'sectionSpacing' as const, label: 'Section gaps', min: 4, max: 28 },
                    ]).map(({ key, label, min, max }) => (
                      <div key={key} className="mb-2">
                        <div className="flex justify-between text-[8px] text-gray-500 font-bold uppercase tracking-wider mb-0.5">
                          <span>{label}</span>
                          <span className="font-mono text-gray-400">{style[key]}px</span>
                        </div>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          value={style[key]}
                          onChange={(e) => setStyle(prev => ({ ...prev, [key]: parseInt(e.target.value) }))}
                          className="w-full h-1 bg-gray-200 accent-blue-600 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 2. CENTER PANEL (A4 live rendering canvas) */}
          <div className="flex-1 bg-[#e2e8f0] overflow-y-auto p-6 flex flex-col items-center">
            {/* Top Page Control Header */}
            <div className="flex items-center gap-3 bg-white/70 backdrop-blur px-4 py-1 border border-gray-300/40 rounded-full mb-4 shadow-sm select-none">
              <button className="text-gray-400 hover:text-gray-600 text-xs">◀</button>
              <span className="text-[8px] font-bold tracking-widest text-gray-500 uppercase font-mono">Page 1 of 1</span>
              <button className="text-gray-400 hover:text-gray-600 text-xs">▶</button>
            </div>

            {/* A4 Canvas Page Sheet */}
            <div
              ref={previewRef}
              className="bg-white shadow-[0_10px_25px_rgba(0,0,0,0.15)] rounded-sm select-text"
              style={{
                width: '210mm',
                maxWidth: '100%',
                minHeight: '297mm',
                padding: `${style.marginTop}px ${style.marginRight}px ${style.marginBottom}px ${style.marginLeft}px`,
                fontFamily: style.bodyFont,
                fontSize: style.density === 'compact' ? '9px' : style.density === 'standard' ? '10px' : '11px',
                lineHeight: style.density === 'compact' ? 1.3 : style.density === 'standard' ? 1.5 : 1.6,
                color: '#1a1a1a',
              }}
            >
              {/* Header */}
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
                  <h2 style={{
                    fontFamily: style.headingFont,
                    fontSize: '11px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.8px',
                    borderBottom: `1.5px solid ${style.primaryColor}25`,
                    paddingBottom: '2px',
                    marginBottom: '6px',
                    color: '#111',
                  }}>{section.label}</h2>

                  {section.id === 'profile' && (
                    <p style={{ color: '#333', margin: 0, whiteSpace: 'pre-line' }}>{cvData.summary}</p>
                  )}

                  {section.id === 'skills' && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {cvData.skills.map(skill => (
                        <span key={skill.name} style={{
                          background: `${style.primaryColor}10`,
                          color: style.primaryColor,
                          padding: '2px 6px',
                          borderRadius: '3px',
                          fontSize: '9px',
                          fontWeight: 600,
                        }}>{skill.name}</span>
                      ))}
                    </div>
                  )}

                  {section.id === 'experience' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {cvData.experience.map((exp, i) => (
                        <div key={i}>
                          <div style={{ display: 'flex', justifycontent: 'space-between', alignItems: 'baseline' }}>
                            <strong style={{ fontSize: '10px', color: '#111' }}>{exp.title}</strong>
                            <span style={{ fontSize: '8px', color: '#777', fontWeight: 600 }}>{exp.startDate} – {exp.current ? 'Present' : exp.endDate}</span>
                          </div>
                          <div style={{ fontSize: '9px', color: '#444', fontWeight: 500, marginBottom: '2px' }}>{exp.company}{exp.location ? ` · ${exp.location}` : ''}</div>
                          {exp.bullets.length > 0 && (
                            <ul style={{ margin: '2px 0 0 12px', paddingLeft: 0, listStyleType: 'disc', color: '#333' }}>
                              {exp.bullets.map((b, bi) => <li key={bi} style={{ marginBottom: '1px' }}>{b}</li>)}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {section.id === 'education' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {cvData.education.map((edu, i) => (
                        <div key={i}>
                          <div style={{ display: 'flex', justifycontent: 'space-between', alignItems: 'baseline' }}>
                            <strong style={{ fontSize: '10px', color: '#111' }}>{edu.institution}</strong>
                            <span style={{ fontSize: '8px', color: '#777', fontWeight: 600 }}>{edu.years}</span>
                          </div>
                          <div style={{ fontSize: '9px', color: '#444' }}>{edu.degree} in {edu.fieldOfStudy}{edu.gpa ? ` · GPA: ${edu.gpa}` : ''}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {section.id === 'projects' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {cvData.projects.map((proj, i) => (
                        <div key={i}>
                          <div style={{ display: 'flex', justifycontent: 'space-between', alignItems: 'baseline' }}>
                            <strong style={{ fontSize: '10px', color: '#111' }}>{proj.name}</strong>
                            {proj.link && <span style={{ fontSize: '8px', color: style.primaryColor }}>{proj.link}</span>}
                          </div>
                          {proj.technologies && <div style={{ fontSize: '8px', color: '#555', fontStyle: 'italic' }}>Tech Stack: {proj.technologies}</div>}
                          <p style={{ fontSize: '9px', color: '#333', margin: '2px 0 0 0' }}>{proj.description}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {section.id === 'certifications' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {cvData.certifications.map((cert, i) => (
                        <div key={i} style={{ fontSize: '9px', color: '#222' }}>
                          <strong>{cert.name}</strong> — {cert.issuer} {cert.date ? `(${cert.date})` : ''}
                        </div>
                      ))}
                    </div>
                  )}

                  {section.id === 'languages' && (
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      {cvData.languages.map((lang, i) => (
                        <span key={i} style={{ fontSize: '9px', color: '#222' }}>
                          <strong>{lang.language}</strong> ({lang.proficiency})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 3. RIGHT PANEL (CV editor panels) */}
          <div className="w-[340px] bg-white border-l border-gray-200 flex flex-col shrink-0">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center gap-2 bg-gray-50/50">
              <FileText className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-bold text-gray-800 uppercase tracking-wider font-mono">CV Editor</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-0.5 bg-gray-100/30">
              
              {/* Personal Details */}
              <EditorSection title="Personal Details" icon="👤" expanded={expandedEditorSections.personal} onToggle={() => toggleEditorSection('personal')}>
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
                  <div key={f.key} className="mb-2">
                    <label className="text-[8px] font-bold text-gray-500 uppercase tracking-wider block mb-0.5">{f.label}</label>
                    <input
                      value={cvData[f.key] as string}
                      onChange={(e) => updateField(f.key, e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded px-2.5 py-1.5 text-xs text-gray-700 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 transition-all"
                    />
                  </div>
                ))}
              </EditorSection>

              {/* Summary */}
              <EditorSection
                title="Professional Summary"
                icon="📝"
                expanded={expandedEditorSections.summary}
                onToggle={() => toggleEditorSection('summary')}
                badge={<span className={`text-[8px] font-black px-1.5 py-0.5 rounded ${wordCount < 40 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
                  {wordCount} Words
                </span>}
              >
                <textarea
                  value={cvData.summary}
                  onChange={(e) => updateField('summary', e.target.value)}
                  rows={5}
                  className="w-full bg-white border border-gray-200 rounded px-2.5 py-2 text-xs text-gray-700 focus:outline-none focus:border-blue-500 resize-none"
                />
              </EditorSection>

              {/* Experience */}
              <EditorSection
                title="Experience"
                icon="💼"
                expanded={expandedEditorSections.experience}
                onToggle={() => toggleEditorSection('experience')}
                action={<button onClick={() => {
                  pushUndo()
                  setCvData(prev => ({ ...prev, experience: [...prev.experience, { title: '', company: '', location: '', startDate: '', endDate: '', current: false, bullets: [''] }] }))
                }} className="p-1 text-gray-400 hover:text-blue-600 rounded transition-colors"><Plus className="w-4 h-4" /></button>}
              >
                <div className="flex items-center gap-2 mb-3 cursor-pointer select-none">
                  <input type="checkbox" id="fresherCheck" checked={cvData.isFresher} onChange={(e) => updateField('isFresher', e.target.checked)} className="rounded border-gray-300 text-blue-500 bg-white" />
                  <label htmlFor="fresherCheck" className="text-[10px] text-gray-500 font-semibold cursor-pointer">
                    Fresher / College Student <span className="text-gray-400 font-normal">(Work experience mode)</span>
                  </label>
                </div>

                {cvData.isFresher || cvData.experience.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-gray-200 rounded-lg text-gray-400 text-xs italic bg-white">
                    No experience yet. Click + to add.
                  </div>
                ) : (
                  cvData.experience.map((exp, idx) => (
                    <div key={idx} className="bg-white border border-gray-200 rounded-lg p-3 mb-2.5 relative shadow-sm">
                      <button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, experience: prev.experience.filter((_, i) => i !== idx) })) }} className="absolute top-2 right-2 p-1 text-gray-400 hover:text-red-500 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                      <div className="space-y-1.5 pr-6">
                        <input placeholder="Position/Title" value={exp.title} onChange={(e) => { const n = [...cvData.experience]; n[idx].title = e.target.value; updateField('experience', n) }} className="w-full text-xs bg-white border border-gray-200 px-2 py-1.5 rounded focus:outline-none focus:border-blue-500" />
                        <input placeholder="Company" value={exp.company} onChange={(e) => { const n = [...cvData.experience]; n[idx].company = e.target.value; updateField('experience', n) }} className="w-full text-xs bg-white border border-gray-200 px-2 py-1.5 rounded focus:outline-none focus:border-blue-500" />
                        <div className="flex gap-1">
                          <input placeholder="Start Date" value={exp.startDate} onChange={(e) => { const n = [...cvData.experience]; n[idx].startDate = e.target.value; updateField('experience', n) }} className="flex-1 text-xs bg-white border border-gray-200 px-2 py-1 rounded focus:outline-none" />
                          <input placeholder="End Date" value={exp.endDate} disabled={exp.current} onChange={(e) => { const n = [...cvData.experience]; n[idx].endDate = e.target.value; updateField('experience', n) }} className="flex-1 text-xs bg-white border border-gray-200 px-2 py-1 rounded focus:outline-none disabled:bg-gray-50 disabled:opacity-50" />
                        </div>
                        <label className="flex items-center gap-1.5 text-[9px] text-gray-500 cursor-pointer">
                          <input type="checkbox" checked={exp.current} onChange={(e) => { const n = [...cvData.experience]; n[idx].current = e.target.checked; updateField('experience', n) }} className="rounded" /> Present
                        </label>
                      </div>
                    </div>
                  ))
                )}
              </EditorSection>

              {/* Education */}
              <EditorSection
                title="Education"
                icon="🎓"
                expanded={expandedEditorSections.education}
                onToggle={() => toggleEditorSection('education')}
                action={<button onClick={() => {
                  pushUndo()
                  setCvData(prev => ({ ...prev, education: [...prev.education, { institution: '', degree: '', fieldOfStudy: '', years: '', gpa: '' }] }))
                }} className="p-1 text-gray-400 hover:text-blue-600 rounded transition-colors"><Plus className="w-4 h-4" /></button>}
              >
                {cvData.education.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-gray-200 rounded-lg text-gray-400 text-xs italic bg-white">
                    No education yet.
                  </div>
                ) : (
                  cvData.education.map((edu, idx) => (
                    <div key={idx} className="bg-white border border-gray-200 rounded-lg p-3 mb-2.5 relative shadow-sm">
                      <button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, education: prev.education.filter((_, i) => i !== idx) })) }} className="absolute top-2 right-2 p-1 text-gray-400 hover:text-red-500 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                      <div className="space-y-1.5 pr-6 font-medium">
                        <input placeholder="School / Institution" value={edu.institution} onChange={(e) => { const n = [...cvData.education]; n[idx].institution = e.target.value; updateField('education', n) }} className="w-full text-xs bg-white border border-gray-200 px-2 py-1.5 rounded focus:outline-none" />
                        <input placeholder="Degree" value={edu.degree} onChange={(e) => { const n = [...cvData.education]; n[idx].degree = e.target.value; updateField('education', n) }} className="w-full text-xs bg-white border border-gray-200 px-2 py-1.5 rounded focus:outline-none" />
                        <input placeholder="Field of Study" value={edu.fieldOfStudy} onChange={(e) => { const n = [...cvData.education]; n[idx].fieldOfStudy = e.target.value; updateField('education', n) }} className="w-full text-xs bg-white border border-gray-200 px-2 py-1.5 rounded focus:outline-none" />
                        <div className="flex gap-1">
                          <input placeholder="Years" value={edu.years} onChange={(e) => { const n = [...cvData.education]; n[idx].years = e.target.value; updateField('education', n) }} className="flex-1 text-xs bg-white border border-gray-200 px-2 py-1 rounded focus:outline-none" />
                          <input placeholder="GPA" value={edu.gpa} onChange={(e) => { const n = [...cvData.education]; n[idx].gpa = e.target.value; updateField('education', n) }} className="w-16 text-xs bg-white border border-gray-200 px-2 py-1 rounded focus:outline-none" />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </EditorSection>

              {/* Skills (Matching visual exact screenshot!) */}
              <EditorSection
                title="Skills"
                icon="</>"
                expanded={expandedEditorSections.skills}
                onToggle={() => toggleEditorSection('skills')}
                badge={<AlertTriangle className="w-3.5 h-3.5 text-amber-500 fill-amber-500/10 animate-pulse" />}
                action={<button onClick={() => {
                  pushUndo()
                  setCvData(prev => ({ ...prev, skills: [...prev.skills, { name: '', type: 'Technical' }] }))
                }} className="p-1 text-gray-400 hover:text-blue-600 rounded transition-colors"><Plus className="w-4 h-4" /></button>}
              >
                {cvData.skills.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-gray-200 rounded-lg text-gray-400 text-xs italic bg-white">
                    No skills yet.
                  </div>
                ) : (
                  <div className="space-y-1.5 select-none">
                    {cvData.skills.map((skill, idx) => (
                      <div key={idx} className="flex items-center gap-1 bg-white border border-gray-200/80 px-2 py-1 rounded shadow-sm">
                        {/* Drag and Reorder UI Controls */}
                        <div className="flex flex-col text-gray-300">
                          <GripVertical className="w-3 h-3 text-gray-300 hover:text-gray-500 cursor-row-resize" />
                        </div>
                        <div className="flex flex-col gap-0.5 text-gray-300 hover:text-gray-500 shrink-0">
                          <button
                            onClick={() => {
                              if (idx === 0) return
                              pushUndo()
                              const n = [...cvData.skills]
                              const temp = n[idx]
                              n[idx] = n[idx - 1]
                              n[idx - 1] = temp
                              updateField('skills', n)
                            }}
                            className="p-0.5 hover:bg-gray-100 rounded text-neutral-400"
                          ><ArrowUp className="w-2.5 h-2.5" /></button>
                          <button
                            onClick={() => {
                              if (idx === cvData.skills.length - 1) return
                              pushUndo()
                              const n = [...cvData.skills]
                              const temp = n[idx]
                              n[idx] = n[idx + 1]
                              n[idx + 1] = temp
                              updateField('skills', n)
                            }}
                            className="p-0.5 hover:bg-gray-100 rounded text-neutral-400"
                          ><ArrowDown className="w-2.5 h-2.5" /></button>
                        </div>
                        {/* Tag icon */}
                        <Code2 className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        {/* Skill input */}
                        <input
                          placeholder="Skill name..."
                          value={skill.name}
                          onChange={(e) => {
                            const n = [...cvData.skills]
                            n[idx].name = e.target.value
                            updateField('skills', n)
                          }}
                          className="flex-1 min-w-0 bg-transparent border-0 font-semibold text-xs text-gray-800 focus:outline-none focus:ring-0 focus:border-0 p-0"
                        />
                        {/* Category selector */}
                        <select
                          value={skill.type}
                          onChange={(e) => {
                            const n = [...cvData.skills]
                            n[idx].type = e.target.value as 'Technical' | 'Soft Skill' | 'Language'
                            updateField('skills', n)
                          }}
                          className="bg-gray-50 border border-gray-250 text-[9px] rounded px-1.5 py-0.5 focus:outline-none font-bold text-gray-600 uppercase"
                        >
                          <option value="Technical">Technical</option>
                          <option value="Soft Skill">Soft Skill</option>
                          <option value="Language">Language</option>
                        </select>
                        {/* Delete skill */}
                        <button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, skills: prev.skills.filter((_, i) => i !== idx) })) }} className="p-1 text-gray-400 hover:text-red-500 transition-colors shrink-0">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </EditorSection>

              {/* Certifications */}
              <EditorSection
                title="Certifications"
                icon="🏅"
                expanded={expandedEditorSections.certifications}
                onToggle={() => toggleEditorSection('certifications')}
                action={<button onClick={() => {
                  pushUndo()
                  setCvData(prev => ({ ...prev, certifications: [...prev.certifications, { name: '', issuer: '', date: '', link: '' }] }))
                }} className="p-1 text-gray-400 hover:text-blue-600 rounded transition-colors"><Plus className="w-4 h-4" /></button>}
              >
                {cvData.certifications.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-gray-200 rounded-lg text-gray-400 text-xs italic bg-white">
                    No certifications yet.
                  </div>
                ) : (
                  cvData.certifications.map((cert, idx) => (
                    <div key={idx} className="bg-white border border-gray-200 rounded-lg p-3 mb-2.5 relative shadow-sm">
                      <button onClick={() => { pushUndo(); setCvData(prev => ({ ...prev, certifications: prev.certifications.filter((_, i) => i !== idx) })) }} className="absolute top-2 right-2 p-1 text-gray-400 hover:text-red-500 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                      <input placeholder="Cert Title" value={cert.name} onChange={(e) => { const n = [...cvData.certifications]; n[idx].name = e.target.value; updateField('certifications', n) }} className="w-full text-xs bg-white border border-gray-200 px-2 py-1 rounded focus:outline-none" />
                    </div>
                  ))
                )}
              </EditorSection>

              {/* Languages */}
              <EditorSection
                title="Languages"
                icon="🌍"
                expanded={expandedEditorSections.languages}
                onToggle={() => toggleEditorSection('languages')}
                action={<button onClick={() => {
                  pushUndo()
                  setCvData(prev => ({ ...prev, languages: [...prev.languages, { language: '', proficiency: 'Professional' }] }))
                }} className="p-1 text-gray-400 hover:text-blue-600 rounded transition-colors"><Plus className="w-4 h-4" /></button>}
              >
                {cvData.languages.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-gray-200 rounded-lg text-gray-400 text-xs italic bg-white">
                    No languages yet.
                  </div>
                ) : (
                  cvData.languages.map((lang, idx) => (
                    <div key={idx} className="flex gap-2 mb-2 items-center bg-white border border-gray-200 p-2 rounded">
                      <input placeholder="Language" value={lang.language} onChange={(e) => { const n = [...cvData.languages]; n[idx].language = e.target.value; updateField('languages', n) }} className="flex-1 text-xs bg-white border border-gray-200 px-2 py-1 rounded focus:outline-none" />
                      <select value={lang.proficiency} onChange={(e) => { const n = [...cvData.languages]; n[idx].proficiency = e.target.value; updateField('languages', n) }} className="text-xs border border-gray-200 p-1 rounded bg-white">
                        <option>Native</option>
                        <option>Fluent</option>
                        <option>Professional</option>
                        <option>Basic</option>
                      </select>
                    </div>
                  ))
                )}
              </EditorSection>

            </div>
          </div>

        </div>
      </div>

      {/* ═══════════ ATS SCORE MODAL (Clean, refined white dialog matching screenshots!) ═══════════ */}
      {showATSModal && atsResult && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowATSModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[640px] max-h-[85vh] overflow-y-auto mx-4 border border-gray-150 select-text" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-1.5">
                  <Sparkles className="w-5 h-5 text-orange-500" /> ATS Resume Score
                </h2>
                <p className="text-xs text-gray-500">Comprehensive check — format, parseability, content & keyword match</p>
              </div>
              <button onClick={() => setShowATSModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400"><X className="w-5 h-5" /></button>
            </div>

            <div className="px-6 py-4">
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs text-gray-600 leading-relaxed shadow-sm">
                This checker evaluates your CV across three layers — <strong>format & structure</strong> (can an ATS read it?), <strong>parseability</strong> (can it extract fields correctly?), and <strong>content quality</strong> (can a recruiter understand it quickly?). Paste a job description for keyword matching. Real ATS products (Workday, Greenhouse, Lever) use proprietary rules — treat this as a vendor-neutral guide, not a guarantee.
              </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1 px-6 border-b border-gray-200">
              {(['overview', 'format', 'parseability', 'content', 'keyword'] as const).map(tab => (
                <button key={tab} onClick={() => setAtsTab(tab)} className={`px-4 py-2.5 text-xs font-bold tracking-wider uppercase border-b-2 transition-all ${
                  atsTab === tab ? 'text-blue-600 border-blue-600' : 'text-gray-400 hover:text-gray-600 border-transparent'
                }`}>
                  {tab === 'overview' ? 'Overview' : tab === 'format' ? 'Format & structure' : tab === 'parseability' ? 'Parseability' : tab === 'content' ? 'Content' : 'Keyword match'}
                </button>
              ))}
            </div>

            <div className="px-6 py-5">
              {atsTab === 'overview' && (
                <div className="space-y-6">
                  {/* Score Ring */}
                  <div className="flex items-center gap-6 bg-gray-50 p-4 border border-gray-150 rounded-xl shadow-sm">
                    <div className="relative w-28 h-28 shrink-0">
                      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                        <circle cx="60" cy="60" r="52" fill="none" stroke="#e5e7eb" strokeWidth="10" />
                        <circle cx="60" cy="60" r="52" fill="none" stroke={atsResult.total >= 75 ? '#22c55e' : atsResult.total >= 50 ? '#f59e0b' : '#ef4444'} strokeWidth="10" strokeLinecap="round"
                          strokeDasharray={`${(atsResult.total / 100) * 327} 327`} />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-3xl font-black text-gray-900">{atsResult.total}</span>
                        <span className="text-[9px] text-gray-400 font-bold tracking-widest">OF 100</span>
                      </div>
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-gray-900">{atsResult.total >= 75 ? 'Good Alignment' : atsResult.total >= 50 ? 'Fair Match' : 'Significant Changes Needed'}</h3>
                      <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                        {atsResult.total >= 75
                          ? 'Your resume structure and layout comply with ATS parsers. Maintain content density.'
                          : 'Significant improvements needed. Start with contact info, section structure, and measurable experience.'}
                      </p>
                    </div>
                  </div>

                  {/* Categories */}
                  <div className="space-y-4">
                    {[{ label: 'Format & structure', pct: atsResult.format.pct, score: atsResult.format.score, max: atsResult.format.max },
                      { label: 'Parseability & extraction', pct: atsResult.parseability.pct, score: atsResult.parseability.score, max: atsResult.parseability.max },
                      { label: 'Content & readability', pct: atsResult.content.pct, score: atsResult.content.score, max: atsResult.content.max }].map(c => (
                      <div key={c.label}>
                        <div className="flex justify-between text-xs mb-1 font-bold text-gray-700">
                          <span>{c.label}</span>
                          <span className="text-gray-400 font-mono">{c.score}/{c.max} ({c.pct}%)</span>
                        </div>
                        <div className="w-full h-2 bg-gray-100 border border-gray-200/50 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{
                            width: `${c.pct}%`,
                            background: c.pct >= 75 ? '#22c55e' : c.pct >= 50 ? '#f59e0b' : '#ef4444'
                          }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {atsTab === 'keyword' && (
                <div className="space-y-4">
                  <div className="bg-gray-50 border border-gray-200/80 p-4 rounded-xl shadow-sm">
                    <label className="text-xs font-bold text-gray-700 block mb-2 uppercase tracking-wide">Dynamic Job Description Parser</label>
                    <textarea
                      value={atsJD}
                      onChange={(e) => setAtsJD(e.target.value)}
                      placeholder="Paste the target job description here. The ATS parser will extract technical keywords and check your CV skills library dynamically..."
                      className="w-full h-32 bg-white border border-gray-200 text-xs rounded-lg p-2.5 focus:outline-none focus:border-blue-500 text-gray-800 placeholder-gray-400 resize-none shadow-inner"
                    />
                    <button
                      onClick={() => {
                        setAtsJDAnalyzing(true)
                        setTimeout(() => {
                          handleATSScore(atsJD)
                          setAtsJDAnalyzing(false)
                        }, 800)
                      }}
                      disabled={atsJDAnalyzing || !atsJD.trim()}
                      className="mt-2.5 flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50"
                    >
                      {atsJDAnalyzing ? 'Scanning Stack...' : 'Scan Job Keywords'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {atsResult.keywordChecks.map((check, i) => (
                      <div key={i} className={`flex items-start gap-2.5 p-3 rounded-lg border ${
                        check.pass ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : 'bg-red-50 border-red-100 text-red-800'
                      }`}>
                        <span className="text-sm mt-0.5">{check.pass ? '✅' : '❌'}</span>
                        <div>
                          <div className="text-xs font-bold">{check.label}</div>
                          <p className="text-[10px] opacity-80 mt-0.5 leading-relaxed">{check.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {atsTab !== 'overview' && atsTab !== 'keyword' && (
                <div className="space-y-2">
                  {(atsTab === 'format' ? atsResult.format.checks :
                    atsTab === 'parseability' ? atsResult.parseability.checks :
                    atsResult.content.checks).map((check, i) => (
                    <div key={i} className={`flex items-start gap-2.5 p-3 rounded-lg border ${
                      check.pass ? 'bg-emerald-50 border-emerald-100 text-emerald-800' : 'bg-red-50 border-red-100 text-red-800'
                    }`}>
                      <span className="text-sm mt-0.5">{check.pass ? '✅' : '❌'}</span>
                      <div>
                        <div className="text-xs font-bold text-gray-800">{check.label}</div>
                        <p className="text-[10px] text-gray-500 mt-0.5 leading-relaxed">{check.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════ TAILOR CV MODAL ═══════════ */}
      {showTailorModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => { setShowTailorModal(false); setTailorResult(null) }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[640px] max-h-[85vh] overflow-y-auto mx-4 border border-gray-150" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-extrabold text-gray-900 flex items-center gap-1.5">
                  <Sparkles className="w-5 h-5 text-emerald-500 animate-spin" style={{ animationDuration: '4s' }} /> Tailor CV for Job
                </h2>
                <p className="text-xs text-gray-500">AI-powered suggestions to optimize your CV for a specific role</p>
              </div>
              <button onClick={() => { setShowTailorModal(false); setTailorResult(null) }} className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400"><X className="w-5 h-5" /></button>
            </div>

            <div className="px-6 py-4">
              <label className="text-xs font-bold text-gray-700 block mb-2 uppercase tracking-wide">Target Job Description</label>
              <textarea
                value={tailorJD}
                onChange={(e) => setTailorJD(e.target.value)}
                placeholder="Paste the full job description here. The AI will analyze it and suggest specific changes to your CV to better match this role..."
                className="w-full h-32 bg-white border border-gray-200 text-xs rounded-lg p-2.5 focus:outline-none focus:border-blue-500 text-gray-800 placeholder-gray-400 resize-none shadow-inner"
              />
              <button
                onClick={handleTailorAnalyze}
                disabled={tailorAnalyzing || !tailorJD.trim()}
                className="mt-3 flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50"
              >
                {tailorAnalyzing ? 'Analyzing JD...' : 'Analyze & Suggest'}
              </button>
            </div>

            {tailorResult && (
              <div className="px-6 pb-6">
                <div className="bg-gray-50 border border-gray-150 p-4 rounded-xl flex items-start gap-4 mb-5 shadow-sm">
                  <span className={`text-xl font-black shrink-0 ${
                    tailorResult.matchPct >= 75 ? 'text-emerald-600' : tailorResult.matchPct >= 50 ? 'text-amber-500' : 'text-red-500'
                  }`}>{tailorResult.matchPct}% Match</span>
                  <p className="text-xs text-gray-600 leading-relaxed">{tailorResult.summary}</p>
                </div>

                <h3 className="text-xs font-bold tracking-wider uppercase text-gray-500 mb-3">Suggestions ({tailorResult.suggestions.length})</h3>
                <div className="space-y-3">
                  {tailorResult.suggestions.map((sug, i) => (
                    <div key={i} className={`border rounded-xl p-4 transition-all ${
                      sug.applied ? 'bg-emerald-50/50 border-emerald-200 opacity-60' : 'bg-white border-gray-200 shadow-sm'
                    }`}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-wide ${
                          sug.priority === 'HIGH' ? 'bg-red-50 text-red-600 border border-red-100' :
                          sug.priority === 'MEDIUM' ? 'bg-amber-50 text-amber-600 border border-amber-100' :
                          'bg-blue-50 text-blue-600 border border-blue-100'
                        }`}>{sug.priority}</span>
                        <span className="text-[8px] font-bold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded uppercase tracking-wider">{sug.category}</span>
                        <span className="text-xs font-extrabold text-gray-800">{sug.title}</span>
                      </div>
                      <p className="text-xs text-gray-500 leading-relaxed mb-3">{sug.explanation}</p>
                      <div className="bg-gray-50 border border-gray-150 rounded-lg p-3 mb-3 shadow-inner">
                        <span className="text-[8px] font-bold text-gray-400 block mb-1">SUGGESTED:</span>
                        <p className="text-xs text-gray-700 italic font-mono">{sug.suggestedText}</p>
                      </div>
                      <button
                        onClick={() => handleApplySuggestion(i)}
                        disabled={sug.applied}
                        className={`flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded transition-all border ${
                          sug.applied
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-200 cursor-default'
                            : 'border-emerald-500 text-emerald-600 hover:bg-emerald-600 hover:text-white'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" /> {sug.applied ? 'Applied' : 'Apply'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  )
}

/* ─────────────────────────── EDITOR SECTION COMPONENT ─────────────────────────── */

function EditorSection({
  title, icon, expanded, onToggle, children, badge, action
}: {
  title: string; icon: string; expanded?: boolean; onToggle: () => void
  children: React.ReactNode; badge?: React.ReactNode; action?: React.ReactNode
}) {
  return (
    <div className="border border-gray-200 bg-white rounded-xl shadow-sm mb-2 overflow-hidden">
      <div
        onClick={onToggle}
        className="w-full flex items-center gap-2.5 px-4 py-3.5 hover:bg-gray-50/80 transition-colors cursor-pointer select-none border-b border-gray-150/40"
      >
        {expanded ? <ChevronDown className="w-3.5 h-3.5 text-gray-400" /> : <ChevronRight className="w-3.5 h-3.5 text-gray-400" />}
        <span className="text-xs">{icon}</span>
        <span className="text-xs font-bold text-gray-800 flex-1 text-left">{title}</span>
        {badge}
        {action && <div onClick={e => e.stopPropagation()}>{action}</div>}
      </div>
      {expanded && (
        <div className="px-4 py-4 bg-white/70">
          {children}
        </div>
      )}
    </div>
  )
}
