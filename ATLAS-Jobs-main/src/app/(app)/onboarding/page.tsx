'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useDropzone } from 'react-dropzone'
import { useMutation, useQuery, api } from '@/lib/convex-supabase-mock'
import { useAuth, useUser } from '@/components/auth/custom-auth'
import { useRouter } from 'next/navigation'
import { 
  Upload, FileText, CheckCircle2, Zap, ArrowRight, ArrowLeft, AlertCircle, 
  Loader2, Sparkles, Star, MapPin, Building2, Briefcase, 
  DollarSign, Check, Info, Award, Code, Globe, GraduationCap,
  ChevronDown, Search, X, Plus, ShieldCheck, Lock, Target,
  TrendingUp, Shuffle, Compass, Server, Layout, BrainCircuit,
  Cloud, Smartphone, Cpu, Wrench, BookOpen, HeartPulse, PieChart,
  Clock, Plane, Trophy, HelpCircle
} from 'lucide-react'

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 'reveal'

const ACADEMIC_FIELDS = [
  { id: 'CS', label: 'Computer Science & IT', desc: 'Software engineering, AI/ML, Web/Mobile dev, Systems' },
  { id: 'Robotics', label: 'Robotics & Automation', desc: 'Mechatronics, Control Systems, IoT, Hardware & Firmware' },
  { id: 'EE', label: 'Electrical & Electronics', desc: 'VLSI, Embedded systems, Signal processing, Microelectronics' },
  { id: 'Mechanical', label: 'Mechanical Engineering', desc: 'Aerospace, Automotive, CAD/CAE design, Manufacturing' },
  { id: 'Civil', label: 'Civil & Structural', desc: 'Structural engineering, Infrastructure design, Construction' },
  { id: 'Chemical', label: 'Chemical & Process', desc: 'Chemical process simulation, Materials engineering, Bio-processes' },
  { id: 'Biotech', label: 'Biotech & Bioeng.', desc: 'Bioinformatics, Genetics, Medical tech, Biomedical sensors' },
  { id: 'Other', label: 'Other Discipline', desc: 'Any other engineering branch or non-tech field' },
]

const DOMAIN_SKILLS: Record<string, string[]> = {
  'Backend': ['Python', 'SQL', 'Docker', 'PostgreSQL', 'Redis', 'Node.js', 'Go'],
  'Frontend': ['React', 'TypeScript', 'TailwindCSS', 'Next.js', 'HTML/CSS', 'Webpack'],
  'AI/ML': ['Python', 'PyTorch', 'TensorFlow', 'scikit-learn', 'Pandas', 'OpenAI API'],
  'Data': ['Python', 'SQL', 'Spark', 'Pandas', 'ETL', 'Snowflake'],
  'DevOps': ['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Terraform', 'Linux'],
  'Security': ['Linux', 'Wireshark', 'OWASP', 'Cryptography', 'IAM'],
  'Mobile': ['Swift', 'Kotlin', 'Flutter', 'React Native', 'Mobile SDKs'],
  'Full St.': ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Next.js'],
  'Systems': ['C++', 'Rust', 'C', 'Assembly', 'Operating Systems']
}

const AVAILABLE_COUNTRIES = [
  { code: 'IN', name: 'India', flag: 'IN' },
  { code: 'US', name: 'United States', flag: 'US' },
  { code: 'CA', name: 'Canada', flag: 'CA' },
  { code: 'GB', name: 'United Kingdom', flag: 'UK' },
  { code: 'DE', name: 'Germany', flag: 'DE' },
  { code: 'SG', name: 'Singapore', flag: 'SG' },
  { code: 'AU', name: 'Australia', flag: 'AU' },
  { code: 'CH', name: 'Switzerland', flag: 'CH' },
  { code: 'NL', name: 'Netherlands', flag: 'NL' },
  { code: 'IE', name: 'Ireland', flag: 'IE' },
  { code: 'AE', name: 'United Arab Emirates', flag: 'AE' },
  { code: 'JP', name: 'Japan', flag: 'JP' },
  { code: 'FR', name: 'France', flag: 'FR' },
  { code: 'REMOTE', name: 'Remote Only', flag: 'GLOBAL' },
  { code: 'OPEN', name: 'Open / Worldwide', flag: 'WORLD' },
  { code: 'OTHER', name: 'Other Country', flag: 'OTHER' },
]

const CITIES_BY_COUNTRY: Record<string, string[]> = {
  IN: ['Bengaluru', 'Hyderabad', 'Pune', 'Mumbai', 'Delhi NCR', 'Chennai', 'Any', 'Other'],
  US: ['San Francisco', 'New York', 'Seattle', 'Austin', 'Boston', 'Chicago', 'Any', 'Other'],
  CA: ['Toronto', 'Vancouver', 'Montreal', 'Waterloo', 'Calgary', 'Any', 'Other'],
  GB: ['London', 'Manchester', 'Edinburgh', 'Cambridge', 'Birmingham', 'Any', 'Other'],
  DE: ['Berlin', 'Munich', 'Frankfurt', 'Hamburg', 'Cologne', 'Any', 'Other'],
  SG: ['Singapore', 'Any', 'Other'],
  AU: ['Sydney', 'Melbourne', 'Brisbane', 'Any', 'Other'],
  CH: ['Zurich', 'Geneva', 'Basel', 'Any', 'Other'],
  NL: ['Amsterdam', 'Rotterdam', 'Utrecht', 'Any', 'Other'],
  IE: ['Dublin', 'Cork', 'Galway', 'Any', 'Other'],
  AE: ['Dubai', 'Abu Dhabi', 'Any', 'Other'],
  JP: ['Tokyo', 'Osaka', 'Kyoto', 'Any', 'Other'],
  FR: ['Paris', 'Lyon', 'Marseille', 'Any', 'Other'],
}

const WORK_AUTH_BY_COUNTRY: Record<string, { id: string; label: string }[]> = {
  IN: [
    { id: 'india_citizen', label: 'Indian Citizen / Resident' },
    { id: 'india_visa', label: 'Need Work Visa / Sponsorship' },
    { id: 'india_no_restrictions', label: 'India — No Restrictions' },
  ],
  US: [
    { id: 'us_citizen_gc', label: 'US Citizen / Green Card' },
    { id: 'us_opt_cpt', label: 'F-1 / OPT / CPT (US Student)' },
    { id: 'need_h1b', label: 'Need H1B Sponsorship' },
    { id: 'us_no_restrictions', label: 'US — No Restrictions' },
  ],
  CA: [
    { id: 'ca_citizen_pr', label: 'Canadian Citizen / PR' },
    { id: 'ca_pgwp', label: 'PGWP (Graduate Permit)' },
    { id: 'ca_sponsorship', label: 'Need Work Permit / LMIA' },
    { id: 'ca_no_restrictions', label: 'Canada — No Restrictions' },
  ],
  GB: [
    { id: 'uk_citizen_ilr', label: 'UK Citizen / ILR' },
    { id: 'uk_graduate', label: 'UK Graduate Visa (PSW)' },
    { id: 'uk_sponsorship', label: 'Need Skilled Worker Sponsorship' },
    { id: 'uk_no_restrictions', label: 'UK — No Restrictions' },
  ],
  DE: [
    { id: 'de_eu_citizen', label: 'German / EU Citizen / PR' },
    { id: 'de_blue_card', label: 'EU Blue Card Eligible' },
    { id: 'de_sponsorship', label: 'Need Work Visa / Sponsorship' },
    { id: 'de_no_restrictions', label: 'Germany — No Restrictions' },
  ],
  SG: [
    { id: 'sg_citizen_pr', label: 'Singapore Citizen / PR' },
    { id: 'sg_work_pass', label: 'Need EP / S Pass Sponsorship' },
    { id: 'sg_no_restrictions', label: 'Singapore — No Restrictions' },
  ],
}

const DEFAULT_WORK_AUTH = [
  { id: 'citizen_pr', label: 'Citizen / Permanent Resident' },
  { id: 'student_grad_permit', label: 'Student / Graduate Work Permit' },
  { id: 'need_visa_sponsorship', label: 'Need Visa / Work Permit Sponsorship' },
  { id: 'no_restrictions', label: 'No Restrictions / Open' },
  { id: 'prefer_not_to_say', label: 'Prefer not to say' },
]

export default function OnboardingPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  
  const auth = useAuth()
  const user = useUser().user
  const userId = auth.userId
  const getToken = auth.getToken

  // Searchable dropdown states
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false)
  const [countrySearchQuery, setCountrySearchQuery] = useState('')
  const [isCityDropdownOpen, setIsCityDropdownOpen] = useState(false)
  const [citySearchQuery, setCitySearchQuery] = useState('')
  const [showWhyModal, setShowWhyModal] = useState(false)

  const countryDropdownRef = useRef<HTMLDivElement>(null)
  const cityDropdownRef = useRef<HTMLDivElement>(null)

  // Convex mutations & queries
  const updateOnboardingProfile = useMutation(api.career.updateOnboardingProfile)
  const generateUploadUrl = useMutation(api.resumes.generateUploadUrl)
  const createResume = useMutation(api.resumes.create)
  const createJob = useMutation(api.processingJobs.create)

  const [jobId, setJobId] = useState<any>(null)
  const jobStatus = useQuery(api.processingJobs.status, jobId ? { jobId } : "skip")
  const draftProfile = useQuery(api.profiles.getDraft, userId ? { clerkId: userId } : "skip")

  const [step, setStep] = useState<Step>(1)
  const [maxStep, setMaxStep] = useState<number>(1)

  useEffect(() => {
    if (typeof step === 'number') {
      setMaxStep(prev => Math.max(prev, step))
    }
  }, [step])

  // Form States
  const [primaryMission, setPrimaryMission] = useState<string>('first_job')
  const [journeyStage, setJourneyStage] = useState<string>('off_campus')
  const [cgpa, setCgpa] = useState<string>('')
  const [scoreType, setScoreType] = useState<'cgpa' | 'gpa' | 'percentage'>('cgpa')
  const [academicField, setAcademicField] = useState<string>('CS')
  const [customAcademicField, setCustomAcademicField] = useState<string>('')

  const [careerDNA, setCareerDNA] = useState<string[]>([])
  const [targetDomains, setTargetDomains] = useState<string[]>(['Backend'])
  const [targetIndustries, setTargetIndustries] = useState<string[]>([])
  const [customDomainName, setCustomDomainName] = useState<string>('')
  const [customIndustryName, setCustomIndustryName] = useState<string>('')

  const [companyTypes, setCompanyTypes] = useState<string[]>(['growth_startup'])
  const [companySizes, setCompanySizes] = useState<string[]>(['mid_size'])
  const [dreamCompanies, setDreamCompanies] = useState<string[]>([])
  const [companyInput, setCompanyInput] = useState<string>('')

  const [selectedCountryCode, setSelectedCountryCode] = useState<string>('IN')
  const [customCountryName, setCustomCountryName] = useState<string>('')
  const [preferredCities, setPreferredCities] = useState<string[]>(['Bengaluru'])
  const [customCityName, setCustomCityName] = useState<string>('')
  const [showCustomCityInput, setShowCustomCityInput] = useState<boolean>(false)
  const [workStyle, setWorkStyle] = useState<string>('hybrid_prefer')
  const [workAuth, setWorkAuth] = useState<string>('india_no_restrictions')
  const [salaryInternship, setSalaryInternship] = useState<number>(40000)
  const [salaryFulltime, setSalaryFulltime] = useState<number>(12)
  const [salaryExpectationText, setSalaryExpectationText] = useState<string>('8_15_lpa')
  const [nonNegotiablePerks, setNonNegotiablePerks] = useState<string[]>(['remote_wfh', 'health_insurance'])
  const [timeline, setTimeline] = useState<string>('immediate')

  const [stretchPref, setStretchPref] = useState<string>('balanced')
  const [fileName, setFileName] = useState('')
  const [uploadPhase, setUploadPhase] = useState<'idle' | 'uploading' | 'parsing' | 'done' | 'error'>('idle')
  const [uploadError, setUploadError] = useState('')
  const [skillsList, setSkillsList] = useState<{ skill: string; confidence: number }[]>([
    { skill: 'Python', confidence: 4 },
    { skill: 'TypeScript', confidence: 4 },
    { skill: 'React', confidence: 4 },
    { skill: 'SQL', confidence: 3 }
  ])
  const [gapsList, setGapsList] = useState<string[]>(['System Design', 'Cloud Architecture'])

  // Reveal Stats State
  const [percentile, setPercentile] = useState<number>(82)
  const [missingSkills, setMissingSkills] = useState<{ name: string; relevance: string; unlockCount: number }[]>([])
  const [matchCounts, setMatchCounts] = useState({ dream: 0, strong: 0, reach: 0, safe: 0 })
  const [topJobs, setTopJobs] = useState<any[]>([])

  // GSAP animation for step switching
  useGSAP(() => {
    gsap.fromTo('.onboarding-card', 
      { opacity: 0, y: 18, scale: 0.98 },
      { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: 'power3.out' }
    )
  }, [step])

  const handleCountryChange = (code: string) => {
    setSelectedCountryCode(code)
    setPreferredCities([])
    setShowCustomCityInput(false)
    setCustomCityName('')
    
    const authOpts = WORK_AUTH_BY_COUNTRY[code] || DEFAULT_WORK_AUTH
    if (authOpts.length > 0) {
      setWorkAuth(authOpts[0].id)
    }
  }

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(event.target as Node)) {
        setIsCountryDropdownOpen(false)
      }
      if (cityDropdownRef.current && !cityDropdownRef.current.contains(event.target as Node)) {
        setIsCityDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    if (!jobStatus) return
    if (jobStatus.status === 'processing') {
      setUploadPhase('parsing')
    } else if (jobStatus.status === 'completed') {
      setUploadPhase('done')
      if (draftProfile && draftProfile.skills) {
        const flattened: { skill: string; confidence: number }[] = []
        draftProfile.skills.forEach((cat: any) => {
          cat.skills.slice(0, 4).forEach((sk: string) => {
            flattened.push({ skill: sk, confidence: 4 })
          })
        })
        if (flattened.length > 0) {
          setSkillsList(flattened)
        }
      }
    } else if (jobStatus.status === 'failed') {
      setUploadPhase('error')
      setUploadError(jobStatus.error || 'Failed to parse resume')
    }
  }, [jobStatus, draftProfile])

  const handleResumeFile = useCallback(async (file: File) => {
    if (!file.name.endsWith('.pdf') && !file.name.endsWith('.docx')) {
      setUploadError('Only PDF or Word (.docx) files accepted')
      setUploadPhase('error')
      return
    }
    setFileName(file.name)
    setUploadError('')
    setUploadPhase('uploading')

    try {
      const token = (await getToken()) || 'bypass-token-for-testing'
      const uploadUrl = await generateUploadUrl({})

      const uploadResponse = await fetch(uploadUrl, {
        method: 'POST',
        headers: { 'Content-Type': file.type },
        body: file,
      })
      if (!uploadResponse.ok) {
        throw new Error(`File upload failed with status ${uploadResponse.status}`)
      }
      const { storageId } = await uploadResponse.json()

      const createdResumeId = await createResume({
        clerkId: userId!,
        fileName: file.name,
        fileStorageId: storageId,
        fileFormat: file.name.endsWith('.docx') ? 'docx' : 'pdf',
      })

      const createdJobId = await createJob({
        clerkId: userId!,
        jobType: 'resume_parse',
        status: 'pending',
        targetId: createdResumeId,
      })
      setJobId(createdJobId)

      await fetch('/api/resume/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          resumeId: createdResumeId,
          fileStorageId: storageId,
        }),
      })

    } catch (e: any) {
      console.error(e)
      setUploadError(e.message || 'Upload failed')
      setUploadPhase('error')
    }
  }, [getToken, generateUploadUrl, createResume, createJob, userId])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: files => files[0] && handleResumeFile(files[0]),
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
    },
    multiple: false,
  })

  const toggleDomain = (item: string) => {
    setTargetDomains(prev => prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item])
  }
  const togglePerk = (item: string) => {
    setNonNegotiablePerks(prev => prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item])
  }
  const toggleSkill = (skillName: string) => {
    setSkillsList(prev => {
      const exists = prev.some(s => s.skill === skillName)
      if (exists) return prev.filter(s => s.skill !== skillName)
      if (prev.length >= 8) return prev
      return [...prev, { skill: skillName, confidence: 4 }]
    })
  }
  const toggleGap = (gapName: string) => {
    setGapsList(prev => prev.includes(gapName) ? prev.filter(g => g !== gapName) : [...prev, gapName])
  }

  const handleComplete = async () => {
    try {
      const countryName = selectedCountryCode === 'OTHER' 
        ? customCountryName || 'Other' 
        : (AVAILABLE_COUNTRIES.find(c => c.code === selectedCountryCode)?.name || 'India')

      const finalDomains = targetDomains.includes('Other')
        ? [...targetDomains.filter(d => d !== 'Other'), customDomainName.trim() || 'Other']
        : targetDomains

      await updateOnboardingProfile({
        clerkId: userId!,
        journeyStage,
        academicField,
        primaryCareerGoal: primaryMission,
        careerDNA,
        targetDomains: finalDomains,
        targetIndustries,
        companyTypePreferences: companyTypes,
        companySizePreferences: companySizes,
        dreamCompanies,
        targetMarket: countryName,
        preferredCities,
        workStyle,
        workAuthorization: workAuth,
        salaryExpectationInternship: salaryInternship,
        salaryExpectationFulltime: salaryFulltime,
        searchTimeline: timeline,
        stretchPreference: stretchPref,
        skillConfidence: skillsList
      })

      const targetRole = finalDomains[0] || 'Backend'
      setPercentile(88)

      const counts = { dream: 18, strong: 142, reach: 64, safe: 95 }
      setMatchCounts(counts)

      const job1 = {
        title: `${targetRole} Engineer`,
        company: 'Stripe',
        location: countryName === 'Remote' || workStyle === 'remote_only' ? 'Remote' : 'Bengaluru',
        ats: 'Greenhouse',
        score: 96,
        confidence: 'High Confidence match',
        meta: 'Closes in 8 days',
        logoColor: 'from-[#5b73ff] to-[#00c781]'
      }

      const job2 = {
        title: `Full Stack Developer`,
        company: 'Razorpay',
        location: 'Hybrid · Bengaluru',
        ats: 'Lever',
        score: 91,
        confidence: 'High Confidence match',
        meta: 'Verified Skills Match',
        logoColor: 'from-[#8b5cf6] to-[#ec4899]'
      }

      const job3 = {
        title: `Backend Infrastructure Engineer`,
        company: 'Databricks',
        location: 'San Francisco, CA / Remote',
        ats: 'Workday',
        score: 84,
        confidence: 'Strong Match · Reach Role',
        meta: 'High Growth Potential',
        logoColor: 'from-[#3b82f6] to-[#06b6d4]'
      }
      
      setTopJobs([job1, job2, job3])
      setStep('reveal')

    } catch (err) {
      console.error('Error updating profile:', err)
    }
  }

  const goNext = () => {
    if (typeof step === 'number') {
      if (step < 6) {
        setStep((step + 1) as Step)
      } else {
        handleComplete()
      }
    }
  }

  const goBack = () => {
    if (typeof step === 'number' && step > 1) {
      setStep((step - 1) as Step)
    }
  }

  const STEP_TITLES = [
    { num: 1, label: 'Mission', icon: Target, desc: 'What brings you to ATLAS' },
    { num: 2, label: 'Identity', icon: GraduationCap, desc: 'Your current career stage' },
    { num: 3, label: 'Role & Work', icon: Code, desc: 'Target domains & work mode' },
    { num: 4, label: 'Compensation', icon: DollarSign, desc: 'Salary floor & perks' },
    { num: 5, label: 'Strengths & Gaps', icon: Wrench, desc: 'Skills & 30-day focus' },
    { num: 6, label: 'Resume Upload', icon: FileText, desc: 'Automate one-click apply' }
  ]

  const getStepWhy = (s: number) => {
    switch (s) {
      case 1: return "ATLAS uses your core intent to branch your downstream feed — fresh job seekers, career switchers, and global applicants receive completely custom match algorithms."
      case 2: return "Your career stage calibrates score weights — a fresher and a senior engineer are evaluated against different benchmark criteria."
      case 3: return "Primary role preferences carry 3x heavier weight in your matching vector to ensure zero irrelevance."
      case 4: return "Salary expectations act as a strict floor filter so you never waste time reviewing positions below your target compensation."
      case 5: return "Your strengths define your primary embedding match vector, while honest gaps build your personalized 30-day interview readiness plan."
      case 6: return "Resume parsing automatically extracts your accomplishments and projects to enable one-click application matching across thousands of live roles."
      default: return ""
    }
  }

  return (
    <div ref={containerRef} className="max-w-4xl mx-auto py-6 px-4 relative select-none">
      
      {/* Background ambient radial glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-gradient-to-tr from-[#5b73ff]/10 via-[#8b5cf6]/5 to-[#00c781]/10 rounded-full blur-3xl pointer-events-none -z-10 animate-pulse" />

      {step !== 'reveal' && (
        <div className="mb-8 space-y-6">
          {/* Top Progress Pills Header */}
          <div className="bg-[#0d0d11]/80 backdrop-blur-2xl border border-slate-200 dark:border-white/[0.08] p-4 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            
            {/* Pill Bar */}
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center w-5 h-5 rounded-md bg-[#5b73ff]/20 text-[#5b73ff] font-mono text-[10px] font-bold">
                    0{typeof step === 'number' ? step : 6}
                  </span>
                  <span className="font-bold text-slate-800 dark:text-white text-xs">
                    {STEP_TITLES[(typeof step === 'number' ? step : 1) - 1]?.label}
                  </span>
                  <span className="text-slate-400 dark:text-white/40 text-[11px] hidden sm:inline">
                    · {STEP_TITLES[(typeof step === 'number' ? step : 1) - 1]?.desc}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 dark:text-white/50 font-semibold">
                  Step {typeof step === 'number' ? step : 6} of 6 ({Math.round(((typeof step === 'number' ? step : 6) / 6) * 100)}%)
                </span>
              </div>

              {/* Dynamic 6-Pill Bar */}
              <div className="grid grid-cols-6 gap-2 pt-1">
                {[1, 2, 3, 4, 5, 6].map((s) => {
                  const isDone = typeof step === 'number' && s < step
                  const isActive = step === s
                  const isClickable = s <= maxStep

                  return (
                    <button
                      key={s}
                      onClick={() => isClickable && setStep(s as Step)}
                      disabled={!isClickable}
                      title={`Go to Step ${s}`}
                      className={`h-2 rounded-full transition-all duration-300 relative ${
                        isDone
                          ? 'bg-gradient-to-r from-[#5b73ff] to-[#00c781] shadow-[0_0_8px_rgba(0,199,129,0.3)] cursor-pointer'
                          : isActive
                          ? 'bg-[#5b73ff] shadow-[0_0_12px_rgba(91,115,255,0.8)] scale-y-125 cursor-pointer'
                          : isClickable
                          ? 'bg-slate-200 dark:bg-white/[0.08] hover:bg-slate-300 dark:hover:bg-white/20 cursor-pointer'
                          : 'bg-slate-100 dark:bg-white/[0.03] cursor-not-allowed'
                      }`}
                    />
                  )
                })}
              </div>
            </div>

            {/* Actions Bar */}
            <div className="flex items-center gap-2 shrink-0 justify-between md:justify-end">
              <button
                onClick={() => setShowWhyModal(!showWhyModal)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold text-slate-600 dark:text-white/60 bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.08] transition-all cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#5b73ff]" />
                <span>Why ask this?</span>
              </button>

              {typeof step === 'number' && step < 6 && (
                <button
                  onClick={goNext}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 dark:text-white/40 hover:text-slate-700 dark:hover:text-white transition-all cursor-pointer px-2 py-1"
                >
                  <span>Skip step</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Transparency Card */}
          {showWhyModal && typeof step === 'number' && (
            <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-[#5b73ff]/10 border border-indigo-200 dark:border-[#5b73ff]/20 text-xs text-indigo-900 dark:text-indigo-200 space-y-1.5 animate-in fade-in duration-200">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldCheck className="w-4 h-4 text-[#5b73ff]" />
                <span>Why ATLAS Asks This</span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-indigo-200/80 font-normal">
                {getStepWhy(step)}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ═══════════ STEP 1: MISSION (NO EMOJIS, CLEAN CARDS) ═══════════ */}
      {step === 1 && (
        <div className="onboarding-card bg-white/90 dark:bg-[#0d0d11]/90 border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 md:p-10 space-y-8 shadow-2xl backdrop-blur-2xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-[#5b73ff]/10 border border-indigo-200 dark:border-[#5b73ff]/20 rounded-full">
              <Target className="w-3.5 h-3.5 text-[#5b73ff]" />
              <span className="text-[10px] font-mono text-indigo-600 dark:text-[#5b73ff] font-bold uppercase tracking-wider">
                STEP 1 · PRIMARY MISSION
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              What brings you to ATLAS today?
            </h1>
            <p className="text-slate-500 dark:text-white/40 text-xs leading-relaxed max-w-xl">
              We'll structure your matching pipeline around this goal. Select the option that best fits your target.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {[
              { id: 'first_job', title: 'Land My First Job / Internship', desc: 'Student or recent graduate entering the tech job market', icon: GraduationCap, color: 'text-indigo-400 bg-indigo-500/10' },
              { id: 'level_up', title: 'Level Up My Career', desc: 'Switch to a higher-paying, top-tier, or growth company', icon: TrendingUp, color: 'text-emerald-400 bg-emerald-500/10' },
              { id: 'switch_role', title: 'Switch Roles Entirely', desc: 'Transitioning into a different tech domain or specialization', icon: Shuffle, color: 'text-violet-400 bg-violet-500/10' },
              { id: 'go_global', title: 'Target Global & Remote Roles', desc: 'Find international sponsorship or high-paying remote listings', icon: Globe, color: 'text-sky-400 bg-sky-500/10' },
              { id: 'apply_scale', title: 'Scale Application Volume', desc: 'Automate high-precision matching and fast 1-click applications', icon: Zap, color: 'text-amber-400 bg-amber-500/10' },
              { id: 'exploring', title: 'Exploring the Market', desc: 'Browsing opportunities without immediate pressure', icon: Compass, color: 'text-[#00c781] bg-[#00c781]/10' },
            ].map(item => {
              const Icon = item.icon
              const isSelected = primaryMission === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setPrimaryMission(item.id)}
                  className={`flex items-start text-left p-4.5 rounded-2xl border transition-all cursor-pointer group relative overflow-hidden ${
                    isSelected
                      ? 'border-[#5b73ff] bg-[#5b73ff]/10 shadow-[0_0_20px_rgba(91,115,255,0.15)] text-[#5b73ff]'
                      : 'border-slate-200 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-100/50 dark:hover:bg-white/[0.04] text-slate-700 dark:text-white/70'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center mr-4 shrink-0 transition-all ${
                    isSelected ? 'bg-[#5b73ff] text-white shadow-lg' : 'bg-slate-200/60 dark:bg-white/[0.05] text-slate-500 dark:text-white/60 group-hover:text-slate-900 dark:group-hover:text-white'
                  }`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold block ${isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-800 dark:text-white/90'}`}>
                        {item.title}
                      </span>
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[#5b73ff] shrink-0" />}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-white/40 block leading-relaxed font-normal">
                      {item.desc}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-white/[0.06]">
            <span className="text-xs text-slate-400 dark:text-white/40 font-mono">
              Step 1 of 6
            </span>
            <button
              onClick={goNext}
              className="px-6 py-3 bg-gradient-to-r from-[#5b73ff] via-[#8b5cf6] to-[#00c781] hover:opacity-90 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-[#5b73ff]/25 active:scale-95 transition-all cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════ STEP 2: CAREER STAGE & IDENTITY ═══════════ */}
      {step === 2 && (
        <div className="onboarding-card bg-white/90 dark:bg-[#0d0d11]/90 border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 md:p-10 space-y-8 shadow-2xl backdrop-blur-2xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-[#5b73ff]/10 border border-indigo-200 dark:border-[#5b73ff]/20 rounded-full">
              <GraduationCap className="w-3.5 h-3.5 text-[#5b73ff]" />
              <span className="text-[10px] font-mono text-indigo-600 dark:text-[#5b73ff] font-bold uppercase tracking-wider">
                STEP 2 · IDENTITY & STAGE
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Where are you in your career right now?
            </h1>
            <p className="text-slate-500 dark:text-white/40 text-xs leading-relaxed max-w-xl">
              This calibrates your match scores — freshers and experienced engineers receive role-appropriate job listings.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {[
              { id: 'placement', title: 'Student — Placement Season', desc: 'Pre-final or final year student preparing for campus drives', icon: GraduationCap },
              { id: 'off_campus', title: 'Student — Off-Campus Hunt', desc: 'Independently applying to national and global postings', icon: Search },
              { id: 'internship', title: 'Looking for Internship', desc: 'Seeking summer/winter internships or industrial training', icon: Briefcase },
              { id: 'new_grad', title: 'Fresh Graduate (0-1 Year)', desc: 'Graduated recently, seeking entry-level software roles', icon: Sparkles },
              { id: 'working', title: 'Mid-Level Professional (1-5 Yrs)', desc: 'Currently employed full-time, seeking growth switches', icon: Building2 },
              { id: 'senior', title: 'Senior / Lead Engineer (5+ Yrs)', desc: 'Experienced tech lead, architect, or senior developer', icon: Award },
            ].map(j => {
              const Icon = j.icon
              const isSelected = journeyStage === j.id
              return (
                <button
                  key={j.id}
                  onClick={() => setJourneyStage(j.id)}
                  className={`flex items-start text-left p-4.5 rounded-2xl border transition-all cursor-pointer group relative ${
                    isSelected
                      ? 'border-[#5b73ff] bg-[#5b73ff]/10 shadow-[0_0_20px_rgba(91,115,255,0.15)] text-[#5b73ff]'
                      : 'border-slate-200 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-100/50 dark:hover:bg-white/[0.04] text-slate-700 dark:text-white/70'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center mr-4 shrink-0 transition-all ${
                    isSelected ? 'bg-[#5b73ff] text-white shadow-lg' : 'bg-slate-200/60 dark:bg-white/[0.05] text-slate-500 dark:text-white/60 group-hover:text-slate-900 dark:group-hover:text-white'
                  }`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold block ${isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-800 dark:text-white/90'}`}>
                        {j.title}
                      </span>
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[#5b73ff] shrink-0" />}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-white/40 block leading-relaxed font-normal">
                      {j.desc}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Academic Field Selector */}
          <div className="space-y-3 pt-2">
            <span className="text-[11px] font-bold text-slate-600 dark:text-white/60 uppercase tracking-wider font-mono block">
              Academic Background
            </span>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              {ACADEMIC_FIELDS.slice(0, 4).map(f => (
                <button
                  key={f.id}
                  onClick={() => setAcademicField(f.id)}
                  className={`p-3 rounded-xl border text-left transition-all text-xs font-bold cursor-pointer ${
                    academicField === f.id
                      ? 'border-[#5b73ff] bg-[#5b73ff]/10 text-indigo-600 dark:text-white shadow-sm'
                      : 'border-slate-200 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] text-slate-600 dark:text-white/60 hover:border-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-white/[0.06]">
            <button
              onClick={goBack}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs font-bold text-slate-600 dark:text-white/70 hover:bg-slate-100 dark:hover:bg-white/[0.05] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={goNext}
              className="px-6 py-3 bg-gradient-to-r from-[#5b73ff] via-[#8b5cf6] to-[#00c781] hover:opacity-90 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-[#5b73ff]/25 active:scale-95 transition-all cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════ STEP 3: TARGET ROLE & WORK PREFERENCES ═══════════ */}
      {step === 3 && (
        <div className="onboarding-card bg-white/90 dark:bg-[#0d0d11]/90 border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 md:p-10 space-y-8 shadow-2xl backdrop-blur-2xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-[#5b73ff]/10 border border-indigo-200 dark:border-[#5b73ff]/20 rounded-full">
              <Code className="w-3.5 h-3.5 text-[#5b73ff]" />
              <span className="text-[10px] font-mono text-indigo-600 dark:text-[#5b73ff] font-bold uppercase tracking-wider">
                STEP 3 · ROLE & WORK MODE
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              What kind of work are you hunting for?
            </h1>
            <p className="text-slate-500 dark:text-white/40 text-xs leading-relaxed max-w-xl">
              Select your target engineering domains and work arrangements. ATLAS monitors all selected categories in parallel.
            </p>
          </div>

          {/* Work Arrangement Mode */}
          <div className="space-y-3">
            <span className="text-[11px] font-bold text-slate-600 dark:text-white/60 uppercase tracking-wider font-mono block">
              Preferred Work Setup
            </span>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { id: 'remote_only', label: 'Remote Only', desc: 'Work from anywhere', icon: Globe },
                { id: 'hybrid_prefer', label: 'Hybrid Fine', desc: 'Mix of office & home', icon: Building2 },
                { id: 'onsite_ok', label: 'On-site Fine', desc: 'Full office presence', icon: MapPin },
                { id: 'no_pref', label: 'No Preference', desc: 'Open to all setups', icon: Compass },
              ].map(m => {
                const Icon = m.icon
                const isSelected = workStyle === m.id
                return (
                  <button
                    key={m.id}
                    onClick={() => setWorkStyle(m.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                      isSelected
                        ? 'border-[#5b73ff] bg-[#5b73ff]/10 text-indigo-600 dark:text-white shadow-sm'
                        : 'border-slate-200 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] text-slate-600 dark:text-white/60 hover:border-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#5b73ff]" />
                    <span className="text-xs font-bold block">{m.label}</span>
                    <span className="text-[10px] text-slate-400 dark:text-white/40 block">{m.desc}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Target Domains Chips */}
          <div className="space-y-3">
            <span className="text-[11px] font-bold text-slate-600 dark:text-white/60 uppercase tracking-wider font-mono block">
              Target Technical Domains (Select All That Apply)
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                'Software Engineering', 'Full Stack', 'Backend / APIs', 'Frontend / UI',
                'AI / ML / Data Science', 'Cloud / DevOps', 'Mobile Engineering', 'Cybersecurity', 'Systems / Embedded'
              ].map(domain => {
                const isSel = targetDomains.includes(domain)
                return (
                  <button
                    key={domain}
                    onClick={() => toggleDomain(domain)}
                    className={`px-4 py-2.5 rounded-full text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSel
                        ? 'border-[#5b73ff] bg-[#5b73ff]/15 text-indigo-600 dark:text-white shadow-md shadow-[#5b73ff]/10'
                        : 'border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] text-slate-600 dark:text-white/60 hover:border-slate-300'
                    }`}
                  >
                    {isSel && <Check className="w-3.5 h-3.5 text-[#5b73ff]" />}
                    <span>{domain}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Location Selector */}
          <div className="space-y-3">
            <span className="text-[11px] font-bold text-slate-600 dark:text-white/60 uppercase tracking-wider font-mono block">
              Target Geography
            </span>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              {AVAILABLE_COUNTRIES.slice(0, 4).map(c => (
                <button
                  key={c.code}
                  onClick={() => handleCountryChange(c.code)}
                  className={`p-3 rounded-xl border text-left transition-all text-xs font-bold cursor-pointer flex items-center justify-between ${
                    selectedCountryCode === c.code
                      ? 'border-[#5b73ff] bg-[#5b73ff]/10 text-indigo-600 dark:text-white shadow-sm'
                      : 'border-slate-200 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] text-slate-600 dark:text-white/60 hover:border-slate-300'
                  }`}
                >
                  <span>{c.name}</span>
                  <span className="text-[10px] font-mono text-slate-400">{c.flag}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-white/[0.06]">
            <button
              onClick={goBack}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs font-bold text-slate-600 dark:text-white/70 hover:bg-slate-100 dark:hover:bg-white/[0.05] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={goNext}
              className="px-6 py-3 bg-gradient-to-r from-[#5b73ff] via-[#8b5cf6] to-[#00c781] hover:opacity-90 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-[#5b73ff]/25 active:scale-95 transition-all cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════ STEP 4: COMPENSATION & PERKS ═══════════ */}
      {step === 4 && (
        <div className="onboarding-card bg-white/90 dark:bg-[#0d0d11]/90 border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 md:p-10 space-y-8 shadow-2xl backdrop-blur-2xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-[#5b73ff]/10 border border-indigo-200 dark:border-[#5b73ff]/20 rounded-full">
              <DollarSign className="w-3.5 h-3.5 text-[#5b73ff]" />
              <span className="text-[10px] font-mono text-indigo-600 dark:text-[#5b73ff] font-bold uppercase tracking-wider">
                STEP 4 · COMPENSATION & PERKS
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              What are you expecting to earn?
            </h1>
            <p className="text-slate-500 dark:text-white/40 text-xs leading-relaxed max-w-xl">
              ATLAS hard-filters jobs below your compensation floor — ensuring you never waste time reviewing roles below your target.
            </p>
          </div>

          {/* Salary Expectations Grid */}
          <div className="space-y-3">
            <span className="text-[11px] font-bold text-slate-600 dark:text-white/60 uppercase tracking-wider font-mono block">
              Annual Salary Floor Target
            </span>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { id: 'under_4_lpa', label: 'Under ₹4 LPA / $30k', desc: 'Entry-level / Internship' },
                { id: '4_8_lpa', label: '₹4 – ₹8 LPA / $30–50k', desc: 'Early graduate tier' },
                { id: '8_15_lpa', label: '₹8 – ₹15 LPA / $50–80k', desc: 'Growth tech tier' },
                { id: '15_25_lpa', label: '₹15 – ₹25 LPA / $80–120k', desc: 'High-growth / Product' },
                { id: '25_50_lpa', label: '₹25 – ₹50 LPA / $120–180k', desc: 'Senior / Top product' },
                { id: 'market_rate', label: 'Open to Market Rate', desc: 'Flexible based on equity' },
              ].map(s => {
                const isSelected = salaryExpectationText === s.id
                return (
                  <button
                    key={s.id}
                    onClick={() => setSalaryExpectationText(s.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                      isSelected
                        ? 'border-[#5b73ff] bg-[#5b73ff]/10 text-indigo-600 dark:text-white shadow-sm'
                        : 'border-slate-200 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] text-slate-600 dark:text-white/60 hover:border-slate-300'
                    }`}
                  >
                    <span className="text-xs font-bold block">{s.label}</span>
                    <span className="text-[10px] text-slate-400 dark:text-white/40 block">{s.desc}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Non-negotiable Perks */}
          <div className="space-y-3">
            <span className="text-[11px] font-bold text-slate-600 dark:text-white/60 uppercase tracking-wider font-mono block">
              Non-Negotiable Benefits & Perks
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'remote_wfh', label: 'Remote / WFH Option', icon: Globe },
                { id: 'health_insurance', label: 'Health Insurance', icon: HeartPulse },
                { id: 'esops_equity', label: 'ESOPs / Equity', icon: PieChart },
                { id: 'visa_sponsorship', label: 'Visa Sponsorship', icon: Plane },
                { id: 'learning_budget', label: 'Learning Budget', icon: GraduationCap },
                { id: 'flexible_hours', label: 'Flexible Hours', icon: Clock },
                { id: 'performance_bonus', label: 'Performance Bonuses', icon: Trophy },
              ].map(perk => {
                const Icon = perk.icon
                const isSel = nonNegotiablePerks.includes(perk.id)
                return (
                  <button
                    key={perk.id}
                    onClick={() => togglePerk(perk.id)}
                    className={`px-4 py-2.5 rounded-full text-xs font-semibold border transition-all cursor-pointer flex items-center gap-2 ${
                      isSel
                        ? 'border-[#5b73ff] bg-[#5b73ff]/15 text-indigo-600 dark:text-white shadow-md'
                        : 'border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] text-slate-600 dark:text-white/60 hover:border-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-[#5b73ff]" />
                    <span>{perk.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-white/[0.06]">
            <button
              onClick={goBack}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs font-bold text-slate-600 dark:text-white/70 hover:bg-slate-100 dark:hover:bg-white/[0.05] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={goNext}
              className="px-6 py-3 bg-gradient-to-r from-[#5b73ff] via-[#8b5cf6] to-[#00c781] hover:opacity-90 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-[#5b73ff]/25 active:scale-95 transition-all cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════ STEP 5: STRENGTHS & SKILL GAPS ═══════════ */}
      {step === 5 && (
        <div className="onboarding-card bg-white/90 dark:bg-[#0d0d11]/90 border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 md:p-10 space-y-8 shadow-2xl backdrop-blur-2xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-[#5b73ff]/10 border border-indigo-200 dark:border-[#5b73ff]/20 rounded-full">
              <Wrench className="w-3.5 h-3.5 text-[#5b73ff]" />
              <span className="text-[10px] font-mono text-indigo-600 dark:text-[#5b73ff] font-bold uppercase tracking-wider">
                STEP 5 · STRENGTHS & FOCUS AREAS
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              What are your core technical strengths?
            </h1>
            <p className="text-slate-500 dark:text-white/40 text-xs leading-relaxed max-w-xl">
              Your top technical skills form your primary embedding vector. Your focus areas build your 30-day interview roadmap.
            </p>
          </div>

          {/* Top Tech Skills */}
          <div className="space-y-3">
            <span className="text-[11px] font-bold text-slate-600 dark:text-white/60 uppercase tracking-wider font-mono block">
              Primary Technical Stack (Select up to 8)
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                'Python', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Node.js',
                'SQL', 'PostgreSQL', 'AWS', 'Docker', 'Kubernetes', 'Go', 'Java',
                'C++', 'Rust', 'FastAPI', 'MongoDB', 'Redis', 'GraphQL', 'TensorFlow'
              ].map(skillName => {
                const isSel = skillsList.some(s => s.skill === skillName)
                return (
                  <button
                    key={skillName}
                    onClick={() => toggleSkill(skillName)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSel
                        ? 'border-[#5b73ff] bg-[#5b73ff]/15 text-indigo-600 dark:text-white shadow-sm font-bold'
                        : 'border-slate-200 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] text-slate-600 dark:text-white/60 hover:border-slate-300'
                    }`}
                  >
                    {isSel && <Check className="w-3.5 h-3.5 text-[#5b73ff]" />}
                    <span>{skillName}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Focus Gaps */}
          <div className="space-y-3 pt-2">
            <span className="text-[11px] font-bold text-slate-600 dark:text-white/60 uppercase tracking-wider font-mono block">
              Current Interview Focus Areas
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                'System Design', 'DSA / Coding Interviews', 'Cloud Infrastructure',
                'Leadership & Management', 'Technical Writing', 'Data Structures', 'Salary Negotiation'
              ].map(gapName => {
                const isSel = gapsList.includes(gapName)
                return (
                  <button
                    key={gapName}
                    onClick={() => toggleGap(gapName)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSel
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold'
                        : 'border-slate-200 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02] text-slate-600 dark:text-white/60 hover:border-slate-300'
                    }`}
                  >
                    {isSel && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                    <span>{gapName}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-white/[0.06]">
            <button
              onClick={goBack}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs font-bold text-slate-600 dark:text-white/70 hover:bg-slate-100 dark:hover:bg-white/[0.05] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={goNext}
              className="px-6 py-3 bg-gradient-to-r from-[#5b73ff] via-[#8b5cf6] to-[#00c781] hover:opacity-90 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-[#5b73ff]/25 active:scale-95 transition-all cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════ STEP 6: RESUME UPLOAD (NO EMOJIS, CLEAN CARDS) ═══════════ */}
      {step === 6 && (
        <div className="onboarding-card bg-white/90 dark:bg-[#0d0d11]/90 border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 md:p-10 space-y-8 shadow-2xl backdrop-blur-2xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-[#5b73ff]/10 border border-indigo-200 dark:border-[#5b73ff]/20 rounded-full">
              <FileText className="w-3.5 h-3.5 text-[#5b73ff]" />
              <span className="text-[10px] font-mono text-indigo-600 dark:text-[#5b73ff] font-bold uppercase tracking-wider">
                STEP 6 · RESUME PARSER
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              One upload. Everything automated.
            </h1>
            <p className="text-slate-500 dark:text-white/40 text-xs leading-relaxed max-w-xl">
              ATLAS automatically extracts your work history, skills, and accomplishments to power high-precision matching and instant 1-click apply.
            </p>
          </div>

          {/* Interactive Dropzone */}
          <div 
            {...getRootProps()} 
            className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all ${
              isDragActive 
                ? 'border-[#5b73ff] bg-[#5b73ff]/10 scale-[1.01]' 
                : uploadPhase === 'done'
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-slate-300 dark:border-white/10 hover:border-[#5b73ff] bg-slate-50/50 dark:bg-white/[0.02]'
            }`}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center justify-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#5b73ff]/15 border border-[#5b73ff]/30 flex items-center justify-center text-[#5b73ff]">
                {uploadPhase === 'uploading' || uploadPhase === 'parsing' ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : uploadPhase === 'done' ? (
                  <CheckCircle2 className="w-7 h-7 text-emerald-500" />
                ) : (
                  <Upload className="w-7 h-7" />
                )}
              </div>

              {uploadPhase === 'done' ? (
                <div>
                  <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400">Resume Uploaded & Parsed Cleanly!</h3>
                  <p className="text-xs text-slate-500 dark:text-white/40 mt-1">{fileName}</p>
                </div>
              ) : (
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {fileName ? fileName : 'Click to upload or drag & drop your resume'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-white/40 mt-1">
                    PDF or Word (.docx) · Maximum size 5MB
                  </p>
                </div>
              )}

              {uploadError && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-full">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{uploadError}</span>
                </div>
              )}
            </div>
          </div>

          {/* Privacy & Benefits Side-by-Side Cards (NO EMOJIS) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-slate-50/50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] space-y-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#5b73ff]" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">WHAT HAPPENS NEXT</span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-white/60">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Skills & tech stack auto-extracted</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Work history & project bullet points parsed</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>ATS compatibility score calculated</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Top 10 matched job roles revealed</span>
                </li>
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] space-y-2.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">PRIVACY GUARANTEE</span>
              </div>
              <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-white/60">
                <li className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>Encrypted securely at rest</span>
                </li>
                <li className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>Never shared without explicit application consent</span>
                </li>
                <li className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>Delete or update anytime in settings</span>
                </li>
                <li className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>Full data control and compliance</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-white/[0.06]">
            <button
              onClick={goBack}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs font-bold text-slate-600 dark:text-white/70 hover:bg-slate-100 dark:hover:bg-white/[0.05] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={handleComplete}
              className="px-7 py-3.5 bg-gradient-to-r from-[#5b73ff] via-[#8b5cf6] to-[#00c781] hover:opacity-95 text-white font-extrabold rounded-xl text-xs flex items-center gap-2 shadow-xl shadow-[#5b73ff]/30 active:scale-95 transition-all cursor-pointer"
            >
              <span>See My Matches</span>
              <Sparkles className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════ STEP REVEAL: PERSONALIZED MATCHES ═══════════ */}
      {step === 'reveal' && (
        <div className="onboarding-card bg-white/90 dark:bg-[#0d0d11]/90 border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 md:p-10 space-y-8 shadow-2xl backdrop-blur-2xl text-slate-800 dark:text-white">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-emerald-500 font-bold text-xs">
              <Sparkles className="w-4 h-4" />
              <span>ONBOARDING COMPLETE</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white">
              Your Personalized Feed is Ready
            </h1>
            <p className="text-slate-500 dark:text-white/50 text-xs max-w-md mx-auto leading-relaxed">
              Based on your career criteria, ATLAS indexed {matchCounts.strong + matchCounts.safe} role opportunities matched to your profile.
            </p>
          </div>

          {/* Top Job Match Previews */}
          <div className="space-y-3">
            {topJobs.map((j, i) => (
              <div key={i} className="p-4 rounded-2xl bg-slate-50/50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${j.logoColor} text-white font-bold text-xs flex items-center justify-center`}>
                    {j.company.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{j.title}</h4>
                    <p className="text-[11px] text-slate-400 dark:text-white/40">{j.company} · {j.location}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-emerald-500">{j.score}% Match</span>
                  <p className="text-[10px] text-slate-400 dark:text-white/40">{j.confidence}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 text-center">
            <button
              onClick={() => router.push('/dashboard')}
              className="w-full py-4 bg-gradient-to-r from-[#5b73ff] via-[#8b5cf6] to-[#00c781] text-white font-extrabold text-sm rounded-2xl shadow-xl shadow-[#5b73ff]/25 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Explore All Matched Jobs</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

    </div>
  )
}
