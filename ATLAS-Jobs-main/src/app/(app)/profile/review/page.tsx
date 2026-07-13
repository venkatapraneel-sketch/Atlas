'use client'

import { useState, useEffect, useMemo } from 'react'
import { useQuery, useMutation } from '@/lib/convex-supabase-mock'
import { useAuth } from "@/components/auth/custom-auth"
import { useRouter } from 'next/navigation'
import { api } from '../../../../../convex/_generated/api'
import { Id } from '../../../../../convex/_generated/dataModel'
import { 
  Check, 
  Save, 
  Briefcase, 
  GraduationCap, 
  Award, 
  Link2, 
  Code, 
  Plus, 
  Trash2, 
  Loader2, 
  AlertTriangle,
  Globe
} from 'lucide-react'

const GithubIcon = () => (
  <svg className="w-3 h-3 fill-current flex-shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
  </svg>
)

const LinkedinIcon = () => (
  <svg className="w-3 h-3 fill-current flex-shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.779-1.75-1.75s.784-1.75 1.75-1.75 1.75.779 1.75 1.75-.784 1.75-1.75 1.75zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
  </svg>
)

export default function ProfileReviewPage() {
  const router = useRouter()
  const { userId, isLoaded } = useAuth()
  
  const draftProfile = useQuery(
    api.profiles.getDraft, 
    userId ? { clerkId: userId } : "skip"
  )
  const resume = useQuery(
    api.resumes.get, 
    draftProfile?.resumeId ? { resumeId: draftProfile.resumeId } : "skip"
  )
  
  const updateDraft = useMutation(api.profiles.updateDraft)
  const verifyProfile = useMutation(api.profiles.verify)

  const [activeTab, setActiveTab] = useState<'summary' | 'education' | 'projects' | 'leadership' | 'skills'>('summary')
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [isInitialized, setIsInitialized] = useState(false)

  // Form states
  const [summary, setSummary] = useState('')
  const [experienceYears, setExperienceYears] = useState(0)
  const [githubUrl, setGithubUrl] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [portfolioUrl, setPortfolioUrl] = useState('')
  const [leetcodeUrl, setLeetcodeUrl] = useState('')
  
  const [education, setEducation] = useState<any[]>([])
  const [projects, setProjects] = useState<any[]>([])
  const [leadership, setLeadership] = useState<any[]>([])
  const [certifications, setCertifications] = useState<any[]>([])
  const [skills, setSkills] = useState<any[]>([])
  const [otherLinks, setOtherLinks] = useState<any[]>([])

  // Load draft data into local form state
  useEffect(() => {
    if (draftProfile) {
      setSummary(draftProfile.summary || '')
      setExperienceYears(draftProfile.experienceYears || 0)
      setGithubUrl(draftProfile.githubUrl || '')
      setLinkedinUrl(draftProfile.linkedinUrl || '')
      setPortfolioUrl(draftProfile.portfolioUrl || '')
      setLeetcodeUrl(draftProfile.leetcodeUrl || '')
      setEducation(draftProfile.education || [])
      setProjects(draftProfile.projects || [])
      setLeadership(draftProfile.leadership || [])
      setCertifications(draftProfile.certifications || [])
      setSkills(draftProfile.skills || [])
      setOtherLinks(draftProfile.otherLinks || [])
      setIsInitialized(true)
    }
  }, [draftProfile])

  // Track if any field in the profile review form has unsaved edits
  const isDirty = useMemo(() => {
    if (!draftProfile || !isInitialized) return false
    return (
      summary !== (draftProfile.summary || '') ||
      experienceYears !== (draftProfile.experienceYears || 0) ||
      githubUrl !== (draftProfile.githubUrl || '') ||
      linkedinUrl !== (draftProfile.linkedinUrl || '') ||
      portfolioUrl !== (draftProfile.portfolioUrl || '') ||
      leetcodeUrl !== (draftProfile.leetcodeUrl || '') ||
      JSON.stringify(education) !== JSON.stringify(draftProfile.education || []) ||
      JSON.stringify(projects) !== JSON.stringify(draftProfile.projects || []) ||
      JSON.stringify(leadership) !== JSON.stringify(draftProfile.leadership || []) ||
      JSON.stringify(certifications) !== JSON.stringify(draftProfile.certifications || []) ||
      JSON.stringify(skills) !== JSON.stringify(draftProfile.skills || []) ||
      JSON.stringify(otherLinks) !== JSON.stringify(draftProfile.otherLinks || [])
    )
  }, [
    draftProfile, summary, experienceYears, githubUrl, linkedinUrl, portfolioUrl, leetcodeUrl,
    education, projects, leadership, certifications, skills, otherLinks
  ])

  // Dynamically register / clean up the beforeunload event listener
  useEffect(() => {
    if (!isDirty) return

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = 'Changes that you made may not be saved.'
      return 'Changes that you made may not be saved.'
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [isDirty])

  if (!isLoaded || draftProfile === undefined) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-[#5b73ff] animate-spin" />
        <span className="ml-3 text-sm text-white/50 font-mono">Loading profile draft...</span>
      </div>
    )
  }

  if (draftProfile === null) {
    return (
      <div className="max-w-md mx-auto text-center py-16 bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-8">
        <AlertTriangle className="w-12 h-12 text-[#f59e0b] mx-auto mb-4" />
        <h2 className="text-xl font-bold mb-2">No Profile Draft Found</h2>
        <p className="text-white/40 text-sm mb-6">You need to upload a resume first to generate a profile draft.</p>
        <button
          onClick={() => router.push('/upload')}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5b73ff] hover:bg-[#4a62ee] transition-colors"
        >
          Upload Resume
        </button>
      </div>
    )
  }

  const handleSave = async (showNotification = true) => {
    setSaveStatus('saving')
    try {
      await updateDraft({
        profileId: draftProfile._id,
        summary,
        experienceYears: Number(experienceYears),
        education,
        projects,
        leadership,
        certifications,
        skills,
        githubUrl: githubUrl || undefined,
        linkedinUrl: linkedinUrl || undefined,
        portfolioUrl: portfolioUrl || undefined,
        leetcodeUrl: leetcodeUrl || undefined,
        otherLinks: otherLinks || [],
      })
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
      return true
    } catch (e) {
      console.error(e)
      setSaveStatus('error')
      return false
    }
  }

  const handleApprove = async () => {
    const saved = await handleSave(false)
    if (!saved) return

    try {
      await verifyProfile({ profileId: draftProfile._id })
      router.push('/profile')
    } catch (e) {
      console.error(e)
      alert('Failed to verify profile')
    }
  }

  // Dynamic Array Handlers
  const addEducation = () => {
    setEducation([...education, { institution: '', degree: '', fieldOfStudy: '', years: '', gpa: '' }])
  }
  const removeEducation = (index: number) => {
    setEducation(education.filter((_, i) => i !== index))
  }
  const updateEducation = (index: number, field: string, value: string) => {
    const updated = [...education]
    updated[index][field] = value
    setEducation(updated)
  }

  const addProject = () => {
    setProjects([...projects, { name: '', description: [''], technologies: [], url: '' }])
  }
  const removeProject = (index: number) => {
    setProjects(projects.filter((_, i) => i !== index))
  }
  const updateProject = (index: number, field: string, value: any) => {
    const updated = [...projects]
    updated[index][field] = value
    setProjects(updated)
  }

  const addLeadership = () => {
    setLeadership([...leadership, { organization: '', role: '', years: '', description: [''] }])
  }
  const removeLeadership = (index: number) => {
    setLeadership(leadership.filter((_, i) => i !== index))
  }
  const updateLeadership = (index: number, field: string, value: any) => {
    const updated = [...leadership]
    updated[index][field] = value
    setLeadership(updated)
  }

  const addCertification = () => {
    setCertifications([...certifications, { name: '', issuer: '', date: '', credentialId: '' }])
  }
  const removeCertification = (index: number) => {
    setCertifications(certifications.filter((_, i) => i !== index))
  }
  const updateCertification = (index: number, field: string, value: string) => {
    const updated = [...certifications]
    updated[index][field] = value
    setCertifications(updated)
  }

  const addSkillCategory = () => {
    setSkills([...skills, { category: '', skills: [] }])
  }
  const removeSkillCategory = (index: number) => {
    setSkills(skills.filter((_, i) => i !== index))
  }
  const updateSkillCategory = (index: number, field: string, value: any) => {
    const updated = [...skills]
    updated[index][field] = value
    setSkills(updated)
  }

  const addOtherLink = () => {
    setOtherLinks([...otherLinks, { label: '', url: '' }])
  }
  const removeOtherLink = (index: number) => {
    setOtherLinks(otherLinks.filter((_, i) => i !== index))
  }
  const updateOtherLink = (index: number, field: string, value: string) => {
    const updated = [...otherLinks]
    updated[index][field] = value
    setOtherLinks(updated)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-white/[0.06] pb-5">
        <div>
          <p className="text-xs text-white/30 font-mono uppercase tracking-[0.12em] mb-1">
            Verification Step
          </p>
          <h1 className="font-display text-3xl font-bold">Review Your Profile</h1>
          <p className="text-white/40 text-sm mt-1">
            We extracted this from your resume. Double check everything matches.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => handleSave(true)}
            disabled={saveStatus === 'saving'}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.08] text-sm text-white/70 hover:text-white hover:border-white/20 transition-all font-semibold"
          >
            {saveStatus === 'saving' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : saveStatus === 'saved' ? (
              <Check className="w-4 h-4 text-[#00c781]" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved' : 'Save Draft'}
          </button>
          <button
            onClick={handleApprove}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5b73ff] hover:bg-[#4a62ee] transition-all shadow-lg shadow-[#5b73ff]/20"
          >
            <Check className="w-4 h-4" />
            Approve Profile
          </button>
        </div>
      </div>

      {/* Split Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Pane: Resume Source text preview */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-5 flex flex-col h-full max-h-[78vh]">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-3 mb-4">
              <span className="text-[10px] text-white/30 font-mono uppercase tracking-wider flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
                Original Document Text Source
              </span>
              <span className="text-[10px] text-white/20 font-mono">
                {resume?.fileName || "resume.pdf"}
              </span>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2 font-mono text-xs text-white/50 leading-relaxed whitespace-pre-wrap font-light select-text">
              {resume?.rawText ? (
                resume.rawText
              ) : (
                <div className="flex items-center justify-center h-48 text-white/20 font-mono">
                  No text preview available or document still parsing.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Pane: Editable Form tab grid */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl overflow-hidden flex flex-col h-full max-h-[78vh]">
            
            {/* Tabs Selector */}
            <div className="flex border-b border-white/[0.06] bg-[#0a0a0a] overflow-x-auto">
              {[
                { key: 'summary', label: 'Summary & Info', icon: Briefcase },
                { key: 'education', label: 'Education', icon: GraduationCap },
                { key: 'projects', label: 'Projects', icon: Code },
                { key: 'leadership', label: 'Leadership', icon: Award },
                { key: 'skills', label: 'Skills & Links', icon: Link2 },
              ].map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as any)}
                    className={`flex items-center gap-2 px-5 py-4 text-xs font-mono border-b-2 transition-all whitespace-nowrap ${
                      activeTab === tab.key
                        ? 'border-[#5b73ff] text-white bg-white/[0.02]'
                        : 'border-transparent text-white/40 hover:text-white/60 hover:bg-white/[0.01]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                )
              })}
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 select-text">
              
              {/* Tab 1: Summary & Personal Info */}
              {activeTab === 'summary' && (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs text-white/40 font-mono uppercase">Profile Summary</label>
                    <textarea
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      rows={6}
                      className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-xl px-4 py-3 text-sm text-white/80 focus:border-[#5b73ff] focus:outline-none transition-all resize-none leading-relaxed"
                      placeholder="Brief description about your background, skills, and goals..."
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs text-white/40 font-mono uppercase">Calculated Experience (Years)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(Number(e.target.value))}
                        className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-xl px-4 py-3 text-sm text-white/80 focus:border-[#5b73ff] focus:outline-none transition-all"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Education */}
              {activeTab === 'education' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-white/30 font-mono uppercase">Education History</span>
                    <button
                      onClick={addEducation}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/[0.08] text-[10px] font-mono text-white/60 hover:text-white hover:border-white/20 transition-all"
                    >
                      <Plus className="w-3 h-3" /> Add school
                    </button>
                  </div>

                  <div className="space-y-6">
                    {education.map((edu, idx) => (
                      <div key={idx} className="relative bg-white/[0.02] border border-white/[0.05] rounded-xl p-5 space-y-4">
                        <button
                          onClick={() => removeEducation(idx)}
                          className="absolute top-4 right-4 text-white/20 hover:text-[#ff4545] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">Institution</label>
                            <input
                              type="text"
                              value={edu.institution}
                              onChange={(e) => updateEducation(idx, 'institution', e.target.value)}
                              className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">Degree</label>
                            <input
                              type="text"
                              value={edu.degree}
                              onChange={(e) => updateEducation(idx, 'degree', e.target.value)}
                              className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              placeholder="BS, MS, PhD..."
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">Field of Study</label>
                            <input
                              type="text"
                              value={edu.fieldOfStudy}
                              onChange={(e) => updateEducation(idx, 'fieldOfStudy', e.target.value)}
                              className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              placeholder="Computer Science, Finance..."
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">Years / Date Range</label>
                            <input
                              type="text"
                              value={edu.years}
                              onChange={(e) => updateEducation(idx, 'years', e.target.value)}
                              className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              placeholder="Sep 2020 - May 2024"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">GPA (Optional)</label>
                            <input
                              type="text"
                              value={edu.gpa || ''}
                              onChange={(e) => updateEducation(idx, 'gpa', e.target.value)}
                              className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              placeholder="3.85/4.00"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 3: Projects */}
              {activeTab === 'projects' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-white/30 font-mono uppercase">Projects List</span>
                    <button
                      onClick={addProject}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/[0.08] text-[10px] font-mono text-white/60 hover:text-white hover:border-white/20 transition-all"
                    >
                      <Plus className="w-3 h-3" /> Add project
                    </button>
                  </div>

                  <div className="space-y-6">
                    {projects.map((proj, idx) => (
                      <div key={idx} className="relative bg-white/[0.02] border border-white/[0.05] rounded-xl p-5 space-y-4">
                        <button
                          onClick={() => removeProject(idx)}
                          className="absolute top-4 right-4 text-white/20 hover:text-[#ff4545] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">Project Name</label>
                            <input
                              type="text"
                              value={proj.name}
                              onChange={(e) => updateProject(idx, 'name', e.target.value)}
                              className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">Project URL (Optional)</label>
                            <input
                              type="text"
                              value={proj.url || ''}
                              onChange={(e) => updateProject(idx, 'url', e.target.value)}
                              className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              placeholder="GitHub repository or live website..."
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] text-white/30 font-mono uppercase">Technologies (comma separated)</label>
                          <input
                            type="text"
                            value={Array.isArray(proj.technologies) ? proj.technologies.join(', ') : ''}
                            onChange={(e) => updateProject(idx, 'technologies', e.target.value.split(',').map((t: string) => t.trim()).filter(Boolean))}
                            className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                            placeholder="React, Convex, Tailwind..."
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] text-white/30 font-mono uppercase">Description Bullets</label>
                          {proj.description.map((desc: string, descIdx: number) => (
                            <div key={descIdx} className="flex gap-2">
                              <input
                                type="text"
                                value={desc}
                                onChange={(e) => {
                                  const updatedDescs = [...proj.description]
                                  updatedDescs[descIdx] = e.target.value
                                  updateProject(idx, 'description', updatedDescs)
                                }}
                                className="flex-1 bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              />
                              <button
                                onClick={() => {
                                  const updatedDescs = proj.description.filter((_: any, dIdx: number) => dIdx !== descIdx)
                                  updateProject(idx, 'description', updatedDescs)
                                }}
                                className="text-white/20 hover:text-[#ff4545]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            onClick={() => {
                              updateProject(idx, 'description', [...proj.description, ''])
                            }}
                            className="text-[10px] font-mono text-[#5b73ff] hover:text-[#4a62ee] flex items-center gap-0.5 mt-1"
                          >
                            <Plus className="w-3 h-3" /> Add bullet
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 4: Leadership & Certifications */}
              {activeTab === 'leadership' && (
                <div className="space-y-8">
                  {/* Leadership Section */}
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/30 font-mono uppercase">Leadership & Activities</span>
                      <button
                        onClick={addLeadership}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/[0.08] text-[10px] font-mono text-white/60 hover:text-white hover:border-white/20 transition-all"
                      >
                        <Plus className="w-3 h-3" /> Add role
                      </button>
                    </div>

                    <div className="space-y-6">
                      {leadership.map((lead, idx) => (
                        <div key={idx} className="relative bg-white/[0.02] border border-white/[0.05] rounded-xl p-5 space-y-4">
                          <button
                            onClick={() => removeLeadership(idx)}
                            className="absolute top-4 right-4 text-white/20 hover:text-[#ff4545] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                              <label className="text-[10px] text-white/30 font-mono uppercase">Organization</label>
                              <input
                                type="text"
                                value={lead.organization}
                                onChange={(e) => updateLeadership(idx, 'organization', e.target.value)}
                                className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] text-white/30 font-mono uppercase">Role / Title</label>
                              <input
                                type="text"
                                value={lead.role}
                                onChange={(e) => updateLeadership(idx, 'role', e.target.value)}
                                className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] text-white/30 font-mono uppercase">Years / Date Range</label>
                              <input
                                type="text"
                                value={lead.years}
                                onChange={(e) => updateLeadership(idx, 'years', e.target.value)}
                                className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">Description Bullets</label>
                            {lead.description.map((desc: string, descIdx: number) => (
                              <div key={descIdx} className="flex gap-2">
                                <input
                                  type="text"
                                  value={desc}
                                  onChange={(e) => {
                                    const updatedDescs = [...lead.description]
                                    updatedDescs[descIdx] = e.target.value
                                    updateLeadership(idx, 'description', updatedDescs)
                                  }}
                                  className="flex-1 bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                                />
                                <button
                                  onClick={() => {
                                    const updatedDescs = lead.description.filter((_: any, dIdx: number) => dIdx !== descIdx)
                                    updateLeadership(idx, 'description', updatedDescs)
                                  }}
                                  className="text-white/20 hover:text-[#ff4545]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                            <button
                              onClick={() => {
                                updateLeadership(idx, 'description', [...lead.description, ''])
                              }}
                              className="text-[10px] font-mono text-[#5b73ff] hover:text-[#4a62ee] flex items-center gap-0.5 mt-1"
                            >
                              <Plus className="w-3 h-3" /> Add bullet
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Certifications Section */}
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/30 font-mono uppercase">Certifications</span>
                      <button
                        onClick={addCertification}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/[0.08] text-[10px] font-mono text-white/60 hover:text-white hover:border-white/20 transition-all"
                      >
                        <Plus className="w-3 h-3" /> Add certificate
                      </button>
                    </div>

                    <div className="space-y-6">
                      {certifications.map((cert, idx) => (
                        <div key={idx} className="relative bg-white/[0.02] border border-white/[0.05] rounded-xl p-5 space-y-4">
                          <button
                            onClick={() => removeCertification(idx)}
                            className="absolute top-4 right-4 text-white/20 hover:text-[#ff4545] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                              <label className="text-[10px] text-white/30 font-mono uppercase">Name</label>
                              <input
                                type="text"
                                value={cert.name}
                                onChange={(e) => updateCertification(idx, 'name', e.target.value)}
                                className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] text-white/30 font-mono uppercase">Issuer</label>
                              <input
                                type="text"
                                value={cert.issuer}
                                onChange={(e) => updateCertification(idx, 'issuer', e.target.value)}
                                className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] text-white/30 font-mono uppercase">Date (Optional)</label>
                              <input
                                type="text"
                                value={cert.date || ''}
                                onChange={(e) => updateCertification(idx, 'date', e.target.value)}
                                className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                                placeholder="e.g. Jan 2024"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] text-white/30 font-mono uppercase">Credential ID (Optional)</label>
                              <input
                                type="text"
                                value={cert.credentialId || ''}
                                onChange={(e) => updateCertification(idx, 'credentialId', e.target.value)}
                                className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 5: Skills & Links */}
              {activeTab === 'skills' && (
                <div className="space-y-8">
                  {/* First-Class Social Links */}
                  <div className="space-y-6">
                    <span className="text-xs text-white/30 font-mono uppercase block">First-Class Social URLs</span>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-white/30 font-mono uppercase flex items-center gap-1">
                          <GithubIcon /> GitHub URL
                        </label>
                        <input
                          type="text"
                          value={githubUrl}
                          onChange={(e) => setGithubUrl(e.target.value)}
                          className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                          placeholder="https://github.com/username"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-white/30 font-mono uppercase flex items-center gap-1">
                          <LinkedinIcon /> LinkedIn URL
                        </label>
                        <input
                          type="text"
                          value={linkedinUrl}
                          onChange={(e) => setLinkedinUrl(e.target.value)}
                          className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                          placeholder="https://linkedin.com/in/username"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-white/30 font-mono uppercase flex items-center gap-1">
                          <Globe className="w-3 h-3" /> Portfolio URL
                        </label>
                        <input
                          type="text"
                          value={portfolioUrl}
                          onChange={(e) => setPortfolioUrl(e.target.value)}
                          className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                          placeholder="https://mywebsite.com"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] text-white/30 font-mono uppercase flex items-center gap-1">
                          LeetCode URL
                        </label>
                        <input
                          type="text"
                          value={leetcodeUrl}
                          onChange={(e) => setLeetcodeUrl(e.target.value)}
                          className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                          placeholder="https://leetcode.com/u/username"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Secondary Other Links */}
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/30 font-mono uppercase">Other Portfolios / Blogs</span>
                      <button
                        onClick={addOtherLink}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/[0.08] text-[10px] font-mono text-white/60 hover:text-white hover:border-white/20 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add link
                      </button>
                    </div>

                    <div className="space-y-3">
                      {otherLinks.map((link, idx) => (
                        <div key={idx} className="flex gap-2 items-center bg-white/[0.01] border border-white/[0.04] p-3 rounded-lg">
                          <input
                            type="text"
                            value={link.label}
                            onChange={(e) => updateOtherLink(idx, 'label', e.target.value)}
                            className="bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none w-1/3"
                            placeholder="Label (e.g. HuggingFace)"
                          />
                          <input
                            type="text"
                            value={link.url}
                            onChange={(e) => updateOtherLink(idx, 'url', e.target.value)}
                            className="flex-1 bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                            placeholder="https://..."
                          />
                          <button
                            onClick={() => removeOtherLink(idx)}
                            className="text-white/20 hover:text-[#ff4545] p-1.5"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Skills Grid */}
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/30 font-mono uppercase">Skills Tag categories</span>
                      <button
                        onClick={addSkillCategory}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/[0.08] text-[10px] font-mono text-white/60 hover:text-white hover:border-white/20 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add category
                      </button>
                    </div>

                    <div className="space-y-6">
                      {skills.map((skillCat, idx) => (
                        <div key={idx} className="relative bg-white/[0.02] border border-white/[0.05] rounded-xl p-5 space-y-4">
                          <button
                            onClick={() => removeSkillCategory(idx)}
                            className="absolute top-4 right-4 text-white/20 hover:text-[#ff4545] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">Category Name</label>
                            <input
                              type="text"
                              value={skillCat.category}
                              onChange={(e) => updateSkillCategory(idx, 'category', e.target.value)}
                              className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              placeholder="Languages, Frameworks, Cloud..."
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-[10px] text-white/30 font-mono uppercase">Skills (comma separated)</label>
                            <input
                              type="text"
                              value={Array.isArray(skillCat.skills) ? skillCat.skills.join(', ') : ''}
                              onChange={(e) => updateSkillCategory(idx, 'skills', e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean))}
                              className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white/80 focus:border-[#5b73ff] focus:outline-none"
                              placeholder="Python, Rust, C++..."
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
