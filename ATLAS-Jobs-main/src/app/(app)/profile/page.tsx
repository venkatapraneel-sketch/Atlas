'use client'

import { useQuery } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import { api } from '../../../../convex/_generated/api'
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
  
  const profile = useQuery(
    api.profiles.getVerified, 
    userId ? { clerkId: userId } : "skip"
  )

  if (!isLoaded || profile === undefined) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-[#5b73ff] animate-spin" />
        <span className="ml-3 text-sm text-white/50 font-mono">Loading profile...</span>
      </div>
    )
  }

  // If no verified profile exists, check if there's an unverified draft
  if (profile === null) {
    return (
      <div className="max-w-md mx-auto text-center py-16 bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-8">
        <FileText className="w-12 h-12 text-[#5b73ff] mx-auto mb-4 opacity-55" />
        <h2 className="text-xl font-bold mb-2">No Profile Found</h2>
        <p className="text-white/40 text-sm mb-6">Complete your profile onboarding to see matches and track job applications.</p>
        <div className="flex flex-col gap-3">
          <button
            onClick={() => router.push('/upload')}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5b73ff] hover:bg-[#4a62ee] transition-colors"
          >
            Upload Resume
          </button>
          <button
            onClick={() => router.push('/profile/review')}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white/60 hover:text-white border border-white/[0.06] hover:border-white/20 transition-all font-mono text-xs"
          >
            Check Unverified Drafts
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto select-text">
      {/* Profile Header Card */}
      <div className="relative bg-gradient-to-br from-[#0f0f0f] to-[#0a0a0a] border border-white/[0.06] rounded-2xl p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 overflow-hidden">
        {/* Glow effect */}
        <div className="absolute top-0 right-0 w-[200px] h-[200px] bg-[radial-gradient(circle_at_center,rgba(91,115,255,0.06),transparent_70%)] pointer-events-none -z-10" />

        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl font-bold tracking-tight">Candidate Profile</h1>
            <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold text-[#00c781] bg-[#00c781]/10 border border-[#00c781]/20">
              <CheckCircle className="w-3 h-3" /> Verified
            </span>
          </div>
          
          <div className="flex flex-wrap gap-4 text-xs font-mono text-white/40">
            <span>Experience: <strong className="text-white">{profile.experienceYears} Years</strong></span>
            <span>·</span>
            <span>Extracted: <strong className="text-white">{new Date(profile.metadata.extractedAt * 1000).toLocaleDateString()}</strong></span>
            <span>·</span>
            <span>Score Matchable: <strong className="text-[#00c781]">Active</strong></span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/profile/review')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.08] text-sm text-white/70 hover:text-white hover:border-white/20 transition-all font-semibold"
          >
            <Edit3 className="w-4 h-4" /> Edit Details
          </button>
          <button
            onClick={() => router.push('/upload')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.08] text-sm text-white/70 hover:text-white hover:border-white/20 transition-all font-semibold"
          >
            <Upload className="w-4 h-4" /> Re-upload
          </button>
        </div>
      </div>

      {/* Grid columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* Left Column: Summary, Links, Skills */}
        <div className="md:col-span-1 space-y-8">
          
          {/* Summary Box */}
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-4">
            <h3 className="text-xs font-mono uppercase text-white/30 tracking-wider flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5" /> Summary
            </h3>
            <p className="text-sm text-white/60 leading-relaxed font-light">
              {profile.summary}
            </p>
          </div>

          {/* Links Box */}
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-4">
            <h3 className="text-xs font-mono uppercase text-white/30 tracking-wider">Socials & Links</h3>
            <div className="flex flex-col gap-2.5">
              {profile.githubUrl && (
                <a
                  href={profile.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.05] text-xs text-white/70 hover:text-white hover:bg-white/[0.04] transition-all"
                >
                  <GithubIcon /> GitHub
                </a>
              )}
              {profile.linkedinUrl && (
                <a
                  href={profile.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.05] text-xs text-white/70 hover:text-white hover:bg-white/[0.04] transition-all"
                >
                  <LinkedinIcon /> LinkedIn
                </a>
              )}
              {profile.portfolioUrl && (
                <a
                  href={profile.portfolioUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.05] text-xs text-white/70 hover:text-white hover:bg-white/[0.04] transition-all"
                >
                  <Globe className="w-4 h-4" /> Portfolio
                </a>
              )}
              {profile.leetcodeUrl && (
                <a
                  href={profile.leetcodeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.05] text-xs text-white/70 hover:text-white hover:bg-white/[0.04] transition-all"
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
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.05] text-xs text-white/70 hover:text-white hover:bg-white/[0.04] transition-all"
                >
                  <Globe className="w-4 h-4" /> {link.label || 'Link'}
                </a>
              ))}
            </div>
          </div>

          {/* Skills Badges */}
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-4">
            <h3 className="text-xs font-mono uppercase text-white/30 tracking-wider">Skills & Technologies</h3>
            <div className="space-y-4">
              {profile.skills.map((skillCat: any, idx: number) => (
                <div key={idx} className="space-y-2">
                  <p className="text-[10px] text-white/20 font-mono uppercase">{skillCat.category}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {skillCat.skills.map((skill: string, sIdx: number) => (
                      <span
                        key={sIdx}
                        className="px-2 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] text-[10px] text-white/60 font-mono"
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
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-6">
            <h3 className="text-xs font-mono uppercase text-white/30 tracking-wider flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" /> Education
            </h3>
            
            <div className="space-y-6">
              {profile.education.map((edu: any, idx: number) => (
                <div key={idx} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#5b73ff] mt-1.5" />
                    {idx < profile.education.length - 1 && (
                      <div className="w-0.5 bg-white/[0.06] flex-1 mt-2 mb-2" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-white">{edu.institution}</h4>
                    <p className="text-xs text-white/60">{edu.degree} in {edu.fieldOfStudy}</p>
                    <div className="flex gap-3 text-[10px] font-mono text-white/35">
                      <span>{edu.years}</span>
                      {edu.gpa && <span>·</span>}
                      {edu.gpa && <span>GPA: {edu.gpa}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Projects List */}
          <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-6">
            <h3 className="text-xs font-mono uppercase text-white/30 tracking-wider flex items-center gap-1.5">
              <Code className="w-4 h-4" /> Projects
            </h3>
            
            <div className="space-y-6">
              {profile.projects.map((proj: any, idx: number) => (
                <div key={idx} className="space-y-3 border-b border-white/[0.04] pb-5 last:border-b-0 last:pb-0">
                  <div className="flex justify-between items-start">
                    <h4 className="text-sm font-semibold text-white">{proj.name}</h4>
                    {proj.url && (
                      <a
                        href={proj.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-[#5b73ff] hover:underline flex items-center gap-0.5 font-mono"
                      >
                        Project URL
                      </a>
                    )}
                  </div>
                  
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-white/55 font-light leading-relaxed">
                    {proj.description.map((desc: string, descIdx: number) => (
                      <li key={descIdx}>{desc}</li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-1 mt-2">
                    {proj.technologies.map((tech: string, tIdx: number) => (
                      <span
                        key={tIdx}
                        className="px-2 py-0.5 rounded bg-white/[0.02] border border-white/[0.05] text-[9px] text-[#5b73ff] font-mono"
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
            <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-6">
              <h3 className="text-xs font-mono uppercase text-white/30 tracking-wider flex items-center gap-1.5">
                <Award className="w-4 h-4" /> Leadership & Activities
              </h3>
              
              <div className="space-y-6">
                {profile.leadership.map((lead: any, idx: number) => (
                  <div key={idx} className="space-y-2 border-b border-white/[0.04] pb-5 last:border-b-0 last:pb-0">
                    <div className="flex justify-between items-start">
                      <h4 className="text-sm font-semibold text-white">{lead.organization}</h4>
                      <span className="text-[10px] font-mono text-white/35">{lead.years}</span>
                    </div>
                    <p className="text-xs text-[#00c781] font-mono">{lead.role}</p>
                    
                    <ul className="list-disc pl-4 space-y-1.5 text-xs text-white/55 font-light leading-relaxed">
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
            <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 space-y-6">
              <h3 className="text-xs font-mono uppercase text-white/30 tracking-wider flex items-center gap-1.5">
                <Award className="w-4 h-4" /> Certifications
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {profile.certifications.map((cert: any, idx: number) => (
                  <div key={idx} className="bg-white/[0.01] border border-white/[0.04] rounded-xl p-4 space-y-1">
                    <h4 className="text-xs font-semibold text-white">{cert.name}</h4>
                    <p className="text-[10px] text-white/50">{cert.issuer}</p>
                    <div className="flex justify-between items-center text-[9px] font-mono text-white/35 pt-1.5">
                      <span>{cert.date || 'Active'}</span>
                      {cert.credentialId && (
                        <span>ID: {cert.credentialId}</span>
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
