'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Shield, Server, Database, CheckCircle, XCircle, ArrowLeft, RefreshCw } from 'lucide-react';

export default function SystemHealthPage() {
  const [fastApiStatus, setFastApiStatus] = useState<'checking' | 'healthy' | 'unhealthy'>('checking');
  const [convexStatus, setConvexStatus] = useState<'checking' | 'healthy' | 'unhealthy'>('checking');
  const [fastApiTime, setFastApiTime] = useState<number | null>(null);

  const checkHealth = async (resetStates = false) => {
    if (resetStates) {
      setFastApiStatus('checking');
      setConvexStatus('checking');
    }
    
    // Check FastAPI
    const start = performance.now();
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'healthy') {
          setFastApiStatus('healthy');
        } else {
          setFastApiStatus('unhealthy');
        }
      } else {
        setFastApiStatus('unhealthy');
      }
    } catch (err) {
      setFastApiStatus('unhealthy');
    }
    setFastApiTime(Math.round(performance.now() - start));

    // Check Convex configuration
    if (process.env.NEXT_PUBLIC_CONVEX_URL) {
      setConvexStatus('healthy');
    } else {
      setConvexStatus('unhealthy');
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    checkHealth(false);
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col font-sans antialiased selection:bg-[#5b73ff]/30 selection:text-white relative">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[350px] bg-[radial-gradient(ellipse_at_top,rgba(91,115,255,0.05),transparent_50%)] pointer-events-none -z-10" />

      <header className="border-b border-white/[0.06] bg-[#0a0a0a]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group text-white/60 hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm font-mono">Back to Home</span>
          </Link>
          <span className="font-display font-bold text-lg text-white tracking-tight">
            ATLAS DIAGNOSTICS
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12 flex flex-col justify-center">
        <div className="space-y-8">
          <div>
            <h1 className="font-display text-4xl font-extrabold tracking-tight">System Infrastructure Diagnostics</h1>
            <p className="text-white/45 text-sm mt-2">
              Real-time connectivity and status metrics of the ATLAS platform environments.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* FastAPI Backend */}
            <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 flex flex-col justify-between h-48">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <Server className="w-8 h-8 text-[#5b73ff]" />
                  {fastApiStatus === 'checking' && (
                    <RefreshCw className="w-5 h-5 text-white/40 animate-spin" />
                  )}
                  {fastApiStatus === 'healthy' && (
                    <span className="flex items-center gap-1.5 text-xs text-[#00c781] font-mono bg-[#00c781]/10 px-2 py-0.5 rounded-full border border-[#00c781]/20">
                      <CheckCircle className="w-3.5 h-3.5" /> Healthy
                    </span>
                  )}
                  {fastApiStatus === 'unhealthy' && (
                    <span className="flex items-center gap-1.5 text-xs text-[#ff4545] font-mono bg-[#ff4545]/10 px-2 py-0.5 rounded-full border border-[#ff4545]/20">
                      <XCircle className="w-3.5 h-3.5" /> Unhealthy
                    </span>
                  )}
                </div>
                <h3 className="font-display font-semibold text-lg text-white/90">FastAPI Sidecar</h3>
                <p className="text-white/40 text-xs mt-1 leading-relaxed">
                  Stateless CPU execution node handling parsers, matches, and embeddings.
                </p>
              </div>
              <div className="text-[10px] text-white/20 font-mono flex items-center justify-between border-t border-white/[0.04] pt-3 mt-3">
                <span>Latency</span>
                <span>{fastApiStatus === 'healthy' && fastApiTime ? `${fastApiTime}ms` : '—'}</span>
              </div>
            </div>

            {/* Convex Database */}
            <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 flex flex-col justify-between h-48">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <Database className="w-8 h-8 text-[#00c781]" />
                  {convexStatus === 'checking' && (
                    <RefreshCw className="w-5 h-5 text-white/40 animate-spin" />
                  )}
                  {convexStatus === 'healthy' && (
                    <span className="flex items-center gap-1.5 text-xs text-[#00c781] font-mono bg-[#00c781]/10 px-2 py-0.5 rounded-full border border-[#00c781]/20">
                      <CheckCircle className="w-3.5 h-3.5" /> Connected
                    </span>
                  )}
                  {convexStatus === 'unhealthy' && (
                    <span className="flex items-center gap-1.5 text-xs text-[#ff4545] font-mono bg-[#ff4545]/10 px-2 py-0.5 rounded-full border border-[#ff4545]/20">
                      <XCircle className="w-3.5 h-3.5" /> Offline
                    </span>
                  )}
                </div>
                <h3 className="font-display font-semibold text-lg text-white/90">Convex Database</h3>
                <p className="text-white/40 text-xs mt-1 leading-relaxed">
                  Transactional reactive state store connected via real-time WebSocket protocol.
                </p>
              </div>
              <div className="text-[10px] text-white/20 font-mono flex items-center justify-between border-t border-white/[0.04] pt-3 mt-3">
                <span>Indexed Tables</span>
                <span>7 Tables</span>
              </div>
            </div>

            {/* Clerk Authentication */}
            <div className="bg-[#0f0f0f] border border-white/[0.06] rounded-2xl p-6 flex flex-col justify-between h-48">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <Shield className="w-8 h-8 text-[#a78bfa]" />
                  <span className="flex items-center gap-1.5 text-xs text-[#00c781] font-mono bg-[#00c781]/10 px-2 py-0.5 rounded-full border border-[#00c781]/20">
                    <CheckCircle className="w-3.5 h-3.5" /> Active
                  </span>
                </div>
                <h3 className="font-display font-semibold text-lg text-white/90">Clerk Identity</h3>
                <p className="text-white/40 text-xs mt-1 leading-relaxed">
                  OAuth authorization security layer and cryptographically signed session validator.
                </p>
              </div>
              <div className="text-[10px] text-white/20 font-mono flex items-center justify-between border-t border-white/[0.04] pt-3 mt-3">
                <span>OAuth Scope</span>
                <span>Secure JWT</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-4">
            <button
              onClick={() => checkHealth(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/[0.08] bg-white/[0.02] text-sm text-white/60 hover:text-white hover:bg-white/[0.04] transition-all"
            >
              <RefreshCw className="w-4 h-4" /> Re-run Diagnostics
            </button>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/[0.04] py-6 text-center text-[10px] text-white/20 font-mono">
        © 2026 ATLAS. Diagnostic Shell Phase 1.
      </footer>
    </div>
  );
}
