'use client'

import { useRef, useState, useEffect } from 'react'
import { useQuery } from 'convex/react'
import { useAuth } from '@clerk/nextjs'
import { api } from '../../../../convex/_generated/api'
import { fetchWithAuth } from '@/lib/api/client'
import { 
  Play, Pause, Square, RotateCcw, Download, FileText,
  Activity, Database, CheckCircle, XCircle, RefreshCw, 
  Calendar, AlertTriangle, Terminal, Layers, Cpu, HardDrive, 
  Compass, Radio, ToggleLeft, ToggleRight, Loader2
} from 'lucide-react'

interface LiveStatus {
  status: string
  paused: boolean
  running_stage: string
  progress_percent: number
  current_source: string
  elapsed_time: number
  jobs_downloaded: number
  jobs_parsed: number
  jobs_updated: number
  jobs_inserted: number
  jobs_archived: number
  jobs_removed: number
  duplicate_count: number
  failed_count: number
  retry_count: number
  requests_per_second: number
  validation_status: string
  cpu_usage_estimate: number
  memory_usage_estimate: number
  jobs_per_second: number
  next_run_time: number
  last_success_time: number
  live_logs: string[]
  dry_run: boolean
  validate_only: boolean
  incremental: boolean
}

export default function SystemMonitoringPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const { getToken } = useAuth()
  
  // Historical runs list from Convex
  const runs = useQuery(api.ingestionRuns.listRecent, { limit: 10 }) ?? []
  
  // Live monitoring states
  const [liveStatus, setLiveStatus] = useState<LiveStatus | null>(null)
  const [controlling, setControlling] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Fetch live pipeline status from FastAPI
  const fetchLiveStatus = async () => {
    try {
      const token = await getToken()
      if (!token) return
      const data = await fetchWithAuth('/pipeline/status', token)
      setLiveStatus(data)
    } catch (err) {
      console.error("Failed to fetch live pipeline status:", err)
    }
  }

  // Poll live status periodically
  useEffect(() => {
    fetchLiveStatus()
    const interval = setInterval(() => {
      fetchLiveStatus()
    }, 1500)
    return () => clearInterval(interval)
  }, [])

  // Ingestion run controls trigger
  const handleControlAction = async (action: string) => {
    setControlling(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    
    try {
      const token = await getToken()
      if (!token) {
        throw new Error('Authentication token not found. Please log in.')
      }

      const res = await fetchWithAuth('/pipeline/control', token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      })

      setSuccessMsg(res.message || 'Action executed successfully!')
      fetchLiveStatus()
    } catch (err: any) {
      console.error(err)
      setErrorMsg(err.message || 'Failed to transmit control action.')
    } finally {
      setControlling(false)
    }
  }

  // Export logs to txt
  const handleExportLogs = async () => {
    try {
      const token = await getToken()
      const data = await fetchWithAuth('/pipeline/export-logs', token)
      const blob = new Blob([data.logs], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `pipeline_logs_${Date.now()}.txt`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (err: any) {
      setErrorMsg('Failed to export logs.')
    }
  }

  // Download json sync report
  const handleDownloadReport = async () => {
    try {
      const token = await getToken()
      const data = await fetchWithAuth('/pipeline/download-report', token)
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `ingestion_report_${Date.now()}.json`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (err: any) {
      setErrorMsg('Failed to download report.')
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

  const formatDuration = (durationMs?: number) => {
    if (!durationMs) return '—'
    return `${(durationMs / 1000).toFixed(1)}s`
  }

  const systemState = liveStatus?.status || 'idle'

  return (
    <div ref={containerRef} className="max-w-7xl mx-auto px-4 md:px-8 py-6 font-sans">
      
      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs text-[#5b73ff] font-mono uppercase tracking-[0.15em] mb-2 font-bold">
            Administrative panel
          </p>
          <h1 className="font-display text-4xl font-extrabold text-white tracking-tight">
            Ingestion & Platform Monitor
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={handleExportLogs}
            className="flex items-center gap-1.5 px-3 py-2 border border-white/[0.07] rounded-xl text-white/70 bg-white/[0.01] hover:bg-white/[0.05] hover:text-white transition-all text-xs font-semibold cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Export Logs
          </button>
          <button 
            onClick={handleDownloadReport}
            className="flex items-center gap-1.5 px-3 py-2 border border-white/[0.07] rounded-xl text-white/70 bg-white/[0.01] hover:bg-white/[0.05] hover:text-white transition-all text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Report
          </button>
        </div>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start mb-8">
        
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
              {systemState === 'stopped' && (
                <span className="flex items-center gap-1.5 text-xs text-[#ef4444] font-mono bg-[#ef4444]/10 px-2.5 py-1 rounded-full border border-[#ef4444]/20 font-bold">
                  <Square className="w-3.5 h-3.5" /> STOPPED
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

            {/* Ingestion progress */}
            {systemState === 'running' && liveStatus && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono text-white/40">
                  <span className="capitalize">Stage: {liveStatus.running_stage.replace('_', ' ')}</span>
                  <span>{liveStatus.progress_percent}%</span>
                </div>
                <div className="w-full bg-white/[0.05] h-1.5 rounded-full overflow-hidden border border-white/[0.03]">
                  <div 
                    className="bg-[#5b73ff] h-full transition-all duration-300"
                    style={{ width: `${liveStatus.progress_percent}%` }}
                  />
                </div>
                <div className="text-[10px] text-white/35 font-mono">
                  Source: {liveStatus.current_source}
                </div>
              </div>
            )}

            {/* Operational Controls Buttons Grid */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleControlAction('run_now')}
                disabled={controlling || systemState === 'running'}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#5b73ff] text-white rounded-xl text-xs font-semibold hover:opacity-90 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Run Now
              </button>
              
              {liveStatus?.paused ? (
                <button
                  onClick={() => handleControlAction('resume')}
                  disabled={controlling || systemState !== 'running'}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#00c781]/20 border border-[#00c781]/30 text-[#00c781] rounded-xl text-xs font-semibold hover:bg-[#00c781]/30 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Resume
                </button>
              ) : (
                <button
                  onClick={() => handleControlAction('pause')}
                  disabled={controlling || systemState !== 'running'}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-white/[0.04] border border-white/[0.08] text-white rounded-xl text-xs font-semibold hover:bg-white/[0.08] active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </button>
              )}

              <button
                onClick={() => handleControlAction('stop')}
                disabled={controlling || systemState !== 'running'}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs font-semibold hover:bg-red-500/20 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                Stop Run
              </button>

              <button
                onClick={() => handleControlAction('reset')}
                disabled={controlling}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-white/[0.02] border border-white/[0.06] text-white/50 rounded-xl text-xs font-semibold hover:bg-white/[0.05] active:scale-[0.97] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Board
              </button>
            </div>

            {/* Sync Flags Control */}
            {liveStatus && (
              <div className="pt-4 border-t border-white/[0.05] space-y-3">
                <div className="flex items-center justify-between text-xs text-white/55">
                  <span className="font-mono">Dry Run Mode:</span>
                  <button 
                    onClick={() => handleControlAction(liveStatus.dry_run ? 'dry_run_off' : 'dry_run_on')}
                    className="text-white/70 hover:text-white"
                  >
                    {liveStatus.dry_run ? <ToggleRight className="w-6 h-6 text-[#5b73ff]" /> : <ToggleLeft className="w-6 h-6" />}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs text-white/55">
                  <span className="font-mono">Link Verification Only:</span>
                  <button 
                    onClick={() => handleControlAction(liveStatus.validate_only ? 'validate_only_off' : 'validate_only_on')}
                    className="text-white/70 hover:text-white"
                  >
                    {liveStatus.validate_only ? <ToggleRight className="w-6 h-6 text-[#38bdf8]" /> : <ToggleLeft className="w-6 h-6" />}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs text-white/55">
                  <span className="font-mono">Incremental Sync:</span>
                  <button 
                    onClick={() => handleControlAction(liveStatus.incremental ? 'incremental_off' : 'incremental_on')}
                    className="text-white/70 hover:text-white"
                  >
                    {liveStatus.incremental ? <ToggleRight className="w-6 h-6 text-[#00c781]" /> : <ToggleLeft className="w-6 h-6" />}
                  </button>
                </div>
              </div>
            )}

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

          {/* Performance Dashboard */}
          {liveStatus && (
            <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-6 rounded-2xl backdrop-blur-xl grid grid-cols-2 gap-4">
              <h3 className="col-span-2 text-xs font-bold font-mono text-white/50 uppercase tracking-wider pb-2 border-b border-white/[0.05]">
                Resource Metrics
              </h3>
              <div className="bg-white/[0.02] border border-white/[0.04] p-3 rounded-xl flex items-center gap-3">
                <Cpu className="w-4 h-4 text-[#38bdf8]" />
                <div>
                  <div className="text-[10px] text-white/30 font-mono">CPU Usage</div>
                  <div className="text-sm font-bold font-mono text-white">{liveStatus.cpu_usage_estimate}%</div>
                </div>
              </div>
              <div className="bg-white/[0.02] border border-white/[0.04] p-3 rounded-xl flex items-center gap-3">
                <HardDrive className="w-4 h-4 text-[#00c781]" />
                <div>
                  <div className="text-[10px] text-white/30 font-mono">Memory RSS</div>
                  <div className="text-sm font-bold font-mono text-white">{liveStatus.memory_usage_estimate} MB</div>
                </div>
              </div>
              <div className="bg-white/[0.02] border border-white/[0.04] p-3 rounded-xl flex items-center gap-3">
                <Activity className="w-4 h-4 text-[#ff9500]" />
                <div>
                  <div className="text-[10px] text-white/30 font-mono">Jobs / Sec</div>
                  <div className="text-sm font-bold font-mono text-white">{liveStatus.jobs_per_second} j/s</div>
                </div>
              </div>
              <div className="bg-white/[0.02] border border-white/[0.04] p-3 rounded-xl flex items-center gap-3">
                <Radio className="w-4 h-4 text-[#5b73ff]" />
                <div>
                  <div className="text-[10px] text-white/30 font-mono">Sync Rate</div>
                  <div className="text-sm font-bold font-mono text-white">{liveStatus.elapsed_time}s elapsed</div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Right Col: Live Status Counters & Terminals */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Real-time Counters Grid */}
          {liveStatus && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-4 rounded-xl">
                <div className="text-[10px] font-mono text-white/30 uppercase">Fetched</div>
                <div className="text-xl font-bold font-mono text-white mt-1">{liveStatus.jobs_downloaded}</div>
              </div>
              <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-4 rounded-xl">
                <div className="text-[10px] font-mono text-white/30 uppercase">Updated</div>
                <div className="text-xl font-bold font-mono text-[#5b73ff] mt-1">{liveStatus.jobs_updated}</div>
              </div>
              <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-4 rounded-xl">
                <div className="text-[10px] font-mono text-white/30 uppercase">Inserted</div>
                <div className="text-xl font-bold font-mono text-[#00c781] mt-1">{liveStatus.jobs_inserted}</div>
              </div>
              <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-4 rounded-xl">
                <div className="text-[10px] font-mono text-white/30 uppercase">Archived (Dead)</div>
                <div className="text-xl font-bold font-mono text-red-400 mt-1">{liveStatus.jobs_archived}</div>
              </div>
            </div>
          )}

          {/* Sources Status Table */}
          <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-6 rounded-2xl backdrop-blur-xl">
            <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider pb-3 border-b border-white/[0.05] mb-4">
              Sync Provider Sources
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-white/[0.05] bg-white/[0.01] flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white">SimplifyJobs API</h4>
                  <p className="text-[10px] text-white/40 mt-1">Status: Active · Latency: 120ms</p>
                </div>
                <span className="text-[9px] font-mono text-[#00c781] bg-[#00c781]/15 px-2 py-0.5 rounded-full border border-[#00c781]/25">ONLINE</span>
              </div>
              <div className="p-4 rounded-xl border border-white/[0.05] bg-white/[0.01] flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white">JobSpy Crawlers</h4>
                  <p className="text-[10px] text-white/40 mt-1">Status: Supplemental · Latency: 480ms</p>
                </div>
                <span className="text-[9px] font-mono text-[#38bdf8] bg-[#38bdf8]/15 px-2 py-0.5 rounded-full border border-[#38bdf8]/25">READY</span>
              </div>
            </div>
          </div>

          {/* Live Logs Terminal console */}
          <div className="bg-[#0f0f0f]/60 border border-white/[0.05] p-6 rounded-2xl backdrop-blur-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.05]">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-white/30" />
                <h3 className="text-xs font-bold font-mono text-white/50 uppercase tracking-wider">
                  Live Log Output Console
                </h3>
              </div>
              {liveStatus?.next_run_time && (
                <span className="text-[10px] font-mono text-white/35">
                  Next scheduled sync: {formatTime(liveStatus.next_run_time * 1000)}
                </span>
              )}
            </div>

            {liveStatus && liveStatus.live_logs.length > 0 ? (
              <div className="bg-black/90 border border-white/[0.04] p-4 rounded-xl font-mono text-[10px] text-white/70 overflow-y-auto leading-relaxed max-h-60 h-48 space-y-1">
                {liveStatus.live_logs.map((log, index) => (
                  <p key={index} className={log.includes("failed") ? "text-red-400" : log.includes("finished") ? "text-[#00c781]" : ""}>
                    {log}
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-xs text-white/25 italic py-10 text-center font-mono">
                No active execution logs. Run ingestion to view logs.
              </p>
            )}
          </div>

        </div>
      </div>

      {/* Historical Syncs Executions table */}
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
                  <th className="py-3 font-semibold text-center">Added</th>
                  <th className="py-3 font-semibold text-center">Updated</th>
                  <th className="py-3 font-semibold text-center">Archived</th>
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
                    </td>
                    <td className="py-3.5 text-center font-mono font-semibold">{run.jobsFetched}</td>
                    <td className="py-3.5 text-center font-mono font-semibold text-[#00c781]">{run.jobsAdded ?? run.jobsUpserted}</td>
                    <td className="py-3.5 text-center font-mono font-semibold text-[#5b73ff]">{run.jobsUpdated ?? 0}</td>
                    <td className="py-3.5 text-center font-mono font-semibold text-red-400">{run.jobsArchived ?? 0}</td>
                    <td className="py-3.5 text-center font-mono">{formatDuration(run.duration)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  )
}
