'use client'

import { useRouter } from 'next/navigation'
import { Upload, Sparkles, LayoutDashboard, ArrowRight } from 'lucide-react'

export default function DashboardPage() {
  const router = useRouter()

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">
          Welcome to the ATLAS Core
        </h1>
        <p className="text-white/40 mt-2 text-sm">
          Your AI-powered opportunity tracker and semantic resume matching dashboard.
        </p>
      </div>

      {/* Grid of features */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div 
          onClick={() => router.push('/upload')}
          className="group bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 cursor-pointer hover:border-[#5b73ff]/40 transition-all hover:bg-white/[0.01]"
        >
          <Upload className="w-8 h-8 text-[#5b73ff] mb-4 group-hover:scale-105 transition-transform" />
          <h3 className="font-display font-semibold text-lg mb-1">Resume Processing</h3>
          <p className="text-white/45 text-xs leading-relaxed">
            Upload your resume PDF to map credentials to target domains.
          </p>
        </div>

        <div 
          onClick={() => router.push('/results')}
          className="group bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 cursor-pointer hover:border-[#00c781]/40 transition-all hover:bg-white/[0.01]"
        >
          <Sparkles className="w-8 h-8 text-[#00c781] mb-4 group-hover:scale-105 transition-transform" />
          <h3 className="font-display font-semibold text-lg mb-1">Semantic Matches</h3>
          <p className="text-white/45 text-xs leading-relaxed">
            Browse ranked positions scoring similarity fit scores.
          </p>
        </div>

        <div 
          onClick={() => router.push('/tracker')}
          className="group bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 cursor-pointer hover:border-[#a78bfa]/40 transition-all hover:bg-white/[0.01]"
        >
          <LayoutDashboard className="w-8 h-8 text-[#a78bfa] mb-4 group-hover:scale-105 transition-transform" />
          <h3 className="font-display font-semibold text-lg mb-1">Application Pipeline</h3>
          <p className="text-white/45 text-xs leading-relaxed">
            Manage your recruitment stages on the Kanban tracking board.
          </p>
        </div>
      </div>
    </div>
  )
}
