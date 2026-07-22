// Resume Template Renderers — Content-Adaptive
// Templates intelligently render ALL available sections and never leave blank space.
// All styles are inline for PDF export compatibility.

import React from 'react'

/* ─── Types ─── */
interface SkillItem { name: string; type: 'Technical' | 'Soft Skill' | 'Language' }
interface ExperienceItem { title: string; company: string; location: string; startDate: string; endDate: string; current: boolean; bullets: string[] }
interface EducationItem { institution: string; degree: string; fieldOfStudy: string; years: string; gpa: string }
interface ProjectItem { name: string; description: string; technologies: string; link: string }
interface CertItem { name: string; issuer: string; date: string; link: string }
interface LangItem { language: string; proficiency: string }
interface RefItem { name: string; title: string; company: string; email: string; phone: string }

interface CVData {
  fullName: string; jobTitle: string; email: string; phone: string; location: string
  website: string; linkedin: string; github: string; summary: string
  experience: ExperienceItem[]; education: EducationItem[]; skills: SkillItem[]
  projects: ProjectItem[]; certifications: CertItem[]; languages: LangItem[]
  references: RefItem[]; isFresher: boolean
}

interface StyleConfig {
  colorScheme: string; primaryColor: string; fontPairing: string
  headingFont: string; bodyFont: string; density: 'compact' | 'standard' | 'comfortable'
  marginLeft: number; marginRight: number; marginTop: number; marginBottom: number
  sectionSpacing: number
}

interface SectionConfig { id: string; label: string; icon: string; enabled: boolean; locked?: boolean }
interface TemplateProps { cvData: CVData; style: StyleConfig; sections: SectionConfig[] }

/* ─── Shared Helpers ─── */
const ci = (cv: CVData) => [cv.email, cv.phone, cv.location, cv.linkedin, cv.github, cv.website].filter(Boolean)
const has = (arr: unknown[]) => arr.length > 0

// Reusable section renderers — every template calls these so ALL content always shows
function renderExperience(cv: CVData, accent: string, hf?: string) {
  if (!has(cv.experience)) return null
  return cv.experience.map((exp, i) => (
    <div key={i} style={{ marginBottom: '10px', pageBreakInside: 'avoid', breakInside: 'avoid' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <strong style={{ fontSize: '10.5px', color: '#111', fontFamily: hf }}>{exp.title}</strong>
        <span style={{ fontSize: '8.5px', color: '#666', fontWeight: 600, whiteSpace: 'nowrap' }}>{exp.startDate} – {exp.current ? 'Present' : exp.endDate}</span>
      </div>
      <div style={{ fontSize: '9.5px', color: accent, fontWeight: 500 }}>{exp.company}{exp.location ? ` · ${exp.location}` : ''}</div>
      {exp.bullets.filter(b => b.trim()).length > 0 && (
        <ul style={{ margin: '3px 0 0 14px', paddingLeft: 0, listStyleType: 'disc', fontSize: '9.5px', color: '#333' }}>
          {exp.bullets.filter(b => b.trim()).map((b, bi) => <li key={bi} style={{ marginBottom: '1px' }}>{b}</li>)}
        </ul>
      )}
    </div>
  ))
}

function renderEducation(cv: CVData) {
  if (!has(cv.education)) return null
  return cv.education.map((edu, i) => (
    <div key={i} style={{ marginBottom: '6px', pageBreakInside: 'avoid', breakInside: 'avoid' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <strong style={{ fontSize: '10px', color: '#111' }}>{edu.degree}{edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}</strong>
        <span style={{ fontSize: '8.5px', color: '#666', fontWeight: 600 }}>{edu.years}</span>
      </div>
      <div style={{ fontSize: '9.5px', color: '#444' }}>{edu.institution}{edu.gpa ? ` · GPA: ${edu.gpa}` : ''}</div>
    </div>
  ))
}

function renderSkillTags(cv: CVData, accent: string) {
  if (!has(cv.skills)) return null
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
      {cv.skills.map((s, i) => (
        <span key={i} style={{ background: `${accent}15`, color: accent, padding: '2px 8px', borderRadius: '3px', fontSize: '9px', fontWeight: 600, border: `1px solid ${accent}25` }}>{s.name}</span>
      ))}
    </div>
  )
}

function renderSkillBullets(cv: CVData) {
  if (!has(cv.skills)) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      {cv.skills.map((s, i) => (
        <div key={i} style={{ fontSize: '9.5px', color: '#222' }}>• {s.name}</div>
      ))}
    </div>
  )
}

function renderSkillBars(cv: CVData, accent: string, max = 8) {
  if (!has(cv.skills)) return null
  return cv.skills.slice(0, max).map((s, i) => (
    <div key={i} style={{ marginBottom: '6px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', marginBottom: '2px' }}><span style={{ fontWeight: 600, color: '#222' }}>{s.name}</span><span style={{ color: '#999', fontSize: '8px' }}>{Math.max(65, 100 - i * 4)}%</span></div>
      <div style={{ height: '4px', background: '#e5e7eb', borderRadius: '2px' }}><div style={{ height: '100%', background: accent, borderRadius: '2px', width: `${Math.max(65, 100 - i * 4)}%`, transition: 'width 0.3s' }} /></div>
    </div>
  ))
}

function renderSkillGrid(cv: CVData, cols = 3) {
  if (!has(cv.skills)) return null
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 16px', fontSize: '9.5px', color: '#222' }}>
      {cv.skills.map((s, i) => <span key={i} style={{ minWidth: '80px' }}>• {s.name}</span>)}
    </div>
  )
}

function renderProjects(cv: CVData, accent: string) {
  if (!has(cv.projects)) return null
  return cv.projects.map((p, i) => (
    <div key={i} style={{ marginBottom: '8px', pageBreakInside: 'avoid', breakInside: 'avoid' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <strong style={{ fontSize: '10px', color: '#111' }}>{p.name}</strong>
        {p.link && <span style={{ fontSize: '8px', color: accent, wordBreak: 'break-all' }}>{p.link}</span>}
      </div>
      {p.technologies && <div style={{ fontSize: '8.5px', color: '#555', fontStyle: 'italic' }}>{p.technologies}</div>}
      {p.description && <p style={{ fontSize: '9px', color: '#333', margin: '2px 0 0 0' }}>{p.description}</p>}
    </div>
  ))
}

function renderCerts(cv: CVData) {
  if (!has(cv.certifications)) return null
  return cv.certifications.map((c, i) => (
    <div key={i} style={{ fontSize: '9.5px', color: '#222', marginBottom: '3px', pageBreakInside: 'avoid', breakInside: 'avoid' }}>
      <strong>{c.name}</strong>{c.issuer ? ` — ${c.issuer}` : ''}{c.date ? ` (${c.date})` : ''}
    </div>
  ))
}

function renderLanguages(cv: CVData) {
  if (!has(cv.languages)) return null
  return <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>{cv.languages.map((l, i) => <span key={i} style={{ fontSize: '9.5px', color: '#222' }}><strong>{l.language}</strong> ({l.proficiency})</span>)}</div>
}

function renderRefs(cv: CVData) {
  if (!has(cv.references)) return null
  return cv.references.map((r, i) => (
    <div key={i} style={{ fontSize: '9px', color: '#333', marginBottom: '4px', pageBreakInside: 'avoid', breakInside: 'avoid' }}>
      <strong>{r.name}</strong> — {r.title}{r.company ? `, ${r.company}` : ''}<br />
      {[r.email, r.phone].filter(Boolean).join(' · ')}
    </div>
  ))
}

// Helper: section heading with a line
function SH({ children, accent, style: s }: { children: React.ReactNode; accent: string; style?: React.CSSProperties }) {
  return <h2 style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', borderBottom: `1.5px solid ${accent}40`, paddingBottom: '2px', marginBottom: '6px', marginTop: 0, color: '#111', ...s }}>{children}</h2>
}

// Helper: section heading with banner bg
function BH({ children, bg }: { children: React.ReactNode; bg: string }) {
  return <div style={{ background: bg, padding: '4px 10px', borderRadius: '2px', marginBottom: '6px' }}><h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.5px', margin: 0, color: '#222' }}>{children}</h2></div>
}

// Collects all "main body" sections dynamically from whatever data exists
function mainSections(cv: CVData, accent: string, hf?: string): { label: string; content: React.ReactNode }[] {
  const out: { label: string; content: React.ReactNode }[] = []
  if (cv.summary) out.push({ label: 'Professional Summary', content: <p style={{ margin: 0, textAlign: 'justify', fontSize: '9.5px', color: '#333' }}>{cv.summary}</p> })
  if (has(cv.experience)) out.push({ label: 'Work Experience', content: <>{renderExperience(cv, accent, hf)}</> })
  if (has(cv.projects)) out.push({ label: 'Projects', content: <>{renderProjects(cv, accent)}</> })
  if (has(cv.education)) out.push({ label: 'Education', content: <>{renderEducation(cv)}</> })
  if (has(cv.skills)) out.push({ label: 'Skills', content: renderSkillTags(cv, accent) })
  if (has(cv.certifications)) out.push({ label: 'Certifications', content: <>{renderCerts(cv)}</> })
  if (has(cv.languages)) out.push({ label: 'Languages', content: renderLanguages(cv) })
  if (has(cv.references)) out.push({ label: 'References', content: <>{renderRefs(cv)}</> })
  return out
}

// Splits sections into "primary" (left/main) and "sidebar" (right) for two-column layouts
function splitSections(cv: CVData, accent: string) {
  const primary: { label: string; content: React.ReactNode }[] = []
  const sidebar: { label: string; content: React.ReactNode }[] = []

  if (cv.summary) primary.push({ label: 'Profile', content: <p style={{ margin: 0, textAlign: 'justify', fontSize: '9px', color: '#333' }}>{cv.summary}</p> })
  if (has(cv.experience)) primary.push({ label: 'Work Experience', content: <>{renderExperience(cv, accent)}</> })
  if (has(cv.projects)) primary.push({ label: 'Projects', content: <>{renderProjects(cv, accent)}</> })

  // Sidebar gets compact sections
  if (has(cv.education)) sidebar.push({ label: 'Education', content: <>{cv.education.map((edu, i) => <div key={i} style={{ marginBottom: '6px' }}><div style={{ fontSize: '8.5px', fontWeight: 700, color: '#333' }}>{edu.years}</div><div style={{ fontSize: '9px', fontWeight: 600, color: '#444', textTransform: 'uppercase' }}>{edu.institution}</div><div style={{ fontSize: '9px' }}>• {edu.degree}{edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}</div>{edu.gpa && <div style={{ fontSize: '9px' }}>• GPA: {edu.gpa}</div>}</div>)}</>})
  if (has(cv.skills)) sidebar.push({ label: 'Skills', content: renderSkillBullets(cv) })
  if (has(cv.certifications)) sidebar.push({ label: 'Certifications', content: <>{renderCerts(cv)}</> })
  if (has(cv.languages)) sidebar.push({ label: 'Languages', content: <>{cv.languages.map((l, i) => <div key={i} style={{ fontSize: '9px' }}>• {l.language} ({l.proficiency})</div>)}</> })
  if (has(cv.references)) sidebar.push({ label: 'References', content: <>{renderRefs(cv)}</> })

  // If primary is empty (no experience/projects), move education and certs to primary
  if (primary.length <= 1) {
    const moveFromSidebar = sidebar.splice(0, 2)
    primary.push(...moveFromSidebar)
  }
  // If sidebar is empty, move skills + remaining from primary
  if (sidebar.length === 0 && primary.length > 2) {
    sidebar.push(...primary.splice(2))
  }

  return { primary, sidebar }
}


/* ═══════════════════════════════════════════════════════════════════
   1. CLASSIC EXECUTIVE — Serif, single-column, black dividers
   ═══════════════════════════════════════════════════════════════════ */
export function renderClassicExecutive({ cvData: cv }: TemplateProps) {
  const hf = "'Georgia', 'Times New Roman', serif"
  const sections = mainSections(cv, '#333', hf)
  return (
    <div style={{ fontFamily: hf, fontSize: '10px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ textAlign: 'center', marginBottom: '12px', borderBottom: '2px solid #000', paddingBottom: '8px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 700, margin: 0, letterSpacing: '1px' }}>{cv.fullName || 'Your Name'}</h1>
        {cv.jobTitle && <div style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px', color: '#444', marginTop: '2px' }}>{cv.jobTitle}</div>}
        <div style={{ fontSize: '9px', color: '#444', marginTop: '4px' }}>{ci(cv).join(' • ')}</div>
      </div>
      {sections.map((s, i) => (
        <div key={i} style={{ marginBottom: '12px' }}>
          <h2 style={{ fontSize: '12px', fontWeight: 700, borderBottom: '1px solid #000', paddingBottom: '2px', marginBottom: '6px', marginTop: 0 }}>{s.label}</h2>
          {s.content}
        </div>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   2. GOLD ACCENT — Centered header, gold bar, italic summary
   ═══════════════════════════════════════════════════════════════════ */
export function renderGoldAccent({ cvData: cv, style }: TemplateProps) {
  const accent = style.primaryColor || '#d4a340'
  const hf = "'Georgia', 'Times New Roman', serif"
  const sections = mainSections(cv, accent, hf)
  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '10px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ textAlign: 'center', marginBottom: '6px' }}>
        <h1 style={{ fontFamily: hf, fontSize: '30px', fontWeight: 700, margin: 0, fontStyle: 'italic', color: '#222' }}>{cv.fullName || 'Your Name'}</h1>
        {cv.jobTitle && <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '2px', color: '#444', marginTop: '2px' }}>{cv.jobTitle}</div>}
      </div>
      <div style={{ height: '3px', background: accent, marginBottom: '8px' }} />
      <div style={{ textAlign: 'center', fontSize: '9px', color: '#555', marginBottom: '12px', display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>{ci(cv).map((c, i) => <span key={i}>{c}</span>)}</div>
      {sections.map((s, i) => (
        <div key={i} style={{ marginBottom: '12px' }}>
          <h2 style={{ fontFamily: hf, fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', color: accent, marginBottom: '6px', marginTop: 0 }}>{s.label}</h2>
          {s.content}
        </div>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   3. TECH SKILLS SIDEBAR — Two-column, skill progress bars
   ═══════════════════════════════════════════════════════════════════ */
export function renderTechSidebar({ cvData: cv, style }: TemplateProps) {
  const accent = style.primaryColor || '#3d8b8b'
  const { primary, sidebar } = splitSections(cv, accent)
  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '9.5px', lineHeight: 1.45, color: '#1a1a1a' }}>
      <div style={{ marginBottom: '10px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 800, margin: 0, letterSpacing: '1px', textTransform: 'uppercase' }}>{cv.fullName || 'YOUR NAME'}</h1>
        {cv.jobTitle && <div style={{ fontSize: '11px', fontWeight: 600, color: accent, marginTop: '2px' }}>{cv.jobTitle}</div>}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '12px', fontSize: '8.5px', color: '#444' }}>{ci(cv).map((c, i) => <span key={i}>● {c}</span>)}</div>
      <div style={{ display: 'flex', gap: '18px' }}>
        <div style={{ flex: '1.4' }}>
          {primary.map((s, i) => (
            <div key={i} style={{ marginBottom: '12px' }}>
              <SH accent={accent}>{s.label}</SH>
              {s.content}
            </div>
          ))}
        </div>
        <div style={{ flex: '1', borderLeft: `1.5px solid ${accent}25`, paddingLeft: '14px' }}>
          {/* Skill bars — special rendering for this template */}
          {has(cv.skills) && (
            <div style={{ marginBottom: '14px' }}>
              <SH accent={accent}>Key Skills</SH>
              {renderSkillBars(cv, accent)}
            </div>
          )}
          {sidebar.filter(s => s.label !== 'Skills').map((s, i) => (
            <div key={i} style={{ marginBottom: '12px' }}>
              <SH accent={accent}>{s.label}</SH>
              {s.content}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   4. CLEAN MINIMAL — Top/bottom bars, thin dividers
   ═══════════════════════════════════════════════════════════════════ */
export function renderCleanMinimal({ cvData: cv }: TemplateProps) {
  const sections = mainSections(cv, '#333')
  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '10px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ height: '4px', background: '#333', marginBottom: '18px' }} />
      <div style={{ textAlign: 'center', marginBottom: '14px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 700, margin: 0, textTransform: 'uppercase', letterSpacing: '3px', color: '#222' }}>{cv.fullName || 'YOUR NAME'}</h1>
        {cv.jobTitle && <div style={{ fontSize: '11px', color: '#666', marginTop: '4px' }}>{cv.jobTitle}</div>}
        <div style={{ fontSize: '9px', color: '#777', marginTop: '6px', display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>{ci(cv).map((c, i) => <span key={i}>{c}</span>)}</div>
      </div>
      {sections.map((s, i) => (
        <div key={i} style={{ marginBottom: '14px' }}>
          <h2 style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '4px', marginTop: 0, color: '#222' }}>{s.label}</h2>
          <div style={{ height: '1px', background: '#ddd', marginBottom: '6px' }} />
          {s.content}
        </div>
      ))}
      <div style={{ height: '4px', background: '#333', marginTop: '16px' }} />
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   5. BLUE BANNER — Colored banner bars for each section header
   ═══════════════════════════════════════════════════════════════════ */
export function renderBlueBanner({ cvData: cv, style }: TemplateProps) {
  const accent = style.primaryColor || '#b8cfe0'
  const sections = mainSections(cv, '#2c5282')
  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '9.5px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ textAlign: 'center', marginBottom: '12px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 700, margin: 0, textTransform: 'uppercase', letterSpacing: '2px', color: '#111' }}>{cv.fullName || 'YOUR NAME'}</h1>
        {cv.jobTitle && <div style={{ fontSize: '11px', color: '#555', marginTop: '2px' }}>{cv.jobTitle}</div>}
        <div style={{ fontSize: '9px', color: '#666', marginTop: '6px' }}>{ci(cv).join(' | ')}</div>
      </div>
      {sections.map((s, i) => (
        <div key={i} style={{ marginBottom: '10px' }}>
          <BH bg={accent}>{s.label}</BH>
          <div style={{ padding: '0 4px' }}>{s.content}</div>
        </div>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   6. ELEGANT TWO-COLUMN — Split name header, timeline left, sidebar right
   ═══════════════════════════════════════════════════════════════════ */
export function renderElegantTwoColumn({ cvData: cv }: TemplateProps) {
  const { primary, sidebar } = splitSections(cv, '#555')
  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '9.5px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ display: 'flex', gap: '24px', marginBottom: '14px' }}>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '28px', fontWeight: 300, margin: 0, letterSpacing: '2px', textTransform: 'uppercase', color: '#222', lineHeight: 1.1 }}>
            {(cv.fullName || 'YOUR NAME').split(' ').map((w, i) => <span key={i} style={{ display: 'block', fontWeight: i === 0 ? 300 : 700 }}>{w}</span>)}
          </h1>
          {cv.jobTitle && <div style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: '3px', color: '#888', marginTop: '6px' }}>{cv.jobTitle}</div>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '9px', color: '#555', justifyContent: 'center', borderLeft: '1px solid #ddd', paddingLeft: '16px' }}>
          {cv.phone && <div>📞 {cv.phone}</div>}{cv.email && <div>✉️ {cv.email}</div>}{cv.location && <div>📍 {cv.location}</div>}{cv.website && <div>🌐 {cv.website}</div>}{cv.linkedin && <div>🔗 {cv.linkedin}</div>}
        </div>
      </div>
      <div style={{ height: '1px', background: '#ddd', marginBottom: '14px' }} />
      <div style={{ display: 'flex', gap: '22px' }}>
        <div style={{ flex: 1 }}>
          {primary.map((s, i) => (
            <div key={i} style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '3px', marginBottom: '6px', marginTop: 0, color: '#222' }}>{s.label}</h2>
              {s.content}
            </div>
          ))}
        </div>
        {sidebar.length > 0 && (
          <div style={{ width: '175px', flexShrink: 0 }}>
            {sidebar.map((s, i) => (
              <div key={i} style={{ marginBottom: '12px' }}>
                <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '3px', marginBottom: '6px', marginTop: 0, color: '#222' }}>{s.label}</h2>
                {s.content}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   7. GRAY BANNER — Bold header, gray banners, 3-col skills grid
   ═══════════════════════════════════════════════════════════════════ */
export function renderGrayBanner({ cvData: cv }: TemplateProps) {
  const bannerBg = '#e8e8e8'
  // Custom section ordering: summary → skills (grid) → experience → education → rest
  const ordered: { label: string; content: React.ReactNode }[] = []
  if (cv.summary) ordered.push({ label: 'Summary', content: <p style={{ margin: 0, textAlign: 'justify', fontSize: '9.5px', color: '#333' }}>{cv.summary}</p> })
  if (has(cv.skills)) ordered.push({ label: 'Technical Skills', content: renderSkillGrid(cv, 3) })
  if (has(cv.experience)) ordered.push({ label: 'Professional Experience', content: <>{renderExperience(cv, '#555')}</> })
  if (has(cv.projects)) ordered.push({ label: 'Projects', content: <>{renderProjects(cv, '#555')}</> })
  if (has(cv.education)) ordered.push({ label: 'Education', content: <>{renderEducation(cv)}</> })
  if (has(cv.certifications)) ordered.push({ label: 'Certifications', content: <>{renderCerts(cv)}</> })
  if (has(cv.languages)) ordered.push({ label: 'Languages', content: renderLanguages(cv) })
  if (has(cv.references)) ordered.push({ label: 'References', content: <>{renderRefs(cv)}</> })

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '9.5px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ marginBottom: '10px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 800, margin: 0, textTransform: 'uppercase', color: '#111' }}>{cv.fullName || 'YOUR NAME'}</h1>
        {cv.jobTitle && <div style={{ fontSize: '12px', fontWeight: 700, color: '#333', marginTop: '2px' }}>{cv.jobTitle}</div>}
        <div style={{ fontSize: '8.5px', color: '#666', marginTop: '4px' }}>{ci(cv).join(' | ')}</div>
      </div>
      {ordered.map((s, i) => (
        <div key={i} style={{ marginBottom: '10px' }}>
          <BH bg={bannerBg}>{s.label}</BH>
          {s.content}
        </div>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   8. BOLD MODERN — Extra-large bold name, side-by-side education
   ═══════════════════════════════════════════════════════════════════ */
export function renderBoldModern({ cvData: cv }: TemplateProps) {
  const sections = mainSections(cv, '#111')
  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '9.5px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ marginBottom: '10px' }}>
        <h1 style={{ fontSize: '32px', fontWeight: 800, margin: 0, textTransform: 'uppercase', color: '#111', letterSpacing: '1px' }}>{cv.fullName || 'YOUR NAME'}</h1>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-6px' }}>
          {cv.jobTitle && <span style={{ fontSize: '11px', color: '#555', fontStyle: 'italic', borderBottom: '1px solid #ddd', paddingBottom: '2px' }}>{cv.jobTitle}</span>}
        </div>
        <div style={{ fontSize: '8.5px', color: '#666', marginTop: '6px', textAlign: 'center' }}>{ci(cv).join(' | ')}</div>
      </div>
      {sections.map((s, i) => (
        <div key={i} style={{ marginBottom: '12px' }}>
          <h2 style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '6px', marginTop: 0, color: '#111' }}>{s.label}</h2>
          {s.content}
        </div>
      ))}
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   9. EXECUTIVE HEADER — Serif italic name, icon contact, two-column body
   ═══════════════════════════════════════════════════════════════════ */
export function renderExecutiveHeader({ cvData: cv }: TemplateProps) {
  const { primary, sidebar } = splitSections(cv, '#333')
  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '9.5px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '14px', paddingBottom: '10px', borderBottom: '3px solid #333' }}>
        <div>
          <h1 style={{ fontFamily: "'Georgia', serif", fontSize: '26px', fontWeight: 700, margin: 0, fontStyle: 'italic', color: '#222' }}>{cv.fullName || 'YOUR NAME'}</h1>
          {cv.jobTitle && <div style={{ fontSize: '10px', color: '#666', fontStyle: 'italic' }}>{cv.jobTitle}</div>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '9px', color: '#555', textAlign: 'right' }}>
          {cv.phone && <div>{cv.phone} 📞</div>}{cv.email && <div>{cv.email} ✉️</div>}{cv.location && <div>{cv.location} 📍</div>}
        </div>
      </div>
      {cv.summary && (
        <div style={{ textAlign: 'center', marginBottom: '14px', padding: '6px 14px', border: '1px solid #e5e7eb', borderRadius: '4px' }}>
          <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '3px', marginBottom: '4px', marginTop: 0, color: '#222' }}>Summary</h2>
          <p style={{ margin: 0, fontSize: '9px', color: '#333' }}>{cv.summary}</p>
        </div>
      )}
      <div style={{ display: 'flex', gap: '18px' }}>
        {sidebar.length > 0 && (
          <div style={{ width: '185px', flexShrink: 0 }}>
            {sidebar.map((s, i) => (
              <div key={i} style={{ marginBottom: '12px' }}>
                <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '6px', marginTop: 0, color: '#222', borderBottom: '1px solid #ddd', paddingBottom: '2px' }}>{s.label}</h2>
                {s.content}
              </div>
            ))}
          </div>
        )}
        <div style={{ flex: 1 }}>
          {primary.filter(s => s.label !== 'Profile').map((s, i) => (
            <div key={i} style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '6px', marginTop: 0, color: '#222', borderBottom: '1px solid #ddd', paddingBottom: '2px' }}>{s.label}</h2>
              {s.content}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   10. TIMELINE SIDEBAR — Bold first-name, career summary, timeline dots
   ═══════════════════════════════════════════════════════════════════ */
export function renderTimelineSidebar({ cvData: cv }: TemplateProps) {
  const words = (cv.fullName || 'YOUR NAME').split(' ')
  const { primary, sidebar } = splitSections(cv, '#222')

  // For primary: render experience with timeline dots
  const timelinePrimary = primary.map(s => {
    if (s.label === 'Work Experience' && has(cv.experience)) {
      return {
        label: s.label,
        content: <>{cv.experience.map((exp, i) => (
          <div key={i} style={{ marginBottom: '10px', paddingLeft: '14px', borderLeft: '2px solid #ddd', position: 'relative' as const }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#555', position: 'absolute' as const, left: '-5px', top: '4px' }} />
            <strong style={{ fontSize: '10px' }}>{exp.title}</strong>
            <div style={{ fontSize: '9px', color: '#555' }}>{exp.company}</div>
            <div style={{ fontSize: '8.5px', color: '#888' }}>{exp.startDate} - {exp.current ? 'Present' : exp.endDate}</div>
            {exp.bullets.filter(b => b.trim()).length > 0 && (
              <ul style={{ margin: '2px 0 0 12px', paddingLeft: 0, listStyleType: 'disc', fontSize: '9px' }}>
                {exp.bullets.filter(b => b.trim()).map((b, bi) => <li key={bi}>{b}</li>)}
              </ul>
            )}
          </div>
        ))}</>
      }
    }
    return s
  })

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '9.5px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ marginBottom: '8px' }}>
        <h1 style={{ fontSize: '26px', fontWeight: 300, margin: 0, letterSpacing: '3px', textTransform: 'uppercase', color: '#222' }}>
          <strong style={{ fontWeight: 800 }}>{words[0]}</strong> {words.slice(1).join(' ')}
        </h1>
        {cv.jobTitle && <div style={{ fontSize: '10px', letterSpacing: '2px', color: '#777' }}>{cv.jobTitle}</div>}
      </div>
      <div style={{ height: '2px', background: '#222', marginBottom: '12px' }} />
      <div style={{ display: 'flex', gap: '18px' }}>
        <div style={{ width: '170px', flexShrink: 0 }}>
          {/* Contact always shows */}
          <div style={{ marginBottom: '12px' }}>
            <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '6px', marginTop: 0, color: '#222' }}>Contact</h2>
            <div style={{ fontSize: '9px', color: '#555', display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {cv.phone && <div>📞 {cv.phone}</div>}{cv.email && <div>✉️ {cv.email}</div>}{cv.website && <div>🌐 {cv.website}</div>}{cv.location && <div>📍 {cv.location}</div>}
            </div>
          </div>
          {sidebar.map((s, i) => (
            <div key={i} style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '6px', marginTop: 0, color: '#222' }}>{s.label}</h2>
              {s.content}
            </div>
          ))}
        </div>
        <div style={{ flex: 1 }}>
          {timelinePrimary.map((s, i) => (
            <div key={i} style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '6px', marginTop: 0, color: '#222' }}>{s.label}</h2>
              {s.content}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   11. SPLIT CONTACT — Centered bold first-name, left sidebar, right profile + timeline
   ═══════════════════════════════════════════════════════════════════ */
export function renderSplitContact({ cvData: cv }: TemplateProps) {
  const words = (cv.fullName || 'YOUR NAME').split(' ')
  const { primary, sidebar } = splitSections(cv, '#444')

  // Experience with timeline dots for primary
  const timelinePrimary = primary.map(s => {
    if (s.label === 'Work Experience' && has(cv.experience)) {
      return {
        label: s.label,
        content: <>{cv.experience.map((exp, i) => (
          <div key={i} style={{ marginBottom: '10px', paddingLeft: '14px', borderLeft: '2px solid #ddd', position: 'relative' as const }}>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#444', position: 'absolute' as const, left: '-5px', top: '4px' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <strong style={{ fontSize: '10px' }}>{exp.company}</strong>
              <span style={{ fontSize: '8.5px', color: '#777' }}>{exp.startDate} - {exp.current ? 'PRESENT' : exp.endDate}</span>
            </div>
            <div style={{ fontSize: '9.5px', color: '#555' }}>{exp.title}</div>
            {exp.bullets.filter(b => b.trim()).length > 0 && (
              <ul style={{ margin: '2px 0 0 12px', paddingLeft: 0, listStyleType: 'disc', fontSize: '9px' }}>
                {exp.bullets.filter(b => b.trim()).map((b, bi) => <li key={bi}>{b}</li>)}
              </ul>
            )}
          </div>
        ))}</>
      }
    }
    return s
  })

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", fontSize: '9.5px', lineHeight: 1.5, color: '#1a1a1a' }}>
      <div style={{ textAlign: 'center', marginBottom: '12px' }}>
        <h1 style={{ fontSize: '30px', fontWeight: 300, margin: 0, letterSpacing: '2px', textTransform: 'uppercase', color: '#222' }}>
          <strong style={{ fontWeight: 800 }}>{words[0]}</strong> {words.slice(1).join(' ')}
        </h1>
        {cv.jobTitle && <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '3px', color: '#777', marginTop: '4px' }}>{cv.jobTitle}</div>}
      </div>
      <div style={{ display: 'flex', gap: '22px' }}>
        <div style={{ width: '175px', flexShrink: 0 }}>
          {/* Contact always shows */}
          <div style={{ marginBottom: '12px' }}>
            <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '6px', marginTop: 0, color: '#222', borderBottom: '1px solid #ddd', paddingBottom: '3px' }}>Contact</h2>
            <div style={{ fontSize: '9px', color: '#555', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {cv.phone && <div>📞 {cv.phone}</div>}{cv.email && <div>✉️ {cv.email}</div>}{cv.location && <div>📍 {cv.location}</div>}{cv.website && <div>🌐 {cv.website}</div>}
            </div>
          </div>
          {sidebar.map((s, i) => (
            <div key={i} style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '6px', marginTop: 0, color: '#222', borderBottom: '1px solid #ddd', paddingBottom: '3px' }}>{s.label}</h2>
              {s.content}
            </div>
          ))}
        </div>
        <div style={{ flex: 1 }}>
          {timelinePrimary.map((s, i) => (
            <div key={i} style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '6px', marginTop: 0, color: '#222', borderBottom: '1px solid #ddd', paddingBottom: '3px' }}>{s.label}</h2>
              {s.content}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


/* ═══════════════════════ TEMPLATE REGISTRY ═══════════════════════ */
export const TEMPLATE_RENDERERS: Record<string, (props: TemplateProps) => React.ReactNode> = {
  'classic-executive': renderClassicExecutive,
  'gold-accent': renderGoldAccent,
  'tech-sidebar': renderTechSidebar,
  'clean-minimal': renderCleanMinimal,
  'blue-banner': renderBlueBanner,
  'elegant-two-column': renderElegantTwoColumn,
  'gray-banner': renderGrayBanner,
  'bold-modern': renderBoldModern,
  'executive-header': renderExecutiveHeader,
  'timeline-sidebar': renderTimelineSidebar,
  'split-contact': renderSplitContact,
}

export function renderTemplate(templateId: string, cvData: CVData, style: StyleConfig, sections: SectionConfig[]): React.ReactNode {
  const renderer = TEMPLATE_RENDERERS[templateId]
  if (renderer) return renderer({ cvData, style, sections })
  return null
}
