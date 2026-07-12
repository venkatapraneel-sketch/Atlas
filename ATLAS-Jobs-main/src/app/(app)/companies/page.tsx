'use client'

import { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useQuery } from '@/lib/convex-supabase-mock'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../convex/_generated/api'
import { 
  Search, SlidersHorizontal, Briefcase, Globe, Users, 
  MapPin, Check, X, Building, Loader2, Sparkles, Award, Clock,
  ArrowLeft, ArrowRight
} from 'lucide-react'

function calculateMatchScore(profile: any, intel: any): number | null {
  if (!profile || !intel) return null;
  const skills = profile.skills;
  const candidateSkills = new Set<string>();
  if (Array.isArray(skills)) {
    skills.forEach((cat: any) => {
      if (Array.isArray(cat.skills)) {
        cat.skills.forEach((s: any) => candidateSkills.add(String(s).toLowerCase().trim()));
      }
    });
  }

  const techStack = intel.technologyStack || intel.technology_stack;
  if (!techStack) return null;

  const companySkills = new Set<string>([
    ...(techStack.languages || []).map((s: string) => s.toLowerCase().trim()),
    ...(techStack.frameworks || []).map((s: string) => s.toLowerCase().trim()),
    ...(techStack.cloudPlatforms || []).map((s: string) => s.toLowerCase().trim()),
    ...(techStack.databases || []).map((s: string) => s.toLowerCase().trim()),
    ...(techStack.developerTools || []).map((s: string) => s.toLowerCase().trim()),
    ...(techStack.aiTechnologies || []).map((s: string) => s.toLowerCase().trim()),
    ...(techStack.infrastructureTools || []).map((s: string) => s.toLowerCase().trim()),
  ]);

  if (companySkills.size === 0) return null;

  let matchedCount = 0;
  companySkills.forEach((skill) => {
    if (candidateSkills.has(skill)) {
      matchedCount++;
    }
  });

  return Math.round((matchedCount / companySkills.size) * 100);
}

export default function CompaniesPage() {
  const [queryText, setQueryText] = useState('')
  const [industry, setIndustry] = useState('')
  const [technology, setTechnology] = useState('')
  const [location, setLocation] = useState('')
  const [companySize, setCompanySize] = useState('')
  const [publicPrivateStatus, setPublicPrivateStatus] = useState('')
  const [remoteHiring, setRemoteHiring] = useState<boolean | undefined>(undefined)
  const [internshipHiring, setInternshipHiring] = useState<boolean | undefined>(undefined)
  const [newGradHiring, setNewGradHiring] = useState<boolean | undefined>(undefined)
  const [engineeringHiring, setEngineeringHiring] = useState<boolean | undefined>(undefined)

  const [showFilters, setShowFilters] = useState(true)

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const ITEMS_PER_PAGE = 10

  // Reset page when filter criteria change
  useEffect(() => {
    setCurrentPage(1)
  }, [
    queryText, industry, technology, location, companySize,
    publicPrivateStatus, remoteHiring, internshipHiring,
    newGradHiring, engineeringHiring
  ])

  // Retrieve searched companies from Convex
  const searchResults = useQuery(api.company_intelligence.search, {
    queryText: queryText || undefined,
    industry: industry || undefined,
    technology: technology || undefined,
    location: location || undefined,
    companySize: companySize || undefined,
    publicPrivateStatus: publicPrivateStatus || undefined,
    remoteHiring: remoteHiring ?? undefined,
    internshipHiring: internshipHiring ?? undefined,
    newGradHiring: newGradHiring ?? undefined,
    engineeringHiring: engineeringHiring ?? undefined,
  })

  // List unique industries and tech stack options from list of all companies
  const allCompanies = useQuery(api.company_intelligence.listAll)

  const { userId } = useAuth()
  const profile = useQuery(api.profiles.getDraft, { clerkId: userId || undefined })
  const [sortBy, setSortBy] = useState<'match-desc' | 'match-asc' | 'openings-desc' | 'openings-asc'>('match-desc')

  // Process search results with match scores and sorting
  const processedResults = useMemo(() => {
    if (!searchResults) return []
    
    const mapped = searchResults.map((item: any) => {
      const score = calculateMatchScore(profile, item.intelligence)
      return {
        ...item,
        matchScore: score
      }
    })

    return [...mapped].sort((a: any, b: any) => {
      if (sortBy === 'match-desc') {
        const scoreA = a.matchScore ?? -1
        const scoreB = b.matchScore ?? -1
        if (scoreB !== scoreA) return scoreB - scoreA
        return (b.intelligence?.activeOpenings ?? 0) - (a.intelligence?.activeOpenings ?? 0)
      }
      if (sortBy === 'match-asc') {
        const scoreA = a.matchScore ?? 999
        const scoreB = b.matchScore ?? 999
        if (scoreB !== scoreA) return scoreA - scoreB
        return (b.intelligence?.activeOpenings ?? 0) - (a.intelligence?.activeOpenings ?? 0)
      }
      if (sortBy === 'openings-desc') {
        const openingsA = a.intelligence?.activeOpenings ?? 0
        const openingsB = b.intelligence?.activeOpenings ?? 0
        if (openingsB !== openingsA) return openingsB - openingsA
        return (b.matchScore ?? -1) - (a.matchScore ?? -1)
      }
      if (sortBy === 'openings-asc') {
        const openingsA = a.intelligence?.activeOpenings ?? 0
        const openingsB = b.intelligence?.activeOpenings ?? 0
        if (openingsB !== openingsA) return openingsA - openingsB
        return (b.matchScore ?? -1) - (a.matchScore ?? -1)
      }
      return 0
    })
  }, [searchResults, profile, sortBy])

  // Slice current companies page
  const totalPages = useMemo(() => {
    return Math.ceil(processedResults.length / ITEMS_PER_PAGE)
  }, [processedResults])

  const currentCompanies = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return processedResults.slice(start, start + ITEMS_PER_PAGE)
  }, [processedResults, currentPage])

  const renderPagination = () => {
    if (processedResults.length === 0) return null

    const maxVisiblePages = 5
    let startPage = Math.max(1, currentPage - 2)
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1)

    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1)
    }

    return (
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 py-4 px-6 border border-white/[0.04] bg-white/[0.01] rounded-2xl backdrop-blur-md mt-6 w-full col-span-full">
        <span className="text-xs text-white/35 font-mono">
          Showing <span className="text-white/70 font-semibold">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to{" "}
          <span className="text-white/70 font-semibold">{Math.min(currentPage * ITEMS_PER_PAGE, processedResults.length)}</span> of{" "}
          <span className="text-white/70 font-semibold">{processedResults.length}</span> results
        </span>

        {/* Sort Selector Dropdown */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-white/30 font-mono uppercase whitespace-nowrap">Sort:</span>
          <select
            value={sortBy}
            onChange={(e: any) => setSortBy(e.target.value)}
            className="bg-[#0f0f0f] border border-white/[0.08] focus:border-[#5b73ff]/50 rounded-xl py-1.5 px-2.5 text-xs text-white/75 outline-none transition-all cursor-pointer"
          >
            <option value="match-desc" className="bg-[#0f0f0f]">Highest Match</option>
            <option value="match-asc" className="bg-[#0f0f0f]">Lowest Match</option>
            <option value="openings-desc" className="bg-[#0f0f0f]">Highest Openings</option>
            <option value="openings-asc" className="bg-[#0f0f0f]">Lowest Openings</option>
          </select>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="flex items-center justify-center w-8 h-8 rounded-xl border border-white/[0.05] text-white/50 hover:text-white/90 hover:bg-white/[0.03] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            {startPage > 1 && (
              <>
                <button
                  onClick={() => setCurrentPage(1)}
                  className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer ${
                    currentPage === 1
                      ? "bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-white font-bold"
                      : "text-white/45 hover:text-white/80 border border-transparent hover:bg-white/[0.02]"
                  }`}
                >
                  1
                </button>
                {startPage > 2 && <span className="text-white/30 text-xs px-1 font-mono">...</span>}
              </>
            )}

            {Array.from({ length: endPage - startPage + 1 }).map((_, i) => {
              const pageNum = startPage + i
              return (
                <button
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer ${
                    currentPage === pageNum
                      ? "bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-white font-bold"
                      : "text-white/45 hover:text-white/80 border border-transparent hover:bg-white/[0.02]"
                  }`}
                >
                  {pageNum}
                </button>
              )
            })}

            {endPage < totalPages && (
              <>
                {endPage < totalPages - 1 && <span className="text-white/30 text-xs px-1 font-mono">...</span>}
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  className={`w-8 h-8 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer ${
                    currentPage === totalPages
                      ? "bg-[#5b73ff]/20 border border-[#5b73ff]/30 text-white font-bold"
                      : "text-white/45 hover:text-white/80 border border-transparent hover:bg-white/[0.02]"
                  }`}
                >
                  {totalPages}
                </button>
              </>
            )}

            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="flex items-center justify-center w-8 h-8 rounded-xl border border-white/[0.05] text-white/50 hover:text-white/90 hover:bg-white/[0.03] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    )
  }

  const uniqueIndustries = useMemo(() => {
    if (!allCompanies) return []
    const inds = new Set<string>()
    allCompanies.forEach((item: any) => {
      const ind = item.intelligence?.industry || item.company.industry
      if (ind) inds.add(ind)
    })
    return Array.from(inds).sort()
  }, [allCompanies])

  const uniqueTechnologies = useMemo(() => {
    if (!allCompanies) return []
    const techs = new Set<string>()
    allCompanies.forEach((item: any) => {
      const stack = item.intelligence?.technologyStack
      if (stack) {
        stack.languages.forEach((t: string) => techs.add(t))
        stack.frameworks.forEach((t: string) => techs.add(t))
        stack.cloudPlatforms.forEach((t: string) => techs.add(t))
      }
    })
    return Array.from(techs).sort()
  }, [allCompanies])

  const resetFilters = () => {
    setQueryText('')
    setIndustry('')
    setTechnology('')
    setLocation('')
    setCompanySize('')
    setPublicPrivateStatus('')
    setRemoteHiring(undefined)
    setInternshipHiring(undefined)
    setNewGradHiring(undefined)
    setEngineeringHiring(undefined)
  }

  const isLoading = searchResults === undefined

  return (
    <div className="space-y-8 max-w-6xl mx-auto px-4 select-text">
      {/* Header Card */}
      <div className="relative bg-gradient-to-br from-[#0f0f0f] to-[#0a0a0a] border border-white/[0.06] rounded-2xl p-6 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 overflow-hidden">
        <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-[radial-gradient(circle_at_center,rgba(91,115,255,0.05),transparent_70%)] pointer-events-none -z-10" />
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl font-bold tracking-tight text-white">Company Intelligence</h1>
            <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold text-[#5b73ff] bg-[#5b73ff]/10 border border-[#5b73ff]/20">
              <Building className="w-3 h-3" /> Canonical Layer
            </span>
          </div>
          <p className="text-sm text-white/50 max-w-xl font-light">
            Search structured company profiles, verified developer technology stacks, historical hiring patterns, and explainable score analytics.
          </p>
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.08] text-sm text-white/70 hover:text-white hover:border-white/20 transition-all font-semibold"
        >
          <SlidersHorizontal className="w-4 h-4" /> {showFilters ? 'Hide Filters' : 'Show Filters'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Filters Sidebar */}
        {showFilters && (
          <div className="lg:col-span-1 space-y-6 bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-5 h-fit">
            <h3 className="text-xs font-mono uppercase text-white/45 tracking-wider flex items-center justify-between">
              <span>Filter Workspace</span>
              <button 
                onClick={resetFilters} 
                className="text-[10px] text-[#5b73ff] hover:underline"
              >
                Reset All
              </button>
            </h3>

            {/* Keyword Search */}
            <div className="space-y-2">
              <label className="text-[10px] text-white/30 font-mono uppercase">Search Company</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                <input
                  type="text"
                  placeholder="Name, aliases, keyword..."
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff]/50 rounded-xl py-2 pl-9 pr-4 text-sm text-white placeholder-white/20 outline-none transition-all"
                />
              </div>
            </div>

            {/* Industry Selection */}
            <div className="space-y-2">
              <label className="text-[10px] text-white/30 font-mono uppercase">Industry</label>
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff]/50 rounded-xl py-2 px-3 text-sm text-white/75 outline-none transition-all appearance-none"
              >
                <option value="" className="bg-[#0f0f0f] text-white/40">All Industries</option>
                {uniqueIndustries.map((ind) => (
                  <option key={ind} value={ind} className="bg-[#0f0f0f] text-white">{ind}</option>
                ))}
              </select>
            </div>

            {/* Tech Stack filter */}
            <div className="space-y-2">
              <label className="text-[10px] text-white/30 font-mono uppercase">Technology Stack</label>
              <select
                value={technology}
                onChange={(e) => setTechnology(e.target.value)}
                className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff]/50 rounded-xl py-2 px-3 text-sm text-white/75 outline-none transition-all appearance-none"
              >
                <option value="" className="bg-[#0f0f0f] text-white/40">All Technologies</option>
                {uniqueTechnologies.map((tech) => (
                  <option key={tech} value={tech} className="bg-[#0f0f0f] text-white">{tech}</option>
                ))}
              </select>
            </div>

            {/* Location filter */}
            <div className="space-y-2">
              <label className="text-[10px] text-white/30 font-mono uppercase">Location / HQ</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                <input
                  type="text"
                  placeholder="City, State, Country..."
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff]/50 rounded-xl py-2 pl-9 pr-4 text-sm text-white placeholder-white/20 outline-none transition-all"
                />
              </div>
            </div>

            {/* Company Size */}
            <div className="space-y-2">
              <label className="text-[10px] text-white/30 font-mono uppercase">Company Size</label>
              <select
                value={companySize}
                onChange={(e) => setCompanySize(e.target.value)}
                className="w-full bg-white/[0.02] border border-white/[0.08] focus:border-[#5b73ff]/50 rounded-xl py-2 px-3 text-sm text-white/75 outline-none transition-all appearance-none"
              >
                <option value="" className="bg-[#0f0f0f] text-white/40">All Sizes</option>
                <option value="1-10" className="bg-[#0f0f0f] text-white">1 - 10 employees</option>
                <option value="11-50" className="bg-[#0f0f0f] text-white">11 - 50 employees</option>
                <option value="51-200" className="bg-[#0f0f0f] text-white">51 - 200 employees</option>
                <option value="201-500" className="bg-[#0f0f0f] text-white">201 - 500 employees</option>
                <option value="501-1000" className="bg-[#0f0f0f] text-white">501 - 1,000 employees</option>
                <option value="1001-5000" className="bg-[#0f0f0f] text-white">1,001 - 5,000 employees</option>
                <option value="5001-10000" className="bg-[#0f0f0f] text-white">5,001 - 10,000 employees</option>
                <option value="10000+" className="bg-[#0f0f0f] text-white">10,000+ employees</option>
              </select>
            </div>

            {/* Public/Private */}
            <div className="space-y-2">
              <label className="text-[10px] text-white/30 font-mono uppercase">Public / Private</label>
              <div className="flex rounded-xl overflow-hidden border border-white/[0.08] bg-white/[0.01]">
                <button
                  onClick={() => setPublicPrivateStatus(publicPrivateStatus === 'public' ? '' : 'public')}
                  className={`flex-1 py-1.5 text-xs font-mono font-medium transition-all ${
                    publicPrivateStatus === 'public' 
                      ? 'bg-[#5b73ff] text-white' 
                      : 'text-white/40 hover:text-white/60'
                  }`}
                >
                  Public
                </button>
                <button
                  onClick={() => setPublicPrivateStatus(publicPrivateStatus === 'private' ? '' : 'private')}
                  className={`flex-1 py-1.5 text-xs font-mono font-medium transition-all ${
                    publicPrivateStatus === 'private' 
                      ? 'bg-[#5b73ff] text-white' 
                      : 'text-white/40 hover:text-white/60'
                  }`}
                >
                  Private
                </button>
              </div>
            </div>

            {/* Binary hiring toggles */}
            <div className="space-y-3 pt-3 border-t border-white/[0.06]">
              <label className="text-[10px] text-white/30 font-mono uppercase">Hiring Targets</label>
              
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/70">Remote Hiring</span>
                <button
                  onClick={() => setRemoteHiring(remoteHiring === true ? undefined : true)}
                  className={`w-9 h-5 rounded-full transition-colors relative outline-none ${
                    remoteHiring === true ? 'bg-[#5b73ff]' : 'bg-white/[0.08]'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full bg-white absolute top-[3px] transition-all ${
                    remoteHiring === true ? 'left-[17px]' : 'left-[3px]'
                  }`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-white/70">Internship Programs</span>
                <button
                  onClick={() => setInternshipHiring(internshipHiring === true ? undefined : true)}
                  className={`w-9 h-5 rounded-full transition-colors relative outline-none ${
                    internshipHiring === true ? 'bg-[#5b73ff]' : 'bg-white/[0.08]'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full bg-white absolute top-[3px] transition-all ${
                    internshipHiring === true ? 'left-[17px]' : 'left-[3px]'
                  }`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-white/70">New Grad / Entry</span>
                <button
                  onClick={() => setNewGradHiring(newGradHiring === true ? undefined : true)}
                  className={`w-9 h-5 rounded-full transition-colors relative outline-none ${
                    newGradHiring === true ? 'bg-[#5b73ff]' : 'bg-white/[0.08]'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full bg-white absolute top-[3px] transition-all ${
                    newGradHiring === true ? 'left-[17px]' : 'left-[3px]'
                  }`} />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-white/70">Active Engineers Hiring</span>
                <button
                  onClick={() => setEngineeringHiring(engineeringHiring === true ? undefined : true)}
                  className={`w-9 h-5 rounded-full transition-colors relative outline-none ${
                    engineeringHiring === true ? 'bg-[#5b73ff]' : 'bg-white/[0.08]'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full bg-white absolute top-[3px] transition-all ${
                    engineeringHiring === true ? 'left-[17px]' : 'left-[3px]'
                  }`} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Results Workspace */}
        <div className={showFilters ? 'lg:col-span-3 space-y-6' : 'lg:col-span-4 space-y-6'}>
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 bg-[#0f0f0f] border border-white/[0.06] rounded-2xl">
              <Loader2 className="w-8 h-8 text-[#5b73ff] animate-spin" />
              <span className="mt-3 text-sm text-white/50 font-mono">Synthesizing matched company nodes...</span>
            </div>
          ) : !searchResults || searchResults.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-[#0f0f0f] border border-white/[0.06] rounded-2xl text-center px-6">
              <Building className="w-12 h-12 text-white/20 mb-4" />
              <h3 className="text-lg font-bold text-white mb-2">No Companies Found</h3>
              <p className="text-sm text-white/40 max-w-sm mb-6 font-light">
                No active company profiles matched your filter combinations. Try resetting filters or updating keywords.
              </p>
              <button
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#5b73ff] hover:bg-[#4a62ee] transition-colors"
              >
                Reset Filter Workspace
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {renderPagination()}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {currentCompanies.map((item: any) => {
                  const comp = item.company
                  const intel = item.intelligence
                  const companyName = intel?.canonicalName || comp.name
                  
                  // Tech list combination
                  const techs = intel ? (
                    intel.technologyStack.languages.concat(intel.technologyStack.frameworks)
                  ) : []

                  return (
                    <div 
                      key={comp._id}
                      className="relative bg-gradient-to-br from-[#0f0f0f] to-[#0a0a0a] border border-white/[0.06] hover:border-[#5b73ff]/30 rounded-2xl p-5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 overflow-hidden group"
                    >
                      {/* Ambient light glow on card hover */}
                      <div className="absolute inset-0 bg-gradient-to-br from-[#5b73ff]/[0.01] to-transparent pointer-events-none" />

                      <div className="space-y-4">
                        {/* Logo and title */}
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-white/[0.02] border border-white/[0.08] flex items-center justify-center font-display font-black text-lg text-white/70 group-hover:text-white transition-all overflow-hidden relative">
                            {comp.logoUrl || intel?.logo ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img 
                                src={comp.logoUrl || intel?.logo || ''} 
                                alt={`${companyName} Logo`}
                                className="w-full h-full object-contain p-1"
                                onError={(e) => {
                                  // On load failure, hide img and show initials behind it
                                  const target = e.currentTarget as HTMLImageElement;
                                  target.style.display = 'none';
                                  const parent = target.parentElement;
                                  if (parent && !parent.querySelector('.logo-fallback')) {
                                    const span = document.createElement('span');
                                    span.className = 'logo-fallback font-display font-black text-lg text-white/70';
                                    span.textContent = companyName.substring(0, 2).toUpperCase();
                                    parent.appendChild(span);
                                  }
                                }}
                              />
                            ) : (
                              companyName.substring(0, 2).toUpperCase()
                            )}
                          </div>

                          <div>
                            <h3 className="font-semibold text-white text-base leading-tight group-hover:text-[#5b73ff] transition-all">
                              {companyName}
                            </h3>
                            <p className="text-xs text-white/40 font-mono mt-0.5">
                              {intel?.industry || comp.industry || 'Technology'}
                            </p>
                          </div>
                        </div>

                        {/* Bio */}
                        <p className="text-xs text-white/60 leading-relaxed font-light line-clamp-2 h-8">
                          {intel?.description || comp.description || `${companyName} corporate profile details currently loading. Review listings for stack metrics.`}
                        </p>

                        {/* Locations and Size */}
                        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[10px] font-mono text-white/35">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-white/20" />
                            {intel?.headquarters || 'United States'}
                          </span>
                          {intel?.companySize && (
                            <span className="flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-white/20" />
                              {intel.companySize}
                            </span>
                          )}
                          {intel?.foundedYear && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-white/20" />
                              Est. {intel.foundedYear}
                            </span>
                          )}
                        </div>

                        {/* Targets */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {intel?.remoteHiring && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold text-[#00c781] bg-[#00c781]/10 border border-[#00c781]/25">
                              Remote Openings
                            </span>
                          )}
                          {intel?.internshipHiring && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold text-[#5b73ff] bg-[#5b73ff]/10 border border-[#5b73ff]/25">
                              Internships
                            </span>
                          )}
                          {intel?.newGradHiring && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold text-amber-500 bg-amber-500/10 border border-amber-500/25">
                              New Grad
                            </span>
                          )}
                        </div>

                        {/* Tech stack */}
                        {techs.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <p className="text-[9px] font-mono text-white/20 uppercase tracking-wider">Verified Tech Stack</p>
                            <div className="flex flex-wrap gap-1">
                              {techs.slice(0, 5).map((tech: string, idx: number) => (
                                <span 
                                  key={idx}
                                  className="px-2 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] text-[9px] font-mono text-white/60"
                                >
                                  {tech}
                                </span>
                              ))}
                              {techs.length > 5 && (
                                <span className="px-1.5 py-0.5 rounded bg-[#5b73ff]/5 text-[9px] font-mono text-[#5b73ff] font-semibold">
                                  +{techs.length - 5} More
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Footer scores and link */}
                      <div className="mt-5 pt-4 border-t border-white/[0.05] flex items-center justify-between gap-4">
                        {/* Active openings & score */}
                        <div className="flex items-center gap-4 text-xs font-mono">
                          <span className="text-white/35">
                            Openings: <strong className="text-white">{intel?.activeOpenings ?? 0}</strong>
                          </span>
                          {item.matchScore !== null ? (
                            <span className="flex items-center gap-1 text-[#00c781] font-semibold">
                              <Sparkles className="w-3.5 h-3.5" />
                              Score: {item.matchScore}%
                            </span>
                          ) : (
                            <span className="text-white/30 italic">No Match Data</span>
                          )}
                        </div>

                        <Link
                          href={`/company/${comp._id}`}
                          className="flex items-center gap-1.5 text-xs font-semibold text-white bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] hover:border-white/20 rounded-xl px-3.5 py-2 transition-all font-sans"
                        >
                          Workspace
                        </Link>
                      </div>
                    </div>
                  )
                })}
              </div>
              {renderPagination()}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
