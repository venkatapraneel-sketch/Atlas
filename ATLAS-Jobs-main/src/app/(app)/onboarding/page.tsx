'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useDropzone } from 'react-dropzone'
import { useMutation, useQuery } from '@/lib/convex-supabase-mock'
import { useAuth, useUser } from "@/components/auth/custom-auth"
import { useRouter } from 'next/navigation'
import { api } from '../../../../convex/_generated/api'
import { 
  Upload, FileText, CheckCircle, Zap, ArrowRight, AlertCircle, 
  Loader2, Sparkles, Star, MapPin, Building2, Briefcase, 
  DollarSign, Check, Info, Award, Code, Globe, GraduationCap,
  ChevronDown, Search, X, Plus, Info as InfoIcon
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

const POPULAR_COMPANIES = [
  'Google', 'Microsoft', 'Anthropic', 'Razorpay', 'Zepto', 'Stripe', 'OpenAI', 'Databricks', 'Discord'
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
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'REMOTE', name: 'Remote Only', flag: '🌐' },
  { code: 'OPEN', name: 'Open / Worldwide', flag: '🌍' },
  { code: 'OTHER', name: 'Other Country', flag: '🏳️' },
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
    { id: 'india_citizen', label: '🇮🇳 Indian Citizen / Resident' },
    { id: 'india_visa', label: '📋 Need Work Visa / Sponsorship' },
    { id: 'india_no_restrictions', label: '🇮🇳 India — No Restrictions' },
  ],
  US: [
    { id: 'us_citizen_gc', label: '🇺🇸 US Citizen / Green Card' },
    { id: 'us_opt_cpt', label: '🎓 F-1 / OPT / CPT (US Student)' },
    { id: 'need_h1b', label: '📋 Need H1B Sponsorship' },
    { id: 'us_no_restrictions', label: '🇺🇸 US — No Restrictions' },
  ],
  CA: [
    { id: 'ca_citizen_pr', label: '🇨🇦 Canadian Citizen / PR' },
    { id: 'ca_pgwp', label: '🎓 PGWP (Graduate Permit)' },
    { id: 'ca_sponsorship', label: '📋 Need Work Permit / LMIA' },
    { id: 'ca_no_restrictions', label: '🇨🇦 Canada — No Restrictions' },
  ],
  GB: [
    { id: 'uk_citizen_ilr', label: '🇬🇧 UK Citizen / ILR' },
    { id: 'uk_graduate', label: '🎓 UK Graduate Visa (PSW)' },
    { id: 'uk_sponsorship', label: '📋 Need Skilled Worker Sponsorship' },
    { id: 'uk_no_restrictions', label: '🇬🇧 UK — No Restrictions' },
  ],
  DE: [
    { id: 'de_eu_citizen', label: '🇩🇪 German / EU Citizen / PR' },
    { id: 'de_blue_card', label: '🎓 EU Blue Card Eligible' },
    { id: 'de_sponsorship', label: '📋 Need Work Visa / Sponsorship' },
    { id: 'de_no_restrictions', label: '🇩🇪 Germany — No Restrictions' },
  ],
  SG: [
    { id: 'sg_citizen_pr', label: '🇸🇬 Singapore Citizen / PR' },
    { id: 'sg_work_pass', label: '📋 Need EP / S Pass Sponsorship' },
    { id: 'sg_no_restrictions', label: '🇸🇬 Singapore — No Restrictions' },
  ],
}

const DEFAULT_WORK_AUTH = [
  { id: 'citizen_pr', label: '🌍 Citizen / Permanent Resident' },
  { id: 'student_grad_permit', label: '🎓 Student / Graduate Work Permit' },
  { id: 'need_visa_sponsorship', label: '📋 Need Visa / Work Permit Sponsorship' },
  { id: 'no_restrictions', label: '🌍 No Restrictions / Open' },
  { id: 'prefer_not_to_say', label: '🔒 Prefer not to say' },
]

export default function OnboardingPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  
  const auth = useAuth()
  const user = useUser().user
  const userId = auth.userId
  const getToken = auth.getToken

  // Custom searchable dropdown states
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false)
  const [countrySearchQuery, setCountrySearchQuery] = useState('')
  const [isCityDropdownOpen, setIsCityDropdownOpen] = useState(false)
  const [citySearchQuery, setCitySearchQuery] = useState('')
  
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

  // Onboarding Form States
  // Screen 1: Who You Are
  const [journeyStage, setJourneyStage] = useState<string>('off_campus')
  const [cgpa, setCgpa] = useState<string>('')
  const [scoreType, setScoreType] = useState<'cgpa' | 'gpa' | 'percentage'>('cgpa')
  const [primaryGoal, setPrimaryGoal] = useState<string>('salary')

  // Screen 2: Academic Field
  const [academicField, setAcademicField] = useState<string>('CS')
  const [customAcademicField, setCustomAcademicField] = useState<string>('')

  // Screen 3: What Excites You
  const [careerDNA, setCareerDNA] = useState<string[]>([])
  const [targetDomains, setTargetDomains] = useState<string[]>([])
  const [targetIndustries, setTargetIndustries] = useState<string[]>([])
  const [customDomainName, setCustomDomainName] = useState<string>('')
  const [customIndustryName, setCustomIndustryName] = useState<string>('')

  // Screen 4: Target Companies
  const [companyTypes, setCompanyTypes] = useState<string[]>([])
  const [companySizes, setCompanySizes] = useState<string[]>([])
  const [dreamCompanies, setDreamCompanies] = useState<string[]>([])
  const [companyInput, setCompanyInput] = useState<string>('')

  // Screen 5: Your Situation
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>('IN')
  const [customCountryName, setCustomCountryName] = useState<string>('')
  const [preferredCities, setPreferredCities] = useState<string[]>([])
  const [customCityName, setCustomCityName] = useState<string>('')
  const [showCustomCityInput, setShowCustomCityInput] = useState<boolean>(false)
  const [workStyle, setWorkStyle] = useState<string>('hybrid_prefer')
  const [workAuth, setWorkAuth] = useState<string>('india_no_restrictions')
  const [salaryInternship, setSalaryInternship] = useState<number>(40000)
  const [salaryFulltime, setSalaryFulltime] = useState<number>(12)
  const [timeline, setTimeline] = useState<string>('immediate')

  // Screen 6: Resume + Stretch + Skills
  const [stretchPref, setStretchPref] = useState<string>('balanced')
  const [fileName, setFileName] = useState('')
  const [uploadPhase, setUploadPhase] = useState<'idle' | 'uploading' | 'parsing' | 'done' | 'error'>('idle')
  const [uploadError, setUploadError] = useState('')
  const [skillsList, setSkillsList] = useState<{ skill: string; confidence: number }[]>([])

  // Reveal Stats State
  const [percentile, setPercentile] = useState<number>(82)
  const [missingSkills, setMissingSkills] = useState<{ name: string; relevance: string; unlockCount: number }[]>([])
  const [matchCounts, setMatchCounts] = useState({ dream: 0, strong: 0, reach: 0, safe: 0 })
  const [topJobs, setTopJobs] = useState<any[]>([])

  // GSAP animation for page transitions
  useGSAP(() => {
    gsap.fromTo('.onboarding-card', 
      { opacity: 0, scale: 0.97, y: 15 },
      { opacity: 1, scale: 1, y: 0, duration: 0.45, ease: 'power3.out' }
    )
  }, [step])

  // Handle country clicks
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

  // Close dropdowns on outside click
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

  // Auto-populate skills in step 5/6 based on technical domains
  useEffect(() => {
    if (skillsList.length === 0 && targetDomains.length > 0) {
      const skillsToPopulate: { skill: string; confidence: number }[] = []
      targetDomains.forEach(domain => {
        const skillsForDomain = DOMAIN_SKILLS[domain] || []
        skillsForDomain.slice(0, 3).forEach(skill => {
          if (!skillsToPopulate.some(s => s.skill === skill)) {
            skillsToPopulate.push({ skill, confidence: 4 })
          }
        })
      })
      if (skillsToPopulate.length > 0) {
        setSkillsList(skillsToPopulate)
      } else {
        setSkillsList([
          { skill: 'Python', confidence: 4 },
          { skill: 'JavaScript', confidence: 4 },
          { skill: 'SQL', confidence: 3 }
        ])
      }
    }
  }, [targetDomains, skillsList])

  // Watch for completed resume parsing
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

  // Resume Upload Dropzone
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

      console.log('Uploading file to URL:', uploadUrl)
      const uploadResponse = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Type': file.type,
        },
        body: file,
      })
      if (!uploadResponse.ok) {
        const errText = await uploadResponse.text().catch(() => '')
        console.error('File upload fail details:', uploadResponse.status, uploadResponse.statusText, errText)
        throw new Error(`File upload fail: ${uploadResponse.status} ${uploadResponse.statusText} - ${errText}`)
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

  // Add dream company tag
  const addDreamCompany = (company: string) => {
    const trimmed = company.trim()
    if (trimmed && !dreamCompanies.includes(trimmed)) {
      setDreamCompanies([...dreamCompanies, trimmed])
    }
    setCompanyInput('')
  }

  // Remove dream company tag
  const removeDreamCompany = (company: string) => {
    setDreamCompanies(dreamCompanies.filter(c => c !== company))
  }

  // Toggle checklist functions
  const toggleDNA = (item: string) => {
    setCareerDNA(prev => prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item])
  }
  const toggleDomain = (item: string) => {
    setTargetDomains(prev => prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item])
  }
  const toggleIndustry = (item: string) => {
    setTargetIndustries(prev => prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item])
  }
  const toggleCompanyType = (item: string) => {
    setCompanyTypes(prev => prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item])
  }

  // Final confirmation and submission
  const handleComplete = async () => {
    try {
      const countryName = selectedCountryCode === 'OTHER' 
        ? customCountryName || 'Other' 
        : (AVAILABLE_COUNTRIES.find(c => c.code === selectedCountryCode)?.name || 'India')

      const finalDomains = targetDomains.includes('Other')
        ? [...targetDomains.filter(d => d !== 'Other'), customDomainName.trim() || 'Other']
        : targetDomains

      const finalIndustries = targetIndustries.includes('Other')
        ? [...targetIndustries.filter(i => i !== 'Other'), customIndustryName.trim() || 'Other']
        : targetIndustries

      const finalAcademicField = academicField === 'Other' 
        ? customAcademicField.trim() || 'Other' 
        : (ACADEMIC_FIELDS.find(f => f.id === academicField)?.label || 'CS')

      let normalizedCgpa: number | undefined = undefined
      if (cgpa) {
        const val = parseFloat(cgpa)
        if (!isNaN(val)) {
          if (scoreType === 'gpa') {
            normalizedCgpa = (val / 4.0) * 10
          } else if (scoreType === 'percentage') {
            normalizedCgpa = (val / 100.0) * 10
          } else {
            normalizedCgpa = val
          }
        }
      }

      await updateOnboardingProfile({
        clerkId: userId!,
        journeyStage,
        academicField: finalAcademicField,
        cgpa: normalizedCgpa,
        primaryCareerGoal: primaryGoal,
        careerDNA,
        targetDomains: finalDomains,
        targetIndustries: finalIndustries,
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
      let basePercentile = 70
      if (normalizedCgpa && normalizedCgpa > 8.5) basePercentile += 10
      if (skillsList.length > 3) basePercentile += 5
      setPercentile(Math.min(basePercentile + Math.floor(Math.random() * 8), 99))

      // Generate missing skills analysis
      const domainForMissing = finalDomains[0] || 'Backend'
      const potentialGaps = DOMAIN_SKILLS[domainForMissing] || []
      const userSkills = skillsList.map(s => s.skill.toLowerCase())
      const missing = potentialGaps
        .filter(s => !userSkills.includes(s.toLowerCase()))
        .slice(0, 3)
        .map((name, index) => {
          const reqRate = index === 0 ? 'Common requirement' : index === 1 ? 'Appears in 34% of roles' : 'Appears in 23% of roles'
          return {
            name,
            relevance: reqRate,
            unlockCount: 15 + (3 - index) * 12
          }
        })
      setMissingSkills(missing)

      const counts = {
        dream: 15 + Math.floor(Math.random() * 15),
        strong: 110 + Math.floor(Math.random() * 40),
        reach: 75 + Math.floor(Math.random() * 30),
        safe: 120 + Math.floor(Math.random() * 50)
      }
      setMatchCounts(counts)

      const job1 = {
        title: `${targetRole} Intern`,
        company: dreamCompanies[0] || 'Anthropic',
        location: countryName === 'Remote' || workStyle === 'remote_only' ? 'Remote' : 'Bengaluru',
        ats: 'Greenhouse',
        score: 94,
        confidence: 'High Confidence match',
        meta: 'Closes in 12 days',
        logoColor: 'from-[#5b73ff] to-[#00c781]'
      }

      const formattedScoreDisplay = cgpa 
        ? scoreType === 'gpa' 
          ? `GPA ${cgpa}+` 
          : scoreType === 'percentage' 
          ? `${cgpa}%+` 
          : `CGPA ${cgpa}+` 
        : ''

      const job2 = {
        title: `SDE Intern`,
        company: dreamCompanies[1] || 'Razorpay',
        location: countryName === 'India' ? 'Bengaluru' : 'San Francisco',
        ats: 'Lever',
        score: 88,
        confidence: 'High Confidence match',
        meta: cgpa ? `${formattedScoreDisplay} ✅` : 'Skills match verified',
        logoColor: 'from-[#a78bfa] to-[#ff4545]'
      }

      const job3 = {
        title: `Software Engineer Intern`,
        company: dreamCompanies[2] || 'Databricks',
        location: 'Hybrid',
        ats: 'Workday',
        score: 79,
        confidence: 'Medium Confidence · Reach role',
        meta: `Missing: ${missing[0]?.name || 'Docker'}, ${missing[1]?.name || 'Kubernetes'}`,
        logoColor: 'from-[#ff4545] to-[#f59e0b]'
      }
      
      setTopJobs([job1, job2, job3])
      setStep('reveal')

    } catch (err) {
      console.error('Error updating profile:', err)
    }
  }

  // Helper to validate academic score input
  const isCgpaValid = () => {
    if (!cgpa) return true // optional field, empty is valid
    const num = parseFloat(cgpa)
    if (isNaN(num)) return false
    if (num < 0) return false
    if (scoreType === 'cgpa' && num > 10) return false
    if (scoreType === 'gpa' && num > 4) return false
    if (scoreType === 'percentage' && num > 100) return false
    return true
  }

  const isStep1Valid = () => isCgpaValid()

  const isStep2Valid = () => {
    if (academicField === 'Other' && !customAcademicField.trim()) return false
    return !!academicField
  }

  const isStep3Valid = () => {
    if (careerDNA.length === 0) return false
    if (targetDomains.length === 0) return false
    if (targetDomains.includes('Other') && !customDomainName.trim()) return false
    if (targetIndustries.length === 0) return false
    if (targetIndustries.includes('Other') && !customIndustryName.trim()) return false
    return true
  }

  const isStep4Valid = () => {
    if (companyTypes.length === 0) return false
    if (companySizes.length === 0) return false
    return true
  }

  const isStep5Valid = () => {
    if (selectedCountryCode === 'OTHER' && !customCountryName.trim()) return false
    if (preferredCities.length === 0) return false
    return true
  }

  const isStep6Valid = () => {
    return uploadPhase === 'done' && skillsList.length > 0
  }

  const isStepValid = (stepIndex: number) => {
    if (stepIndex === 1) return isStep1Valid()
    if (stepIndex === 2) return isStep2Valid()
    if (stepIndex === 3) return isStep3Valid()
    if (stepIndex === 4) return isStep4Valid()
    if (stepIndex === 5) return isStep5Valid()
    if (stepIndex === 6) return isStep6Valid()
    return true
  }

  const canGoToStep = (targetStep: number) => {
    if (targetStep === step) return true
    for (let i = 1; i < targetStep; i++) {
      if (!isStepValid(i)) return false
    }
    return targetStep <= maxStep
  }

  // Visual text based on CGPA score
  const getCgpaDescription = (val: string, type: 'cgpa' | 'gpa' | 'percentage') => {
    if (!val) return null
    const num = parseFloat(val)
    if (isNaN(num)) return null
    
    if (num < 0) {
      return { label: 'Score cannot be negative', class: 'text-rose-400 bg-rose-500/10 border-rose-500/20' }
    }
    if (type === 'cgpa' && num > 10) {
      return { label: 'CGPA cannot exceed 10.0', class: 'text-rose-400 bg-rose-500/10 border-rose-500/20' }
    }
    if (type === 'gpa' && num > 4) {
      return { label: 'GPA cannot exceed 4.0', class: 'text-rose-400 bg-rose-500/10 border-rose-500/20' }
    }
    if (type === 'percentage' && num > 100) {
      return { label: 'Percentage cannot exceed 100%', class: 'text-rose-400 bg-rose-500/10 border-rose-500/20' }
    }

    // Normalize to 10-point scale for evaluation
    let normalized = num
    if (type === 'gpa') {
      normalized = (num / 4.0) * 10
    } else if (type === 'percentage') {
      normalized = (num / 100.0) * 10
    }

    if (normalized < 6.0) return { label: 'Standard Filter Alert', class: 'text-rose-400 bg-rose-500/10 border-rose-500/20' }
    if (normalized >= 6.0 && normalized < 7.5) return { label: 'Standard Eligibility', class: 'text-amber-400 bg-amber-500/10 border-amber-500/20' }
    if (normalized >= 7.5 && normalized < 8.5) return { label: 'High Eligibility', class: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' }
    return { label: 'Elite Eligibility (Top 10% Filters)', class: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' }
  }

  const cgpaEval = getCgpaDescription(cgpa, scoreType)

  // SVGs for custom academic fields
  const getAcademicIcon = (fieldId: string) => {
    const defaultClass = "w-5 h-5 text-white/50"
    switch (fieldId) {
      case 'CS':
        return <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-indigo-400"><path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75 22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3-4.5 16.5" /></svg>
      case 'Robotics':
        return <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-amber-400"><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 3v1.5M4.5 8.25H3m18 0h-1.5M4.5 12H3m18 0h-1.5m-15 3.75H3m18 0h-1.5M8.25 19.5V21M12 3v1.5m0 15V21m3.75-18v1.5m0 15V21m-9-1.5h10.5a2.25 2.25 0 0 0 2.25-2.25V6.75a2.25 2.25 0 0 0-2.25-2.25H6.75A2.25 2.25 0 0 0 4.5 6.75v10.5a2.25 2.25 0 0 0 2.25 2.25Zm.75-12h9v9h-9v-9Z" /></svg>
      case 'EE':
        return <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-yellow-400"><path strokeLinecap="round" strokeLinejoin="round" d="m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z" /></svg>
      case 'Mechanical':
        return <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-cyan-400"><path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.43l-1.003.828c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.43l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 0 1 0-.255c.007-.378-.138-.75-.43-.991l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" /></svg>
      case 'Civil':
        return <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-sky-400"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008Zm0 3h.008v.008h-.008v-.008Zm0 3h.008v.008h-.008v-.008Z" /></svg>
      case 'Chemical':
        return <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-emerald-400"><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v1.244c0 .89-.56 1.6-1.398 1.9A8.903 8.903 0 0 0 3 13.5c0 4.142 3.358 7.5 7.5 7.5s7.5-3.358 7.5-7.5a8.903 8.903 0 0 0-5.352-8.256c-.838-.3-1.398-1.01-1.398-1.9V3.104m-5.25 0h10.5" /></svg>
      case 'Biotech':
        return <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-pink-400"><path strokeLinecap="round" strokeLinejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM3 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 9.374 21c-2.331 0-4.512-.645-6.374-1.766Z" /></svg>
      default:
        return <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-slate-400"><path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z" /></svg>
    }
  }

  const countryDropdownOptions = AVAILABLE_COUNTRIES.filter(c => 
    c.name.toLowerCase().includes(countrySearchQuery.toLowerCase())
  )

  const activeCitiesList = CITIES_BY_COUNTRY[selectedCountryCode] || ['Any', 'Other']
  const cityDropdownOptions = activeCitiesList.filter(c => 
    c.toLowerCase().includes(citySearchQuery.toLowerCase())
  )

  return (
    <div ref={containerRef} className="max-w-3xl mx-auto py-8 px-4 relative select-none">
      
      {/* Dynamic colorful radial blur context */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-gradient-to-tr from-[#5b73ff]/5 to-[#00c781]/5 rounded-full blur-3xl pointer-events-none -z-10 animate-pulse" />
      
      {step !== 'reveal' && (
        <div className="mb-10">
          <div className="flex items-center justify-between relative px-2 mb-8">
            {/* Background Line */}
            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[2px] bg-slate-200 dark:bg-white/[0.04] -z-10" />
            <div 
              className="absolute left-0 top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-[#5b73ff] to-[#00c781] transition-all duration-500 -z-10" 
              style={{ width: `${((step - 1) / 5) * 100}%` }}
            />
            
            {[1, 2, 3, 4, 5, 6].map((s) => {
              const isActive = step === s
              const isCompleted = step > s
              const isClickable = canGoToStep(s)
              return (
                <button
                  key={s}
                  onClick={() => {
                    if (isClickable) {
                      setStep(s as Step)
                    }
                  }}
                  disabled={!isClickable}
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-mono font-bold transition-all relative ${
                    isActive
                      ? 'bg-gradient-to-br from-[#5b73ff] to-[#00c781] text-white shadow-[0_0_20px_rgba(91,115,255,0.4)] scale-110 border border-white/20 cursor-pointer'
                      : isCompleted
                      ? 'bg-[#00c781] text-black shadow-[0_0_12px_rgba(0,199,129,0.3)] cursor-pointer'
                      : isClickable
                      ? 'bg-slate-100 dark:bg-[#121214] border border-slate-300 dark:border-white/[0.06] text-slate-500 dark:text-white/40 hover:border-slate-400 dark:hover:border-white/20 hover:text-slate-800 dark:hover:text-white/80 cursor-pointer'
                      : 'bg-slate-100 dark:bg-[#121214] border border-slate-200 dark:border-white/[0.03] text-slate-400 dark:text-white/20 cursor-not-allowed'
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4 stroke-[3px]" /> : s}
                  
                  <span className={`absolute -bottom-6 left-1/2 -translate-x-1/2 text-[9px] font-medium tracking-tight whitespace-nowrap hidden sm:block ${
                    isActive ? 'text-slate-900 dark:text-white font-bold' : isCompleted ? 'text-slate-600 dark:text-white/60' : isClickable ? 'text-slate-500 dark:text-white/40' : 'text-slate-400 dark:text-white/20'
                  }`}>
                    {s === 1 && 'Profile'}
                    {s === 2 && 'Field'}
                    {s === 3 && 'Interests'}
                    {s === 4 && 'Targets'}
                    {s === 5 && 'Situation'}
                    {s === 6 && 'Resume'}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="h-4" />
        </div>
      )}

      {/* Screen 1: Who You Are */}
      {step === 1 && (
        <div className="onboarding-card bg-white/85 dark:bg-[#0d0d11]/85 border border-slate-200 dark:border-white/[0.06] rounded-3xl p-6 md:p-8 space-y-8 shadow-xl dark:shadow-2xl backdrop-blur-xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff] animate-ping" />
              <span className="text-[10px] font-mono text-slate-500 dark:text-white/50 tracking-wider">STEP 1: IDENTITY</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Let's customize your profile.
            </h1>
            <p className="text-slate-500 dark:text-slate-500 dark:text-white/40 text-xs font-light">
              ATLAS matches jobs dynamically based on your specific career phase and requirements.
            </p>
          </div>

          {/* Journey Phase Cards */}
          <div className="space-y-4">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Where are you currently in your career?
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { id: 'placement', label: 'Student — Placement Season', desc: 'Pre-final/final year preparing for campus placement drives', icon: GraduationCap },
                { id: 'off_campus', label: 'Student — Off-Campus Hunt', desc: 'Independently applying to national/international listings', icon: Search },
                { id: 'internship', label: 'Looking for Internship', desc: 'Short-term summer/winter or long-term industrial training', icon: Briefcase },
                { id: 'new_grad', label: 'Fresh Graduate', desc: 'Graduated within the last year, seeking entry-level jobs', icon: Zap },
                { id: 'working', label: 'Currently Working Professional', desc: 'Employed full-time and exploring growth switches', icon: Building2 },
              ].map(j => {
                const Icon = j.icon
                const isSelected = journeyStage === j.id
                return (
                  <button
                    key={j.id}
                    onClick={() => setJourneyStage(j.id)}
                    className={`flex items-start text-left p-4 rounded-2xl border transition-all active:scale-[0.99] cursor-pointer relative overflow-hidden group ${
                      isSelected
                        ? 'border-[#5b73ff] bg-[#5b73ff]/5 shadow-[0_0_20px_rgba(91,115,255,0.1)] text-[#5b73ff]'
                        : 'border-slate-200 dark:border-white/[0.04] bg-slate-50 dark:bg-[#09090b]/40 hover:border-slate-300 dark:hover:border-white/10 hover:bg-slate-100/50 dark:hover:bg-white/[0.02] text-slate-600 dark:text-white/50'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center mr-3.5 shrink-0 transition-all ${
                      isSelected ? 'bg-[#5b73ff]/20 text-[#5b73ff]' : 'bg-slate-200/50 dark:bg-white/[0.03] text-slate-450 dark:text-white/40 group-hover:text-slate-700 dark:group-hover:text-white/70'
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <span className={`text-xs font-bold block ${isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-white/70 group-hover:text-slate-800 dark:group-hover:text-white/90'}`}>{j.label}</span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 dark:text-white/35 block font-light leading-snug">{j.desc}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {/* Academic Score Box */}
            <div className="space-y-4">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                Academic Score (optional)
              </span>
              <div className="bg-slate-50 dark:bg-[#09090b]/40 border border-slate-200 dark:border-white/[0.04] p-4.5 rounded-2xl space-y-4">
                {/* Score Type Tabs Selector */}
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-[#070709] border border-slate-200/80 dark:border-white/[0.04] rounded-xl">
                  {[
                    { id: 'cgpa', label: '10.0 CGPA' },
                    { id: 'gpa', label: '4.0 GPA' },
                    { id: 'percentage', label: 'Percentage' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setScoreType(tab.id as any)
                        setCgpa('') // clear score on type toggle
                      }}
                      className={`py-2 px-1 rounded-lg text-[9px] font-bold text-center transition-all cursor-pointer ${
                        scoreType === tab.id
                          ? 'bg-white dark:bg-[#5b73ff]/15 text-[#5b73ff] border border-slate-200 dark:border-[#5b73ff]/20 shadow-sm dark:shadow-[0_0_10px_rgba(91,115,255,0.15)]'
                          : 'text-slate-500 dark:text-white/40 hover:text-slate-800 dark:hover:text-white/70 border border-transparent'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative">
                    <input
                      type="number"
                      step={scoreType === 'percentage' ? "1" : "0.01"}
                      min="0"
                      max={scoreType === 'cgpa' ? 10 : scoreType === 'gpa' ? 4 : 100}
                      placeholder={scoreType === 'cgpa' ? "8.5" : scoreType === 'gpa' ? "3.6" : "85"}
                      value={cgpa}
                      onChange={(e) => setCgpa(e.target.value)}
                      className="bg-white dark:bg-[#070709] border border-slate-200 dark:border-white/[0.08] focus:border-[#5b73ff] focus:outline-none rounded-xl pl-4 pr-10 py-3 text-sm text-slate-800 dark:text-white/80 text-center w-28 font-mono transition-all"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-mono font-bold text-slate-400 dark:text-white/30">
                      {scoreType === 'percentage' ? '%' : scoreType === 'gpa' ? '/4' : '/10'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 dark:text-white/30 font-light leading-relaxed">
                    Used to pass auto-reject filters for academic cutoffs.
                  </div>
                </div>

                {cgpaEval && (
                  <div className={`text-[9px] font-mono px-3 py-1.5 rounded-lg border text-center font-bold tracking-wide transition-all ${cgpaEval.class}`}>
                    {cgpaEval.label}
                  </div>
                )}
              </div>
            </div>

            {/* Core Goal Box */}
            <div className="space-y-4">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                Your Primary Goal
              </span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'salary', label: '💰 Max Salary' },
                  { id: 'learning', label: '📚 Deep Learning' },
                  { id: 'research', label: '🔬 Core Research' },
                  { id: 'remote', label: '🌐 Remote First' },
                  { id: 'growth', label: '📈 Fast Scale' },
                  { id: 'entrepreneurship', label: '🚀 Tech Founder' },
                ].map(g => (
                  <button
                    key={g.id}
                    onClick={() => setPrimaryGoal(g.id)}
                    className={`py-2.5 px-3 rounded-xl border text-[10px] font-bold text-center transition-all cursor-pointer ${
                      primaryGoal === g.id
                        ? 'border-[#00c781] bg-[#00c781]/5 text-[#00c781] dark:text-white font-bold shadow-[0_0_15px_rgba(0,199,129,0.08)]'
                        : 'border-slate-200 dark:border-white/[0.04] bg-slate-50 dark:bg-white/[0.005] hover:border-slate-300 dark:hover:border-white/10 text-slate-500 dark:text-white/50'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Stepper Actions */}
          <div className="flex justify-end pt-4 border-t border-slate-200/80 dark:border-white/[0.04]">
            <button
              onClick={() => {
                if (isStep1Valid()) {
                  setStep(2)
                }
              }}
              disabled={!isStep1Valid()}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-bold text-white transition-all ${
                isStep1Valid()
                  ? 'bg-gradient-to-r from-[#5b73ff] to-[#485eff] hover:opacity-95 active:scale-[0.98] cursor-pointer shadow-[0_4px_20px_rgba(91,115,255,0.25)]'
                  : 'bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-slate-400 dark:text-slate-300 dark:text-white/20 cursor-not-allowed'
              }`}
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Screen 2: Academic Discipline */}
      {step === 2 && (
        <div className="onboarding-card bg-white/85 dark:bg-[#0d0d11]/85 border border-slate-200 dark:border-white/[0.06] rounded-3xl p-6 md:p-8 space-y-6 shadow-xl dark:shadow-2xl backdrop-blur-xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
              <span className="text-[10px] font-mono text-slate-500 dark:text-white/50 tracking-wider">STEP 2: EDUCATION</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Select your academic discipline.
            </h1>
            <p className="text-slate-500 dark:text-slate-500 dark:text-white/40 text-xs font-light">
              This helps ATLAS isolate branch-specific opportunities (e.g. core electrical vs software dev).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {ACADEMIC_FIELDS.map(f => {
              const isSelected = academicField === f.id
              return (
                <button
                  key={f.id}
                  onClick={() => setAcademicField(f.id)}
                  className={`flex items-start text-left p-4 rounded-2xl border transition-all active:scale-[0.99] relative overflow-hidden group cursor-pointer ${
                    isSelected
                      ? 'border-[#5b73ff] bg-[#5b73ff]/5 shadow-[0_0_20px_rgba(91,115,255,0.1)]'
                      : 'border-white/[0.04] bg-[#09090b]/40 hover:border-white/10 hover:bg-white/[0.02]'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center mr-3.5 shrink-0 transition-all ${
                    isSelected ? 'bg-[#5b73ff]/20 text-[#5b73ff] scale-105' : 'bg-slate-200/50 dark:bg-white/[0.03] text-slate-450 dark:text-white/40 group-hover:text-slate-700 dark:group-hover:text-white/70'
                  }`}>
                    {getAcademicIcon(f.id)}
                  </div>
                  <div className="space-y-1">
                    <span className={`text-xs font-bold block ${isSelected ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-white/70 group-hover:text-slate-800 dark:group-hover:text-white/90'}`}>{f.label}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 dark:text-white/35 block font-light leading-relaxed">{f.desc}</span>
                  </div>
                  {isSelected && (
                    <div className="absolute right-3.5 top-3.5 w-1.5 h-1.5 bg-[#00c781] rounded-full" />
                  )}
                </button>
              )
            })}
          </div>

          {academicField === 'Other' && (
            <div className="space-y-2.5 p-4 bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.04] rounded-2xl animate-fadeIn">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                Specify Academic Field
              </span>
              <input
                type="text"
                placeholder="Enter your field (e.g. Aerospace Engineering, Finance, Biotech)..."
                value={customAcademicField}
                onChange={(e) => setCustomAcademicField(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#0a0a0c] border border-slate-200 dark:border-white/[0.08] focus:border-[#5b73ff] text-slate-800 dark:focus:outline-none rounded-xl px-4 py-3.5 text-xs text-slate-800 dark:text-white/80 transition-all"
              />
            </div>
          )}

          {/* Stepper Actions */}
          <div className="flex justify-between items-center pt-5 border-t border-slate-200/80 dark:border-white/[0.04]">
            <button
              onClick={() => setStep(1)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-white/50 dark:hover:text-white transition-colors cursor-pointer"
            >
              ← Back
            </button>
            <button
              onClick={() => {
                if (isStep2Valid()) {
                  setStep(3)
                }
              }}
              disabled={!isStep2Valid()}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-bold text-white transition-all ${
                isStep2Valid()
                  ? 'bg-gradient-to-r from-[#5b73ff] to-[#485eff] hover:opacity-95 active:scale-[0.98] cursor-pointer shadow-[0_4px_20px_rgba(91,115,255,0.25)]'
                  : 'bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-slate-400 dark:text-slate-300 dark:text-white/20 cursor-not-allowed'
              }`}
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Screen 3: DNA & Domains */}
      {step === 3 && (
        <div className="onboarding-card bg-white/85 dark:bg-[#0d0d11]/85 border border-slate-200 dark:border-white/[0.06] rounded-3xl p-6 md:p-8 space-y-6 shadow-xl dark:shadow-2xl backdrop-blur-xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
              <span className="text-[10px] font-mono text-slate-500 dark:text-white/50 tracking-wider">STEP 3: DRIVERS & SKILLS</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Tell us what excites you.
            </h1>
            <p className="text-slate-500 dark:text-slate-500 dark:text-white/40 text-xs font-light">
              Select your career archetype and core domains to fine-tune recommendations.
            </p>
          </div>

          {/* Career DNA */}
          <div className="space-y-3">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Career DNA (Select all that fit your vibe)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: 'builder', label: '🏗️ Product Builder', desc: 'Obsessed with ship speed, UI details, and real user usage.' },
                { id: 'researcher', label: '🔬 Deep Tech Researcher', desc: 'Drawn to mathematics, fundamental research, algorithms.' },
                { id: 'scaler', label: '⚡ Systems Scaler', desc: 'Enjoys distributed systems, pipeline latencies, high scale.' },
                { id: 'craftsman', label: '🎨 Design Craftsman', desc: 'Delights in pixel-perfection, transitions, micro-interactions.' },
                { id: 'problem_solver', label: '🧠 Algorithm Architect', desc: 'Loves complex optimizations, data structures, and ML.' },
                { id: 'people_person', label: '🤝 Cross-Functional Leader', desc: 'Thrives in management, strategy, and partner integrations.' },
              ].map(dna => {
                const active = careerDNA.includes(dna.id)
                return (
                  <button
                    key={dna.id}
                    onClick={() => toggleDNA(dna.id)}
                    className={`flex flex-col text-left p-4 rounded-2xl border transition-all active:scale-[0.99] cursor-pointer relative ${
                      active
                        ? 'border-[#5b73ff] bg-[#5b73ff]/5 shadow-[0_0_20px_rgba(91,115,255,0.1)] text-[#5b73ff]'
                        : 'border-slate-200 dark:border-white/[0.04] bg-slate-50 dark:bg-[#09090b]/40 hover:border-slate-300 dark:hover:border-white/10 hover:bg-slate-100/50 dark:hover:bg-white/[0.02] text-slate-600 dark:text-white/50'
                    }`}
                  >
                    <span className="text-xs font-bold text-slate-800 dark:text-white/95">{dna.label}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 dark:text-white/35 mt-1 font-light leading-relaxed">{dna.desc}</span>
                    {active && (
                      <div className="absolute right-3 top-3 w-1.5 h-1.5 bg-[#5b73ff] rounded-full" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Technical Domains */}
          <div className="space-y-3 pt-2">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Technical Domains
            </span>
            <div className="flex flex-wrap gap-2">
              {['⚙️ Backend', '🎨 Frontend', '🤖 AI/ML', '📊 Data Science', '☁️ DevOps', '🔒 Cybersec', '📱 Mobile Dev', '🧩 Full Stack', '🔬 Systems Eng', '❓ Other'].map(domain => {
                const cleanName = domain === '❓ Other' ? 'Other' : domain.substring(3)
                const active = targetDomains.includes(cleanName)
                return (
                  <button
                    key={cleanName}
                    onClick={() => toggleDomain(cleanName)}
                    className={`py-2 px-3.5 rounded-xl border text-[10px] font-bold text-center transition-all cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'border-[#00c781] bg-[#00c781]/5 text-slate-900 dark:text-white font-bold shadow-[0_0_15px_rgba(0,199,129,0.08)]'
                        : 'border-slate-200 dark:border-white/[0.05] bg-slate-50 dark:bg-white/[0.01] hover:border-slate-300 dark:hover:border-white/10 hover:bg-slate-100/50 dark:hover:bg-white/[0.02] text-slate-500 dark:text-white/60'
                    }`}
                  >
                    {domain}
                    {active && <Check className="w-3 h-3 text-[#00c781]" />}
                  </button>
                )
              })}
            </div>
          </div>

          {targetDomains.includes('Other') && (
            <div className="space-y-2 p-4 bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.04] rounded-2xl animate-fadeIn">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                Specify Domain
              </span>
              <input
                type="text"
                placeholder="Enter custom technical domain (e.g. Embedded Firmware, Game Engine Dev)..."
                value={customDomainName}
                onChange={(e) => setCustomDomainName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#0a0a0c] border border-slate-200 dark:border-white/[0.08] focus:border-[#5b73ff] text-slate-800 dark:focus:outline-none rounded-xl px-4 py-3 text-xs text-slate-800 dark:text-white/80 transition-all"
              />
            </div>
          )}

          {/* Industry Sectors */}
          <div className="space-y-3 pt-2">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Preferred Industry Sectors
            </span>
            <div className="flex flex-wrap gap-2">
              {['FinTech', 'AI/LLM', 'HealthTech', 'Gaming', 'EdTech', 'Cloud Infra', 'Semiconductors', 'Open Source', 'Other'].map(ind => {
                const active = targetIndustries.includes(ind)
                return (
                  <button
                    key={ind}
                    onClick={() => toggleIndustry(ind)}
                    className={`py-2 px-3.5 rounded-xl border text-[10px] font-bold text-center transition-all cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'border-[#5b73ff] bg-[#5b73ff]/5 text-slate-900 dark:text-white font-bold shadow-[0_0_15px_rgba(91,115,255,0.08)]'
                        : 'border-slate-200 dark:border-white/[0.05] bg-slate-50 dark:bg-white/[0.01] hover:border-slate-300 dark:hover:border-white/10 hover:bg-slate-100/50 dark:hover:bg-white/[0.02] text-slate-500 dark:text-white/60'
                    }`}
                  >
                    {ind === 'Other' ? '❓ Other' : ind}
                    {active && <Check className="w-3 h-3 text-[#5b73ff]" />}
                  </button>
                )
              })}
            </div>
          </div>

          {targetIndustries.includes('Other') && (
            <div className="space-y-2 p-4 bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.04] rounded-2xl animate-fadeIn">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                Specify Sector
              </span>
              <input
                type="text"
                placeholder="Enter custom industry sector (e.g. CleanTech, SpaceTech)..."
                value={customIndustryName}
                onChange={(e) => setCustomIndustryName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#0a0a0c] border border-slate-200 dark:border-white/[0.08] focus:border-[#5b73ff] text-slate-800 dark:focus:outline-none rounded-xl px-4 py-3 text-xs text-slate-800 dark:text-white/80 transition-all"
              />
            </div>
          )}

          {/* Stepper Actions */}
          <div className="flex justify-between items-center pt-5 border-t border-slate-200/80 dark:border-white/[0.04]">
            <button
              onClick={() => setStep(2)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-white/50 dark:hover:text-white transition-colors cursor-pointer"
            >
              ← Back
            </button>
            <button
              onClick={() => {
                if (isStep3Valid()) {
                  setStep(4)
                }
              }}
              disabled={!isStep3Valid()}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-bold text-white transition-all ${
                isStep3Valid()
                  ? 'bg-gradient-to-r from-[#5b73ff] to-[#485eff] hover:opacity-95 active:scale-[0.98] cursor-pointer shadow-[0_4px_20px_rgba(91,115,255,0.25)]'
                  : 'bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-slate-400 dark:text-slate-300 dark:text-white/20 cursor-not-allowed'
              }`}
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Screen 4: Target Companies */}
      {step === 4 && (
        <div className="onboarding-card bg-white/85 dark:bg-[#0d0d11]/85 border border-slate-200 dark:border-white/[0.06] rounded-3xl p-6 md:p-8 space-y-6 shadow-xl dark:shadow-2xl backdrop-blur-xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
              <span className="text-[10px] font-mono text-slate-500 dark:text-white/50 tracking-wider">STEP 4: TARGET CORPORATES</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Company types & sizes.
            </h1>
            <p className="text-slate-500 dark:text-slate-500 dark:text-white/40 text-xs font-light">
              This helps ATLAS match you to the right team environment, from 3-person setups to giant MNC structures.
            </p>
          </div>

          {/* Company Type Preference */}
          <div className="space-y-3">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Preferred Company Structures (Select all)
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { id: 'product', label: '⚡ Product-Based Tech', desc: 'Google, Razorpay, CRED, Swiggy, Atlassian' },
                { id: 'early_startup', label: '🚀 Early Stage Startups', desc: 'Seed to Series A · High equity ownership & rapid growth' },
                { id: 'growth_startup', label: '📈 Growth Stage Scaleups', desc: 'Series C to Pre-IPO · Stripe, Databricks, Discord' },
                { id: 'enterprise', label: '🏢 Large MNCs & Enterprises', desc: 'SAP, IBM, JP Morgan Chase, Oracle' },
                { id: 'service', label: '🔧 Service-Based Consultancy', desc: 'Infosys, TCS, Cognizant, Wipro, HCLTech' },
                { id: 'global_tech', label: '🌏 Global Remote Tech', desc: 'FAANG, YC startup cohorts, US-based fully remote setups' },
              ].map(type => {
                const active = companyTypes.includes(type.id)
                return (
                  <button
                    key={type.id}
                    onClick={() => toggleCompanyType(type.id)}
                    className={`flex flex-col text-left p-4 rounded-2xl border transition-all active:scale-[0.99] cursor-pointer relative ${
                      active
                        ? 'border-[#5b73ff] bg-[#5b73ff]/5 shadow-[0_0_20px_rgba(91,115,255,0.1)] text-[#5b73ff]'
                        : 'border-slate-200 dark:border-white/[0.04] bg-slate-50 dark:bg-[#09090b]/40 hover:border-slate-300 dark:hover:border-white/10 hover:bg-slate-100/50 dark:hover:bg-white/[0.02] text-slate-600 dark:text-white/50'
                    }`}
                  >
                    <span className="text-xs font-bold text-slate-800 dark:text-white/95">{type.label}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 dark:text-white/35 mt-1 font-light leading-snug">{type.desc}</span>
                    {active && (
                      <div className="absolute right-3.5 top-3.5 w-1.5 h-1.5 bg-[#5b73ff] rounded-full" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Company Size Selector */}
          <div className="space-y-3 pt-2">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Company Size Preference
            </span>
            <div className="grid grid-cols-5 gap-2">
              {[
                { id: 'micro', label: '1-20', desc: 'Micro' },
                { id: 'small', label: '20-100', desc: 'Small' },
                { id: 'mid', label: '100-500', desc: 'Mid-size' },
                { id: 'large', label: '500+', desc: 'Large' },
                { id: 'any', label: 'Any', desc: 'No limit' },
              ].map(size => {
                const active = companySizes.includes(size.id)
                return (
                  <button
                    key={size.id}
                    onClick={() => setCompanySizes(prev => prev.includes(size.id) ? prev.filter(s => s !== size.id) : [...prev, size.id])}
                    className={`flex flex-col items-center py-3 px-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                      active
                        ? 'border-[#00c781] bg-[#00c781]/5 text-slate-900 dark:text-white font-bold shadow-[0_0_12px_rgba(0,199,129,0.08)]'
                        : 'border-slate-200 dark:border-white/[0.05] bg-slate-50 dark:bg-white/[0.01] hover:border-slate-300 dark:hover:border-white/10 text-slate-500 dark:text-white/50'
                    }`}
                  >
                    <span className="text-xs font-extrabold">{size.label}</span>
                    <span className="text-[9px] font-mono text-slate-400 dark:text-slate-400 dark:text-white/30 mt-0.5">{size.desc}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Dream Companies Selector */}
          <div className="space-y-3 pt-2">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Dream Companies (ATLAS locks/filters matching options)
            </span>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 min-h-[46px] p-2 bg-slate-50 dark:bg-[#0a0a0c] border border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/15 focus-within:border-[#5b73ff] rounded-xl transition-all items-center">
                {dreamCompanies.map(c => (
                  <span key={c} className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#5b73ff]/10 border border-[#5b73ff]/20 text-[10px] text-slate-800 dark:text-white font-mono rounded-lg">
                    {c}
                    <button type="button" onClick={() => removeDreamCompany(c)} className="text-slate-500 dark:text-white/40 hover:text-slate-800 dark:text-white/80 font-bold">&times;</button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder={dreamCompanies.length === 0 ? "Type target company and press Enter..." : ""}
                  value={companyInput}
                  onChange={(e) => setCompanyInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addDreamCompany(companyInput)
                    }
                  }}
                  className="flex-1 bg-transparent text-xs text-slate-800 dark:text-white focus:outline-none border-none py-1 min-w-[120px]"
                />
              </div>

              {/* Suggestions */}
              <div className="space-y-2">
                <p className="text-[9px] font-mono text-slate-450 dark:text-slate-400 dark:text-white/30 font-bold uppercase tracking-wider">Suggestions:</p>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_COMPANIES.filter(c => !dreamCompanies.includes(c)).map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => addDreamCompany(c)}
                      className="px-3 py-1.5 text-[9px] font-mono text-slate-500 dark:text-slate-500 dark:text-white/40 hover:text-slate-800 dark:hover:text-white/85 border border-slate-200 dark:border-white/[0.05] bg-slate-50 dark:bg-white/[0.01] hover:bg-slate-100 dark:hover:bg-white/[0.03] rounded-lg transition-colors cursor-pointer"
                    >
                      + {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Stepper Actions */}
          <div className="flex justify-between items-center pt-5 border-t border-slate-200/80 dark:border-white/[0.04]">
            <button
              onClick={() => setStep(3)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-white/50 dark:hover:text-white transition-colors cursor-pointer"
            >
              ← Back
            </button>
            <button
              onClick={() => {
                if (isStep4Valid()) {
                  setStep(5)
                }
              }}
              disabled={!isStep4Valid()}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-bold text-white transition-all ${
                isStep4Valid()
                  ? 'bg-gradient-to-r from-[#5b73ff] to-[#485eff] hover:opacity-95 active:scale-[0.98] cursor-pointer shadow-[0_4px_20px_rgba(91,115,255,0.25)]'
                  : 'bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-slate-400 dark:text-slate-300 dark:text-white/20 cursor-not-allowed'
              }`}
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Screen 5: Your Situation */}
      {step === 5 && (
        <div className="onboarding-card bg-white/85 dark:bg-[#0d0d11]/85 border border-slate-200 dark:border-white/[0.06] rounded-3xl p-6 md:p-8 space-y-6 shadow-xl dark:shadow-2xl backdrop-blur-xl text-slate-800 dark:text-white animate-fadeIn">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
              <span className="text-[10px] font-mono text-slate-500 dark:text-white/50 tracking-wider">STEP 5: LOCATION & SALARY</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Location details & salary expectations.
            </h1>
            <p className="text-slate-500 dark:text-slate-500 dark:text-white/40 text-xs font-light">
              Establish geographical, immigration constraints, and set minimum acceptable compensation rates.
            </p>
          </div>

          {/* Target Country Custom Searchable Dropdown */}
          <div className="space-y-3">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Where do you want to work? (Target Country)
            </span>
            <div className="relative" ref={countryDropdownRef}>
              <button
                type="button"
                onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                className="w-full bg-slate-50 dark:bg-[#0a0a0c] border border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/15 rounded-xl px-4 py-3.5 text-xs text-slate-800 dark:text-white/80 focus:border-[#5b73ff] focus:outline-none transition-all flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  {selectedCountryCode ? (
                    <>
                      <span className="text-sm">
                        {AVAILABLE_COUNTRIES.find(c => c.code === selectedCountryCode)?.flag}
                      </span>
                      <span className="text-white font-medium">
                        {AVAILABLE_COUNTRIES.find(c => c.code === selectedCountryCode)?.name}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-400 dark:text-white/35">Select Country...</span>
                  )}
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-500 dark:text-white/40 transition-transform duration-200 ${isCountryDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isCountryDropdownOpen && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-[#0d0d10] border border-slate-200 dark:border-white/[0.1] rounded-xl shadow-xl dark:shadow-[0_10px_35px_rgba(0,0,0,0.6)] backdrop-blur-xl z-50 overflow-hidden animate-fadeIn">
                  <div className="p-2 border-b border-slate-200 dark:border-white/[0.05] flex items-center gap-2">
                    <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-400 dark:text-white/35 shrink-0" />
                    <input
                      type="text"
                      placeholder="Search country..."
                      value={countrySearchQuery}
                      onChange={(e) => setCountrySearchQuery(e.target.value)}
                      className="w-full bg-transparent border-none text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-white/20 focus:outline-none py-1"
                      autoFocus
                    />
                    {countrySearchQuery && (
                      <button
                        type="button"
                        onClick={() => setCountrySearchQuery('')}
                        className="text-slate-500 dark:text-white/40 hover:text-white/85"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="max-h-[220px] overflow-y-auto p-1.5 space-y-0.5">
                    {countryDropdownOptions.length > 0 ? (
                      countryDropdownOptions.map((country) => (
                        <button
                          key={country.code}
                          type="button"
                          onClick={() => {
                            handleCountryChange(country.code)
                            setIsCountryDropdownOpen(false)
                            setCountrySearchQuery('')
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                            selectedCountryCode === country.code
                              ? 'bg-[#5b73ff]/10 text-[#5b73ff] dark:text-white font-bold'
                              : 'hover:bg-slate-100 dark:hover:bg-white/[0.03] text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm">{country.flag}</span>
                            <span>{country.name}</span>
                          </div>
                          {selectedCountryCode === country.code && (
                            <Check className="w-3.5 h-3.5 text-[#5b73ff]" />
                          )}
                        </button>
                      ))
                    ) : (
                      <p className="text-[10px] text-slate-400 dark:text-white/30 font-mono text-center py-4">No countries found</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {selectedCountryCode === 'OTHER' && (
            <div className="space-y-2 p-4 bg-slate-50 dark:bg-white/[0.01] border border-slate-200 dark:border-white/[0.04] rounded-2xl animate-fadeIn">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                Specify Country
              </span>
              <input
                type="text"
                placeholder="Enter country name..."
                value={customCountryName}
                onChange={(e) => setCustomCountryName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#0a0a0c] border border-slate-200 dark:border-white/[0.08] focus:border-[#5b73ff] text-slate-800 dark:focus:outline-none rounded-xl px-4 py-3 text-xs text-slate-800 dark:text-white/80 transition-all"
              />
            </div>
          )}

          {/* Preferred Cities Searchable Selector */}
          <div className="space-y-3 animate-fadeIn">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Preferred Cities in {AVAILABLE_COUNTRIES.find(c => c.code === selectedCountryCode)?.name || 'target country'}
            </span>
            <div className="relative" ref={cityDropdownRef}>
              <div className="flex flex-wrap gap-2 min-h-[46px] p-2 bg-slate-50 dark:bg-[#0a0a0c] border border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/15 focus-within:border-[#5b73ff] rounded-xl transition-all items-center">
                {preferredCities.map(city => (
                  <span key={city} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#00c781]/10 dark:bg-[#00c781]/15 border border-[#00c781]/20 text-[10px] text-slate-800 dark:text-white font-mono rounded-lg">
                    {city}
                    <button
                      type="button"
                      onClick={() => setPreferredCities(preferredCities.filter(c => c !== city))}
                      className="text-slate-500 dark:text-white/40 hover:text-slate-800 dark:text-white/80 font-bold"
                    >
                      &times;
                    </button>
                  </span>
                ))}
                <div className="flex-1 flex items-center relative min-w-[120px]">
                  <input
                    type="text"
                    placeholder={preferredCities.length === 0 ? "Search & select cities..." : ""}
                    value={citySearchQuery}
                    onFocus={() => setIsCityDropdownOpen(true)}
                    onChange={(e) => {
                      setCitySearchQuery(e.target.value)
                      setIsCityDropdownOpen(true)
                    }}
                    className="w-full bg-transparent text-xs text-slate-800 dark:text-white focus:outline-none border-none py-1 pr-6"
                  />
                  <ChevronDown 
                    className="w-4 h-4 text-slate-400 dark:text-white/30 cursor-pointer absolute right-1 top-1/2 -translate-y-1/2"
                    onClick={() => setIsCityDropdownOpen(!isCityDropdownOpen)}
                  />
                </div>
              </div>

              {isCityDropdownOpen && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-[#0d0d10] border border-slate-200 dark:border-white/[0.1] rounded-xl shadow-xl dark:shadow-[0_10px_35px_rgba(0,0,0,0.6)] backdrop-blur-xl z-50 overflow-hidden animate-fadeIn">
                  <div className="max-h-[200px] overflow-y-auto p-1.5 space-y-0.5">
                    {cityDropdownOptions.map((city) => {
                      const isChosen = preferredCities.includes(city)
                      if (city === 'Other') return null
                      return (
                        <button
                          key={city}
                          type="button"
                          onClick={() => {
                            if (isChosen) {
                              setPreferredCities(preferredCities.filter(c => c !== city))
                            } else {
                              setPreferredCities([...preferredCities, city])
                            }
                            setCitySearchQuery('')
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                            isChosen
                              ? 'bg-[#00c781]/15 text-slate-800 dark:text-white font-bold'
                              : 'hover:bg-slate-100 dark:hover:bg-white/[0.03] text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <span>{city}</span>
                          {isChosen && <Check className="w-3.5 h-3.5 text-[#00c781]" />}
                        </button>
                      )
                    })}

                    {citySearchQuery.trim() && !activeCitiesList.map(c => c.toLowerCase()).includes(citySearchQuery.trim().toLowerCase()) && (
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = citySearchQuery.trim()
                          if (!preferredCities.includes(trimmed)) {
                            setPreferredCities([...preferredCities, trimmed])
                          }
                          setCitySearchQuery('')
                        }}
                        className="w-full flex items-center justify-start gap-2 px-3.5 py-2.5 text-[#5b73ff] hover:bg-white/[0.03] text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add custom city "{citySearchQuery}"</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowCustomCityInput(true)
                        setIsCityDropdownOpen(false)
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2.5 text-slate-500 dark:text-white/40 hover:bg-white/[0.03] hover:text-white text-xs rounded-lg cursor-pointer"
                    >
                      <span>➕ Add Custom City...</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {showCustomCityInput && (
            <div className="flex gap-2 p-4 bg-white/[0.01] border border-white/[0.04] rounded-2xl animate-fadeIn">
              <input
                type="text"
                placeholder="Enter custom city..."
                value={customCityName}
                onChange={(e) => setCustomCityName(e.target.value)}
                className="flex-1 bg-slate-50 dark:bg-[#0a0a0c] border border-slate-200 dark:border-white/[0.08] focus:border-[#5b73ff] text-slate-800 dark:focus:outline-none rounded-xl px-4 py-3.5 text-xs text-slate-800 dark:text-white/80 transition-all"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    const trimmed = customCityName.trim()
                    if (trimmed) {
                      if (!preferredCities.includes(trimmed)) {
                        setPreferredCities([...preferredCities, trimmed])
                      }
                      setCustomCityName('')
                      setShowCustomCityInput(false)
                    }
                  }
                }}
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = customCityName.trim()
                  if (trimmed) {
                    if (!preferredCities.includes(trimmed)) {
                      setPreferredCities([...preferredCities, trimmed])
                    }
                    setCustomCityName('')
                    setShowCustomCityInput(false)
                  }
                }}
                className="px-5 py-3.5 rounded-xl bg-[#5b73ff] text-xs font-bold text-white hover:bg-[#485eff] transition-all cursor-pointer"
              >
                Add
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {/* Work Style Selection */}
            <div className="space-y-3">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                Work Style
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'remote_only', label: '🌐 Remote' },
                  { id: 'hybrid_prefer', label: '🔀 Hybrid' },
                  { id: 'onsite_open', label: '🏢 Onsite' },
                ].map(ws => (
                  <button
                    key={ws.id}
                    onClick={() => setWorkStyle(ws.id)}
                    className={`py-3 px-2 rounded-xl border text-[10px] font-bold text-center transition-all cursor-pointer ${
                      workStyle === ws.id
                        ? 'border-[#00c781] bg-[#00c781]/5 text-slate-900 dark:text-white font-bold shadow-[0_0_15px_rgba(0,199,129,0.08)]'
                        : 'border-slate-200 dark:border-white/[0.05] bg-slate-50 dark:bg-[#09090b]/40 hover:border-slate-300 dark:hover:border-white/10 text-slate-500 dark:text-white/60'
                    }`}
                  >
                    {ws.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Timeline */}
            <div className="space-y-3">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                Start Search Timeline
              </span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'immediate', label: '🔥 Immediately' },
                  { id: 'placement_season', label: '🎓 Placements' },
                  { id: 'summer_2026', label: '☀️ Summer 2026' },
                  { id: 'planning', label: '🔭 Just Planning' },
                ].map(t => (
                  <button
                    key={t.id}
                    onClick={() => setTimeline(t.id)}
                    className={`py-3 px-2 rounded-xl border text-[10px] font-bold text-center transition-all cursor-pointer truncate ${
                      timeline === t.id
                        ? 'border-[#5b73ff] bg-[#5b73ff]/5 text-slate-900 dark:text-white font-bold shadow-[0_0_15px_rgba(91,115,255,0.08)]'
                        : 'border-slate-200 dark:border-white/[0.05] bg-slate-50 dark:bg-[#09090b]/40 hover:border-slate-300 dark:hover:border-white/10 text-slate-500 dark:text-white/50'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Work Authorization Selector */}
          <div className="space-y-3 pt-2">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Work Authorization Context
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {(WORK_AUTH_BY_COUNTRY[selectedCountryCode] || DEFAULT_WORK_AUTH).map(authOption => (
                <button
                  key={authOption.id}
                  onClick={() => setWorkAuth(authOption.id)}
                  className={`flex items-center gap-2.5 p-3.5 rounded-2xl border transition-all text-left cursor-pointer ${
                    workAuth === authOption.id
                      ? 'border-[#5b73ff] bg-[#5b73ff]/5 text-slate-900 dark:text-white font-bold'
                      : 'border-slate-200 dark:border-white/[0.04] bg-slate-50 dark:bg-[#09090b]/40 hover:border-slate-300 dark:hover:border-white/10 text-slate-500 dark:text-white/60'
                  }`}
                >
                  <span className="text-[10px] leading-snug">{authOption.label}</span>
                </button>
              ))}
            </div>
            <p className="text-[9px] font-mono text-slate-500 dark:text-slate-400 dark:text-white/25 mt-1 flex items-start gap-1">
              <InfoIcon className="w-3.5 h-3.5 text-slate-500 dark:text-white/40 shrink-0" />
              <span>Used dynamically to bypass roles with sponsorship constraints — never disclosed to recruiters.</span>
            </p>
          </div>

          {/* Salary Expectations Glassmorphic Panel */}
          <div className="space-y-5 bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/80 dark:border-white/[0.04] rounded-2xl p-5 pt-4">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Salary Expectations Thresholds
            </span>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Internship monthly range */}
              <div className="space-y-3.5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-slate-500 dark:text-white/45">Monthly Internship (₹/mo)</span>
                  <span className="text-[11px] font-mono text-[#00c781] font-bold px-2 py-0.5 bg-[#00c781]/5 dark:bg-[#00c781]/10 rounded border border-[#00c781]/20">
                    {salaryInternship === 0 ? 'Unpaid / Open' : `₹${salaryInternship.toLocaleString()}/mo`}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="150000"
                  step="5000"
                  value={salaryInternship}
                  onChange={(e) => setSalaryInternship(parseInt(e.target.value))}
                  className="w-full h-1 bg-slate-200 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-[#5b73ff]"
                />
                <div className="flex justify-between text-[9px] text-slate-300 dark:text-white/20 font-mono">
                  <span>₹0 (Open)</span>
                  <span>₹1.5L/mo</span>
                </div>
              </div>

              {/* Full-time LPA range */}
              <div className="space-y-3.5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-slate-500 dark:text-white/45">Full-time Base (LPA)</span>
                  <span className="text-[11px] font-mono text-[#00c781] font-bold px-2 py-0.5 bg-[#00c781]/5 dark:bg-[#00c781]/10 rounded border border-[#00c781]/20">
                    ₹{salaryFulltime} LPA
                  </span>
                </div>
                <input
                  type="range"
                  min="3"
                  max="35"
                  step="1"
                  value={salaryFulltime}
                  onChange={(e) => setSalaryFulltime(parseInt(e.target.value))}
                  className="w-full h-1 bg-slate-200 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-[#5b73ff]"
                />
                <div className="flex justify-between text-[9px] text-slate-300 dark:text-white/20 font-mono">
                  <span>₹3L (Min)</span>
                  <span>₹35L+ LPA</span>
                </div>
              </div>
            </div>
          </div>

          {/* Stepper Actions */}
          <div className="flex justify-between items-center pt-5 border-t border-slate-200/80 dark:border-white/[0.04]">
            <button
              onClick={() => setStep(4)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-white/50 dark:hover:text-white transition-colors cursor-pointer"
            >
              ← Back
            </button>
            <button
              onClick={() => {
                if (isStep5Valid()) {
                  setStep(6)
                }
              }}
              disabled={!isStep5Valid()}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-bold text-white transition-all ${
                isStep5Valid()
                  ? 'bg-gradient-to-r from-[#5b73ff] to-[#485eff] hover:opacity-95 active:scale-[0.98] cursor-pointer shadow-[0_4px_20px_rgba(91,115,255,0.25)]'
                  : 'bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-slate-400 dark:text-slate-300 dark:text-white/20 cursor-not-allowed'
              }`}
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Screen 6: Resume Upload + Skill Verification */}
      {step === 6 && (
        <div className="onboarding-card bg-white/85 dark:bg-[#0d0d11]/85 border border-slate-200 dark:border-white/[0.06] rounded-3xl p-6 md:p-8 space-y-6 shadow-xl dark:shadow-2xl backdrop-blur-xl text-slate-800 dark:text-white">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#5b73ff]" />
              <span className="text-[10px] font-mono text-slate-500 dark:text-white/50 tracking-wider">STEP 6: INGESTION CHECK</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Upload resume & confirm skills.
            </h1>
            <p className="text-slate-500 dark:text-slate-500 dark:text-white/40 text-xs font-light">
              Uploading activates resume skill extraction to cross-reference targets. You can also self-rate confidence.
            </p>
          </div>

          {/* Resume Dropzone area */}
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-2xl p-8 flex flex-col items-center text-center cursor-pointer transition-all ${
              isDragActive 
                ? 'border-[#5b73ff] bg-[#5b73ff]/5 shadow-[0_0_25px_rgba(91,115,255,0.12)]'
                : 'border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#09090b]/20 hover:border-slate-300 dark:hover:border-white/15'
            }`}
          >
            <input {...getInputProps()} />
            
            {uploadPhase === 'idle' && (
              <>
                <div className="w-12 h-12 bg-slate-100 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] rounded-xl flex items-center justify-center mb-3 transition-transform hover:scale-105">
                  <Upload className="w-6 h-6 text-slate-400 dark:text-slate-400 dark:text-white/30" />
                </div>
                <h3 className="text-xs font-bold mb-1 text-slate-800 dark:text-white/90">Drop your resume here or click to browse files</h3>
                <p className="text-[9px] text-slate-400 dark:text-white/30 font-mono">PDF, DOCX accepted · Max 5MB</p>
              </>
            )}

            {(uploadPhase === 'uploading' || uploadPhase === 'parsing') && (
              <div className="w-full max-w-xs space-y-3.5">
                <div className="flex items-center justify-center gap-2 text-[10px] text-[#5b73ff] font-mono">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{uploadPhase === 'uploading' ? 'Uploading PDF file...' : 'ATLAS parsing schema details...'}</span>
                </div>
                <div className="h-1 bg-white/[0.05] rounded-full overflow-hidden relative">
                  <div className="h-full bg-gradient-to-r from-[#5b73ff] to-[#00c781] rounded-full animate-pulse" style={{ width: '75%' }} />
                </div>
                <span className="text-[9px] text-slate-400 dark:text-white/30 font-mono truncate block max-w-full">{fileName}</span>
              </div>
            )}

            {uploadPhase === 'done' && (
              <div className="flex flex-col items-center gap-2.5">
                <div className="w-11 h-11 bg-[#00c781]/10 dark:bg-[#00c781]/15 border border-[#00c781]/25 dark:border-[#00c781]/30 rounded-xl flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-[#00c781]" />
                </div>
                <h3 className="text-xs font-bold text-slate-800 dark:text-white/95">Resume Processed Successfully!</h3>
                <span className="text-[9px] text-slate-400 dark:text-white/35 font-mono">{fileName}</span>
              </div>
            )}

            {uploadPhase === 'error' && (
              <div className="flex flex-col items-center gap-2.5">
                <AlertCircle className="w-6 h-6 text-[#ff4545]" />
                <p className="text-[10px] text-[#ff4545] font-mono">{uploadError}</p>
                <span className="text-[9px] text-slate-400 dark:text-white/35 hover:underline font-bold">Click to try again</span>
              </div>
            )}
          </div>

          {/* Stretch Selection Preferences */}
          <div className="space-y-3 pt-2">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Search Tolerance Range
            </span>
            <div className="grid grid-cols-1 gap-2.5">
              {[
                { id: 'safe', label: '🎯 High Qualification Fits Only', desc: 'Focus purely on positions matching 90%+ of current profile skills' },
                { id: 'balanced', label: '⚖️ Balanced Search Feed (Recommended)', desc: 'Show safety matches combined with strategic stretch/growth opportunities' },
                { id: 'ambitious', label: '🚀 Highly Ambitious Switch', desc: 'Discover high-stretch and next-tier positions to accelerate learning' },
              ].map(s => (
                <button
                  key={s.id}
                  onClick={() => setStretchPref(s.id)}
                  className={`flex flex-col text-left p-4 rounded-2xl border transition-all active:scale-[0.99] cursor-pointer ${
                    stretchPref === s.id
                      ? 'border-[#5b73ff] bg-[#5b73ff]/5 shadow-[0_0_25px_rgba(91,115,255,0.1)] text-[#5b73ff]'
                      : 'border-slate-200 dark:border-white/[0.04] bg-slate-50 dark:bg-[#09090b]/40 hover:border-slate-300 dark:hover:border-white/10 text-slate-500 dark:text-white/50'
                  }`}
                >
                  <span className="text-xs font-bold text-slate-800 dark:text-white/95">{s.label}</span>
                  <span className="text-[10px] text-slate-400 dark:text-white/35 mt-1 font-light leading-snug">{s.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Skill Confidence Rating Grid */}
          <div className="space-y-3 pt-2">
            <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
              Skill Confidence Audit
            </span>
            <p className="text-[10px] text-slate-400 dark:text-white/30 leading-normal font-light">
              Self-rating helps ATLAS weights matching scores to avoid suggesting roles you are not ready for.
            </p>

            <div className="space-y-2 bg-slate-50 dark:bg-[#09090b]/50 border border-slate-200 dark:border-white/[0.04] p-4.5 rounded-2xl max-h-[220px] overflow-y-auto pr-1">
              {skillsList.map((skillItem, index) => (
                <div key={skillItem.skill} className="flex items-center justify-between py-2 border-b border-slate-200/60 dark:border-white/[0.03] last:border-0">
                  <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-800 dark:text-white/80">{skillItem.skill}</span>
                  
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => {
                            const updated = [...skillsList]
                            updated[index].confidence = star
                            setSkillsList(updated)
                          }}
                          className="p-0.5 transition-transform hover:scale-120"
                        >
                          <Star className={`w-3.5 h-3.5 ${
                            star <= skillItem.confidence 
                              ? 'text-[#f59e0b] fill-[#f59e0b] drop-shadow-[0_0_5px_rgba(245,158,11,0.4)]' 
                              : 'text-slate-300 dark:text-white/20'
                          }`} />
                        </button>
                      ))}
                    </div>
                    <span className="text-[9px] font-mono text-slate-400 dark:text-white/35 w-16 text-right font-medium">
                      {skillItem.confidence === 1 && 'Basic'}
                      {skillItem.confidence === 2 && 'Learning'}
                      {skillItem.confidence === 3 && 'Comfortable'}
                      {skillItem.confidence === 4 && 'Confident'}
                      {skillItem.confidence === 5 && 'Expert'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Stepper Actions */}
          <div className="flex justify-between items-center pt-5 border-t border-slate-200/80 dark:border-white/[0.04]">
            <button
              onClick={() => setStep(5)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-white/50 dark:hover:text-white transition-colors cursor-pointer"
            >
              ← Back
            </button>
            <button
              onClick={() => {
                if (isStep6Valid()) {
                  handleComplete()
                }
              }}
              disabled={!isStep6Valid()}
              className={`flex items-center gap-2 px-7 py-3.5 rounded-xl text-xs font-extrabold text-white transition-all ${
                isStep6Valid()
                  ? 'bg-gradient-to-r from-[#00c781] to-[#00b072] hover:opacity-95 active:scale-[0.98] cursor-pointer shadow-[0_4px_22px_rgba(0,199,129,0.35)]'
                  : 'bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-slate-400 dark:text-slate-300 dark:text-white/20 cursor-not-allowed'
              }`}
            >
              Assemble My Dashboard <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* REVEAL STATE (Success Dashboard Check) */}
      {step === 'reveal' && (
        <div className="onboarding-card space-y-6 animate-fadeIn">
          
          <div className="bg-gradient-to-br from-white to-slate-50 dark:from-[#0c0c0f]/95 dark:to-[#08080c]/98 border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 md:p-8 space-y-6 shadow-xl dark:shadow-2xl relative overflow-hidden backdrop-blur-xl text-slate-800 dark:text-white">
            <div className="absolute top-0 right-0 w-[350px] h-[350px] bg-[radial-gradient(circle_at_center,rgba(0,199,129,0.07),transparent_70%)] pointer-events-none -z-10" />
            
            <div className="text-center space-y-3.5">
              <div className="w-12 h-12 bg-[#00c781]/15 border border-[#00c781]/30 rounded-2xl flex items-center justify-center mx-auto mb-1 shadow-[0_0_15px_rgba(0,199,129,0.2)] animate-pulse">
                <Sparkles className="w-5 h-5 text-[#00c781]" />
              </div>
              <h1 className="font-display text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                Your Career Match Intel is live!
              </h1>
              <p className="text-slate-500 dark:text-slate-500 dark:text-white/40 text-xs font-light max-w-md mx-auto leading-relaxed">
                We've combined your onboarding preferences with our active global job databases to map optimal matches.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              {/* 1. Market Percentile */}
              <div className="bg-slate-50 dark:bg-[#09090b]/50 border border-slate-200/80 dark:border-white/[0.04] p-5 rounded-2xl space-y-3.5">
                <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                  📊 Match Percentile Score
                </span>
                <div className="space-y-2">
                  <p className="text-xs text-slate-700 dark:text-white/70 font-light leading-relaxed">
                    You rank stronger than <strong className="text-slate-900 dark:text-white font-extrabold">{percentile}%</strong> of active {targetDomains[0] || 'engineering'} job seekers.
                  </p>
                  <div className="h-2.5 bg-slate-100 dark:bg-white/5 border border-slate-200/60 dark:border-white/[0.04] rounded-full overflow-hidden relative">
                    <div 
                      className="h-full bg-gradient-to-r from-[#5b73ff] to-[#00c781] rounded-full shadow-[0_0_10px_rgba(0,199,129,0.4)]"
                      style={{ width: `${percentile}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 2. Key Gaps */}
              <div className="bg-slate-50 dark:bg-[#09090b]/50 border border-slate-200/80 dark:border-white/[0.04] p-5 rounded-2xl space-y-3.5">
                <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                  🎯 Strategic Skill Additions
                </span>
                <p className="text-[10px] text-slate-500 dark:text-white/45 font-light leading-relaxed">
                  Bridge these gaps to unlock high-tier matches:
                </p>
                <div className="space-y-2">
                  {missingSkills.map((sk) => (
                    <div key={sk.name} className="flex justify-between items-center">
                      <span className="text-xs font-mono font-bold text-slate-800 dark:text-white/80">{sk.name}</span>
                      <span className="text-[9px] font-mono text-slate-400 dark:text-white/30">{sk.relevance}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Global Ingestion Categories */}
            <div className="space-y-3.5 pt-2">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block text-center">
                Matches identified in active databases
              </span>
              
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: '⭐ Dream Roles', count: matchCounts.dream, fit: '90%+ fit · Apply', border: 'border-[#f59e0b]/20 hover:border-[#f59e0b]/40 bg-[#f59e0b]/5 text-slate-800 dark:text-white' },
                  { label: '💪 Strong Fits', count: matchCounts.strong, fit: '75-89% fit', border: 'border-[#5b73ff]/20 hover:border-[#5b73ff]/40 bg-[#5b73ff]/5 text-slate-800 dark:text-white' },
                  { label: '🎯 Reach Roles', count: matchCounts.reach, fit: '60-74% fit', border: 'border-[#a78bfa]/20 hover:border-[#a78bfa]/40 bg-[#a78bfa]/5 text-slate-800 dark:text-white' },
                  { label: '🛡️ Safe Targets', count: matchCounts.safe, fit: 'High interview odds', border: 'border-[#00c781]/20 hover:border-[#00c781]/40 bg-[#00c781]/5 text-slate-800 dark:text-white' },
                ].map(tile => (
                  <div key={tile.label} className={`border rounded-2xl p-4 flex flex-col justify-between transition-colors ${tile.border} ${tile.border.includes('text-') ? '' : 'text-slate-800 dark:text-white'}`}>
                    <span className="text-[10px] text-slate-500 dark:text-white/45 font-bold leading-tight">{tile.label}</span>
                    <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5 font-display">{tile.count}</h2>
                    <span className="text-[9px] text-slate-400 dark:text-white/30 font-mono mt-1.5 leading-none">{tile.fit}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Top Recommended Jobs list */}
            <div className="space-y-4 pt-2">
              <span className="text-[10px] text-slate-400 dark:text-white/35 font-mono uppercase tracking-wider font-bold block">
                🔥 Top 3 Direct Recommendations
              </span>

              <div className="space-y-3">
                {topJobs.map((job, idx) => (
                  <div key={idx} className="bg-white/90 dark:bg-[#09090b]/80 border border-slate-200 dark:border-white/[0.06] rounded-2xl p-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 dark:hover:border-white/15 transition-all">
                    
                    <div className="flex gap-4">
                      {/* Logo container */}
                      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${job.logoColor} p-[1px] shrink-0`}>
                        <div className="w-full h-full bg-slate-900 dark:bg-black rounded-[10px] flex items-center justify-center text-white text-[10px] font-extrabold font-mono tracking-wider">
                          {job.company.substring(0, 2).toUpperCase()}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-slate-800 dark:text-white">{job.company}</h4>
                          <span className="text-[8px] font-mono font-medium text-slate-400 dark:text-white/30">via {job.ats}</span>
                        </div>
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{job.title}</h3>
                        <div className="flex gap-3 text-[10px] font-mono text-slate-500 dark:text-white/40">
                          <span>{job.location}</span>
                          <span>·</span>
                          <span className="text-slate-600 dark:text-white/60 font-semibold">{job.meta}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-end gap-2 justify-between shrink-0">
                      <div className="text-right">
                        <span className="text-[10px] font-mono text-slate-400 dark:text-white/30 block">{job.confidence}</span>
                        <div className="flex items-center gap-1.5 justify-end mt-1">
                          <div className="w-20 h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-[#5b73ff] to-[#00c781]" style={{ width: `${job.score}%` }} />
                          </div>
                          <span className="text-xs font-extrabold text-slate-800 dark:text-white font-mono">{job.score}%</span>
                        </div>
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            </div>

            {/* Launch Dashboard action routing to Results page */}
            <div className="flex justify-center pt-4 border-t border-slate-200/80 dark:border-white/[0.04]">
              <button
                onClick={() => router.push('/results')}
                className="group flex items-center gap-2 px-8 py-4 rounded-2xl text-sm font-extrabold text-white bg-gradient-to-r from-[#5b73ff] to-[#485eff] active:scale-[0.98] transition-all cursor-pointer shadow-[0_4px_25px_rgba(91,115,255,0.4)]"
              >
                Go to Match Board 
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  )
}
