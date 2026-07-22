'use client'

import { useRef } from 'react'
import { useAuth } from "@/components/auth/custom-auth"
import { useRouter } from 'next/navigation'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useQuery, useMutation, api } from '@/lib/supabase-client'
import { 
  Briefcase, 
  GraduationCap, 
  Award, 
  Code, 
  Globe,
  Edit3,
  Upload,
  Loader2,
  CheckCircle,
  FileText,
  Link2
} from 'lucide-react'

const GithubIcon = () => (
  <svg className="w-4 h-4 fill-current flex-shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
  </svg>
)

const LinkedinIcon = () => (
  <svg className="w-4 h-4 fill-current flex-shrink-0" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.779-1.75-1.75s.784-1.75 1.75-1.75 1.75.779 1.75 1.75-.784 1.75-1.75 1.75zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
  </svg>
)

export default function ProfilePage() {
  const router = useRouter()
  const { userId, isLoaded } = useAuth()
  const activeUserId = userId || "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY"
  const containerRef = useRef<HTMLDivElement>(null)
  const hasAnimatedRef = useRef(false)
  
  const profile = useQuery(
    api.profiles.getVerified, 
    activeUserId ? { clerkId: activeUserId } : "skip"
  )

  useGSAP(() => {
    if (!profile || hasAnimatedRef.current) return
    hasAnimatedRef.current = true
    gsap.fromTo('.profile-header',
      { y: -20, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }
    )
    gsap.fromTo('.profile-card',
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, delay: 0.2, ease: 'power3.out' }
    )
  }, [profile])

  if (!isLoaded || profile === undefined) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-[#5b73ff] animate-spin" />
        <span className="ml-3 text-sm text-slate-500 dark:text-white/50 font-mono">Loading profile...</span>
      </div>
    )
  }

  // If no verified profile exists
  if (profile === null) {
    return (
      <div className="max-w-md mx-auto text-center py-20 bg-white/80 dark:bg-[#0c0c0e]/40 border border-slate-200 dark:border-white/[0.06] rounded-3xl p-8 backdrop-blur-xl shadow-xl dark:shadow-2xl relative overflow-hidden transition-colors">
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#5b73ff]/5 dark:bg-[#5b73ff]/2 rounded-full blur-2xl pointer-events-none -z-10" />
        <FileText className="w-12 h-12 text-slate-300 dark:text-white/20 mx-auto mb-4 animate-pulse" />
        <h2 className="text-xl font-bold mb-2 text-slate-900 dark:text-white/95">No profile records</h2>
        <p className="text-slate-500 dark:text-white/40 text-xs mb-6 font-light leading-relaxed">
          Complete your profile onboarding to generate direct ATS matches and track your applications.
        </p>
        <div className="flex flex-col gap-3">
          <button
            onClick={() => router.push('/onboarding')}
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-[#5b73ff] hover:bg-[#4a62ee] active:scale-98 transition-all cursor-pointer shadow-md shadow-[#5b73ff]/20"
          >
            Upload Resume
          </button>
          <button
            onClick={() => router.push('/profile/review')}
            className="w-full py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/[0.06] hover:border-slate-400 dark:hover:border-white/20 transition-all active:scale-98 cursor-pointer font-mono"
          >
            Check Unverified Drafts
          </button>
        </div>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="space-y-8 max-w-4xl mx-auto select-text relative">
      {/* Background ambient light effects */}
      <div className="absolute top-0 right-10 w-96 h-96 bg-[#5b73ff]/5 rounded-full blur-3xl pointer-events-none -z-10 animate-pulse" />
      <div className="absolute bottom-20 left-10 w-80 h-80 bg-[#00c781]/3 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Profile Header Card */}
      <div className="profile-header relative bg-white/80 dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.06] rounded-2xl p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 overflow-hidden shadow-md dark:shadow-2xl backdrop-blur-xl hover:border-slate-300 dark:hover:border-white/10 transition-all duration-300">
        <div className="absolute top-0 right-0 w-[200px] h-[200px] bg-[radial-gradient(circle_at_center,rgba(91,115,255,0.06),transparent_70%)] pointer-events-none -z-10" />

        <div className="space-y-3.5">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-white/70 bg-clip-text text-transparent">
              Candidate Profile
            </h1>
            <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-mono font-bold text-[#00c781] bg-[#00c781]/10 border border-[#00c781]/20 shadow-[0_0_10px_rgba(0,199,129,0.15)] animate-pulse">
              <CheckCircle className="w-3 h-3" /> VERIFIED
            </span>
          </div>
          
          <div className="flex flex-wrap gap-4 text-[10px] font-mono text-slate-500 dark:text-white/40">
            <span>Experience: <strong className="text-slate-900 dark:text-white font-bold">{profile.experienceYears} Years</strong></span>
            <span className="text-slate-300 dark:text-white/20">·</span>
            <span>Extracted: <strong className="text-slate-900 dark:text-white font-bold">{profile.metadata?.extractedAt ? new Date(profile.metadata.extractedAt * 1000).toLocaleDateString() : 'N/A'}</strong></span>
            <span className="text-slate-300 dark:text-white/20">·</span>
            <span>Sync Status: <strong className="text-[#00c781] font-bold">Active</strong></span>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <button
            onClick={() => router.push('/profile/review')}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs text-slate-700 dark:text-white/80 bg-slate-50 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-white/25 active:scale-95 transition-all font-semibold cursor-pointer shadow-sm"
          >
            <Edit3 className="w-3.5 h-3.5 text-slate-400 dark:text-white/40" /> Edit Details
          </button>
          <button
            onClick={() => router.push('/upload')}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#5b73ff]/30 text-xs text-white bg-[#5b73ff]/10 hover:bg-[#5b73ff]/20 hover:border-[#5b73ff]/50 active:scale-95 transition-all font-semibold cursor-pointer shadow-sm shadow-[#5b73ff]/5"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-white/60" /> Re-upload
          </button>
        </div>
      </div>

      {/* Grid columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* Left Column: Summary, Links, Skills */}
        <div className="md:col-span-1 space-y-8">
          
          {/* Summary Box */}
          <div className="profile-card bg-white/80 dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/10 transition-colors rounded-2xl p-6 space-y-4 backdrop-blur-xl shadow-md dark:shadow-xl">
            <h3 className="text-[10px] font-mono font-bold uppercase text-slate-400 dark:text-white/35 tracking-widest flex items-center gap-2">
              <Briefcase className="w-3.5 h-3.5 text-slate-400 dark:text-white/40" /> Summary
            </h3>
            <p className="text-xs text-slate-600 dark:text-white/50 leading-relaxed font-light">
              {profile.summary}
            </p>
          </div>

          {/* Links Box */}
          <div className="profile-card bg-white/80 dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/10 transition-colors rounded-2xl p-6 space-y-4 backdrop-blur-xl shadow-md dark:shadow-xl">
            <h3 className="text-[10px] font-mono font-bold uppercase text-slate-400 dark:text-white/35 tracking-widest flex items-center gap-2">
              <Link2 className="w-3.5 h-3.5 text-slate-400 dark:text-white/40" /> Socials & Links
            </h3>
            <div className="flex flex-col gap-2">
              {profile.githubUrl && (
                <a
                  href={profile.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.05] text-xs text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white hover:border-[#5b73ff]/30 hover:bg-[#5b73ff]/5 active:scale-[0.98] transition-all"
                >
                  <GithubIcon /> GitHub
                </a>
              )}
              {profile.linkedinUrl && (
                <a
                  href={profile.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.05] text-xs text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white hover:border-[#5b73ff]/30 hover:bg-[#5b73ff]/5 active:scale-[0.98] transition-all"
                >
                  <LinkedinIcon /> LinkedIn
                </a>
              )}
              {profile.portfolioUrl && (
                <a
                  href={profile.portfolioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.05] text-xs text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white hover:border-[#5b73ff]/30 hover:bg-[#5b73ff]/5 active:scale-[0.98] transition-all"
                >
                  <Globe className="w-4 h-4 text-slate-400 dark:text-white/45" /> Portfolio
                </a>
              )}
              {profile.leetcodeUrl && (
                <a
                  href={profile.leetcodeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.05] text-xs text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white hover:border-[#5b73ff]/30 hover:bg-[#5b73ff]/5 active:scale-[0.98] transition-all"
                >
                  LeetCode
                </a>
              )}
              
              {/* Other links */}
              {profile.otherLinks && profile.otherLinks.map((link: any, idx: number) => (
                <a
                  key={idx}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.05] text-xs text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white hover:border-[#5b73ff]/30 hover:bg-[#5b73ff]/5 active:scale-[0.98] transition-all"
                >
                  <Globe className="w-4 h-4 text-slate-400 dark:text-white/45" /> {link.label || 'Link'}
                </a>
              ))}
            </div>
          </div>

          {/* Skills Badges */}
          <div className="profile-card bg-white/80 dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/10 transition-colors rounded-2xl p-6 space-y-4 backdrop-blur-xl shadow-md dark:shadow-xl">
            <h3 className="text-[10px] font-mono font-bold uppercase text-slate-400 dark:text-white/35 tracking-widest flex items-center gap-2">
              <Code className="w-3.5 h-3.5 text-slate-400 dark:text-white/40" /> Skills & Tech
            </h3>
            <div className="space-y-5">
              {(profile.skills || []).map((skillCat: any, idx: number) => (
                <div key={idx} className="space-y-2">
                  <p className="text-[9px] text-slate-400 dark:text-white/25 font-mono uppercase tracking-wider font-bold">{skillCat.category}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {skillCat.skills.map((skill: string, sIdx: number) => (
                      <span
                        key={sIdx}
                        className="px-2.5 py-1 rounded-lg bg-[#5b73ff]/5 border border-[#5b73ff]/15 text-[10px] text-slate-600 dark:text-white/65 hover:border-[#5b73ff]/35 transition-colors font-mono"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: Education, Projects, Leadership */}
        <div className="md:col-span-2 space-y-8">
          
          {/* Education Timeline */}
          <div className="profile-card bg-white/80 dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/10 transition-colors rounded-2xl p-6 space-y-6 backdrop-blur-xl shadow-md dark:shadow-xl">
            <h3 className="text-[10px] font-mono font-bold uppercase text-slate-400 dark:text-white/35 tracking-widest flex items-center gap-2 border-b border-slate-200 dark:border-white/[0.05] pb-3">
              <GraduationCap className="w-4 h-4 text-slate-400 dark:text-white/40" /> Education
            </h3>
            
            <div className="space-y-6 pl-1">
              {(profile.education || []).map((edu: any, idx: number) => (
                <div key={idx} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#5b73ff] mt-1.5 shadow-[0_0_8px_#5b73ff]" />
                    {idx < profile.education.length - 1 && (
                      <div className="w-[1px] bg-slate-200 dark:bg-white/[0.07] flex-1 mt-2.5 mb-2.5" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{edu.institution}</h4>
                    <p className="text-xs text-slate-500 dark:text-white/50 leading-relaxed font-light">{edu.degree} &middot; {edu.fieldOfStudy}</p>
                    <div className="flex gap-3 text-[9px] font-mono text-slate-400 dark:text-white/30 pt-0.5">
                      <span>{edu.years}</span>
                      {edu.gpa && <span>·</span>}
                      {edu.gpa && <span className="text-[#00c781] font-bold">GPA: {edu.gpa}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Projects List */}
          <div className="profile-card bg-white/80 dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/10 transition-colors rounded-2xl p-6 space-y-6 backdrop-blur-xl shadow-md dark:shadow-xl">
            <h3 className="text-[10px] font-mono font-bold uppercase text-slate-400 dark:text-white/35 tracking-widest flex items-center gap-2 border-b border-slate-200 dark:border-white/[0.05] pb-3">
              <Code className="w-4 h-4 text-slate-400 dark:text-white/40" /> Projects
            </h3>
            
            <div className="space-y-6">
              {(profile.projects || []).map((proj: any, idx: number) => (
                <div key={idx} className="space-y-3 border-b border-slate-100 dark:border-white/[0.04] pb-5 last:border-b-0 last:pb-0">
                  <div className="flex justify-between items-start">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">{proj.name}</h4>
                    {proj.url && (
                      <a
                        href={proj.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[9px] text-[#5b73ff] hover:underline flex items-center gap-0.5 font-mono font-bold"
                      >
                        Project URL
                      </a>
                    )}
                  </div>
                  
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-500 dark:text-white/45 font-light leading-relaxed">
                    {proj.description.map((desc: string, descIdx: number) => (
                      <li key={descIdx}>{desc}</li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {proj.technologies.map((tech: string, tIdx: number) => (
                      <span
                        key={tIdx}
                        className="px-2 py-0.5 rounded-md bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05] text-[9px] text-[#5b73ff] font-mono font-medium"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Leadership Activities */}
          {profile.leadership && profile.leadership.length > 0 && (
            <div className="profile-card bg-white/80 dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/10 transition-colors rounded-2xl p-6 space-y-6 backdrop-blur-xl shadow-md dark:shadow-xl">
              <h3 className="text-[10px] font-mono font-bold uppercase text-slate-400 dark:text-white/35 tracking-widest flex items-center gap-2 border-b border-slate-200 dark:border-white/[0.05] pb-3">
                <Award className="w-4 h-4 text-slate-400 dark:text-white/40" /> Leadership & Activities
              </h3>
              
              <div className="space-y-6">
                {(profile.leadership || []).map((lead: any, idx: number) => (
                  <div key={idx} className="space-y-2 border-b border-slate-100 dark:border-white/[0.04] pb-5 last:border-b-0 last:pb-0">
                    <div className="flex justify-between items-start">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white tracking-tight">{lead.organization}</h4>
                      <span className="text-[9px] font-mono text-slate-400 dark:text-white/30">{lead.years}</span>
                    </div>
                    <p className="text-[10px] text-[#a78bfa] font-mono font-bold">{lead.role}</p>
                    
                    <ul className="list-disc pl-4 space-y-1.5 text-xs text-slate-500 dark:text-white/45 font-light leading-relaxed">
                      {lead.description.map((desc: string, descIdx: number) => (
                        <li key={descIdx}>{desc}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Certifications */}
          {profile.certifications && profile.certifications.length > 0 && (
            <div className="profile-card bg-white/80 dark:bg-[#0c0c0e]/80 border border-slate-200 dark:border-white/[0.06] hover:border-slate-300 dark:hover:border-white/10 transition-colors rounded-2xl p-6 space-y-6 backdrop-blur-xl shadow-md dark:shadow-xl">
              <h3 className="text-[10px] font-mono font-bold uppercase text-slate-400 dark:text-white/35 tracking-widest flex items-center gap-2 border-b border-slate-200 dark:border-white/[0.05] pb-3">
                <Award className="w-4 h-4 text-slate-400 dark:text-white/40" /> Certifications
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(profile.certifications || []).map((cert: any, idx: number) => (
                  <div key={idx} className="bg-slate-50 dark:bg-white/[0.005] border border-slate-200 dark:border-white/[0.05] rounded-xl p-4 space-y-1 hover:border-slate-300 dark:hover:border-white/10 transition-colors">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{cert.name}</h4>
                    <p className="text-[10px] text-slate-500 dark:text-white/40 font-light">{cert.issuer}</p>
                    <div className="flex justify-between items-center text-[9px] font-mono text-slate-400 dark:text-white/25 pt-1.5">
                      <span>{cert.date || 'Active'}</span>
                      {cert.credentialId && (
                        <span className="truncate max-w-[120px]">ID: {cert.credentialId}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  )
}
