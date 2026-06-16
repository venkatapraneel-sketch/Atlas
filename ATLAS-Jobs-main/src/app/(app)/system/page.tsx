'use client'

import { useRef, useState } from 'react'
import { useQuery } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../convex/_generated/api'
import { fetchWithAuth } from '@/lib/api/client'
import { 
  Play, 
  Database, 
  CheckCircle, 
  XCircle, 
  RefreshCw, 
  Calendar, 
  AlertTriangle, 
  Terminal, 
  Layers 
} from 'lucide-react'

export default function SystemMonitoringPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const { getToken } = useAuth()
  
  // 1. Fetch real status from Convex reactive queries
  const runs = useQuery(api.ingestionRuns.listRecent, { limit: 15 }) ?? []
  const activeRun = useQuery(api.ingestionRuns.getActive)
  
  const [triggering, setTriggering] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Determine current system status
  const systemState = activeRun 
    ? 'running' 
    : (runs[0]?.status === 'failed' ? 'failed' : 'idle')

  const handleTriggerIngest = async () => {
    setTriggering(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    
    try {
      const token = await getToken()
      if (!token) {
        throw new Error('Authentication token not found. Please log in.')
      }

      const res = await fetchWithAuth('/pipeline/ingest', token, {
        method: 'POST',
        body: JSON.stringify({
          sources: ["Summer2026-Internships", "New-Grad-Positions"]
        })
      })

      if (res.status === 'pending') {
        setSuccessMsg('Ingestion run triggered successfully!')
      } else {
        throw new Error(res.detail || 'Unexpected response status')
      }
    } catch (err: any) {
      console.error(err)
      setErrorMsg(err.message || 'Failed to trigger pipeline ingestion')
    } finally {
      setTriggering(false)
    }
  }

  // Format timestamp helper
  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  // Calculate run runtime
  const formatDuration = (started: number, completed?: number) => {
    if (!completed) return '—'
    const durationMs = completed - started
    return `${(durationMs / 1000).toFixed(1)}s`
  }

  // Find the last failed run's error log
  const lastFailedRun = runs.find((r: any) => r.status === 'failed')

  return (
    <div ref={containerRef} className="max-w-7xl mx-auto px-4 md:px-8 py-6">
      
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs text-[#5b73ff] font-mono uppercase tracking-[0.15em] mb-2 font-bold">
            Administrative panel
          </p>
          <h1 className="font-display text-4xl font-extrabold text-white tracking-tight">
            Ingestion Monitoring
          </h1>
        </div>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* Left Col: Trigger and Live Status */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* Status Box */}
          <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-6 rounded-2xl backdrop-blur-xl space-y-5">
            <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider pb-3 border-b border-white/[0.05]">
              Crawler Controller
            </h3>

            {/* Current State Indicator */}
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/40">Status:</span>
              {systemState === 'running' && (
                <span className="flex items-center gap-1.5 text-xs text-[#ff9500] font-mono bg-[#ff9500]/10 px-2.5 py-1 rounded-full border border-[#ff9500]/20 animate-pulse font-bold">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> In Progress
                </span>
              )}
              {systemState === 'failed' && (
                <span className="flex items-center gap-1.5 text-xs text-[#ff4545] font-mono bg-[#ff4545]/10 px-2.5 py-1 rounded-full border border-[#ff4545]/20 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" /> FAILED
                </span>
              )}
              {systemState === 'idle' && (
                <span className="flex items-center gap-1.5 text-xs text-[#00c781] font-mono bg-[#00c781]/10 px-2.5 py-1 rounded-full border border-[#00c781]/20 font-bold">
                  <CheckCircle className="w-3.5 h-3.5" /> IDLE
                </span>
              )}
            </div>

            {/* Ingestion run trigger button */}
            <button
              onClick={handleTriggerIngest}
              disabled={triggering || systemState === 'running'}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold text-white transition-all hover:opacity-90 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none"
              style={{
                background: '#5b73ff',
                boxShadow: '0 0 16px rgba(91,115,255,0.25)',
              }}
            >
              <Play className="w-4 h-4" />
              {triggering ? 'Triggering...' : 'Run Ingestion Now'}
            </button>

            {/* Messages */}
            {successMsg && (
              <p className="text-xs text-[#00c781] bg-[#00c781]/10 p-3 rounded-xl border border-[#00c781]/20 font-medium">
                {successMsg}
              </p>
            )}
            {errorMsg && (
              <p className="text-xs text-[#ff4545] bg-[#ff4545]/10 p-3 rounded-xl border border-[#ff4545]/20 font-medium">
                {errorMsg}
              </p>
            )}
          </div>

          {/* Error Log Console */}
          <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-6 rounded-2xl backdrop-blur-xl space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-white/[0.05]">
              <Terminal className="w-4 h-4 text-white/30" />
              <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider">
                Error Output Console
              </h3>
            </div>

            {lastFailedRun ? (
              <div className="bg-black/80 border border-white/[0.04] p-4 rounded-xl font-mono text-[10px] text-red-400 overflow-x-auto leading-relaxed max-h-60 whitespace-pre-wrap">
                <p className="text-white/30 mb-2">// Last Run Failure Logs · {formatTime(lastFailedRun.startedAt)}</p>
                <p className="font-semibold">{lastFailedRun.error || 'Unknown stack exception.'}</p>
              </div>
            ) : (
              <p className="text-xs text-white/25 italic py-4 text-center">
                No pipeline failure trace registered.
              </p>
            )}
          </div>

        </div>

        {/* Right Col: Ingestion Runs Table */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-6 rounded-2xl backdrop-blur-xl">
            <div className="flex items-center gap-2 pb-4 border-b border-white/[0.05] mb-5">
              <Layers className="w-4 h-4 text-white/30" />
              <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider">
                Historical Sync Executions
              </h3>
            </div>

            {runs.length === 0 ? (
              <p className="text-xs text-white/20 italic text-center py-10">
                No ingestion runs registered.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.05] text-white/30 font-mono">
                      <th className="py-3 font-semibold">Start Date</th>
                      <th className="py-3 font-semibold">Source</th>
                      <th className="py-3 font-semibold text-center">Status</th>
                      <th className="py-3 font-semibold text-center">Fetched</th>
                      <th className="py-3 font-semibold text-center">Upserted</th>
                      <th className="py-3 font-semibold text-center">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((run: any) => (
                      <tr key={run._id} className="border-b border-white/[0.03] text-white/60 hover:bg-white/[0.01] transition-colors">
                        <td className="py-3.5 font-mono">{formatTime(run.startedAt)}</td>
                        <td className="py-3.5 font-mono text-white/80">{run.source}</td>
                        <td className="py-3.5 text-center">
                          {run.status === 'completed' && (
                            <span className="inline-block text-[10px] text-[#00c781] bg-[#00c781]/10 px-2 py-0.5 rounded border border-[#00c781]/25 font-bold font-mono">
                              SUCCESS
                            </span>
                          )}
                          {run.status === 'running' && (
                            <span className="inline-block text-[10px] text-[#ff9500] bg-[#ff9500]/10 px-2 py-0.5 rounded border border-[#ff9500]/25 font-bold font-mono animate-pulse">
                              RUNNING
                            </span>
                          )}
                          {run.status === 'failed' && (
                            <span className="inline-block text-[10px] text-[#ff4545] bg-[#ff4545]/10 px-2 py-0.5 rounded border border-[#ff4545]/25 font-bold font-mono">
                              FAILED
                            </span>
                          )}
                          {run.status === 'pending' && (
                            <span className="inline-block text-[10px] text-white/30 bg-white/[0.05] px-2 py-0.5 rounded border border-white/[0.1] font-bold font-mono">
                              PENDING
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 text-center font-mono font-semibold">{run.jobsFetched}</td>
                        <td className="py-3.5 text-center font-mono font-semibold text-[#5b73ff]">{run.jobsUpserted}</td>
                        <td className="py-3.5 text-center font-mono">{formatDuration(run.startedAt, run.completedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  )
}
