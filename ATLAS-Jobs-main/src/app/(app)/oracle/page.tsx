'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useAuth } from "@/components/auth/custom-auth"
import { fetchWithAuth } from '@/lib/api/client'
import { Sparkles, Send, Loader2, ArrowRight } from 'lucide-react'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

export default function OraclePage() {
  const { getToken } = useAuth()
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hi! I am the Internship Oracle. Ask me any questions about internships, interview prep, resumes, or landing target roles!'
    },
    {
      role: 'user',
      content: 'What are the best practices for internship interviews?'
    },
    {
      role: 'assistant',
      content: `Great question — interviews can make or break your internship search. Here's what top candidates do differently:

1. **Research beyond the basics**
   Don't just skim the company's homepage. Read their recent blog posts, press releases, and LinkedIn activity.

2. **Master the STAR method**
   Structure answers as **Situation** → **Task** → **Action** → **Result**. Keep each answer under 90 seconds.

3. **Prepare thoughtful questions**
   Ask about team culture, mentorship, or what a successful intern looks like.

4. **Follow up with purpose**
   Send a thank-you email within 24 hours referencing something specific from your conversation.`
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  // Auto-scroll chat to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    const userText = input.trim()
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: userText }])
    setLoading(true)

    try {
      const token = await getToken()
      
      // Map message history context for API call
      const history = messages.map(m => ({
        role: m.role,
        content: m.content
      }))

      const response = await fetchWithAuth('/career/oracle/ask', token, {
        method: 'POST',
        body: JSON.stringify({
          question: userText,
          history
        })
      })

      if (response && response.answer) {
        setMessages(prev => [...prev, { role: 'assistant', content: response.answer }])
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I couldn\'t fetch a response. Please try again.' }])
      }
    } catch (err: any) {
      console.error('Oracle Chat error:', err)
      setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${err.message || 'Could not reach AI advisor.'}` }])
    } finally {
      setLoading(false)
    }
  }

  // Helper to format assistant messages with bold text and linebreaks
  const renderMessageContent = (text: string) => {
    return text.split('\n').map((line, idx) => {
      // Very basic markdown bold renderer: replace **text** with <strong>text</strong>
      const parts = line.split('**')
      if (parts.length > 1) {
        return (
          <p key={idx} className="mb-2 leading-relaxed">
            {parts.map((part, pIdx) => pIdx % 2 === 1 ? <strong key={pIdx} className="text-slate-900 dark:text-white font-bold">{part}</strong> : part)}
          </p>
        )
      }
      return <p key={idx} className={`${line.trim() === '' ? 'h-3' : 'mb-2 leading-relaxed'}`}>{line}</p>
    })
  }

  return (
    <div className="bg-slate-50 dark:bg-[#0a0a0a] text-slate-900 dark:text-white -mx-6 -my-10 px-8 py-10 min-h-screen flex flex-col justify-between transition-colors duration-300">
      
      {/* Tabs Navigation */}
      <div className="flex items-center gap-6 border-b border-slate-200 dark:border-white/[0.06] mb-6 shrink-0 max-w-4xl w-full mx-auto">
        <Link 
          href="/results" 
          className="text-sm font-semibold text-slate-400 dark:text-white/45 hover:text-slate-700 dark:hover:text-white/70 transition-colors pb-3 -mb-[2px]"
        >
          Matches
        </Link>
        <Link 
          href="/oracle" 
          className="text-sm font-bold text-slate-900 dark:text-white border-b-2 border-[#5b73ff] pb-3 -mb-[2px]"
        >
          Internship Oracle
        </Link>
      </div>

      {/* Title Header */}
      <div className="text-center max-w-2xl mx-auto mb-6">
        <button className="bg-[#5b73ff]/10 hover:bg-[#5b73ff]/20 text-[#5b73ff] border border-[#5b73ff]/25 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase mb-3 transition-colors shadow-sm">
          Start Free Trial
        </button>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-1">
          Internship Oracle
        </h1>
        <p className="text-slate-500 dark:text-white/45 text-sm">
          Your AI career advisor — get expert answers to all your internship questions, instantly
        </p>
      </div>

      {/* Browser Mockup Container */}
      <div className="flex-1 max-w-4xl w-full mx-auto bg-white/80 dark:bg-[#0f0f0f]/60 border border-slate-200 dark:border-white/[0.06] backdrop-blur-xl rounded-2xl shadow-lg dark:shadow-2xl overflow-hidden flex flex-col min-h-[500px]">
        {/* Browser Top Bar */}
        <div className="bg-slate-50 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/[0.06] px-4 py-3 flex items-center gap-3 shrink-0">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
          </div>
          <div className="flex-1 max-w-md mx-auto bg-slate-100 dark:bg-white/[0.03] rounded-lg py-1 px-4 text-center text-[10px] font-mono text-slate-400 dark:text-white/35 font-semibold tracking-wide">
            🌍 interndock.com/oracle
          </div>
        </div>

        {/* Conversation Chat Board */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 min-h-0 bg-transparent">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex items-start gap-3.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              
              {m.role === 'assistant' && (
                <div className="w-7 h-7 bg-[#5b73ff]/10 rounded-lg flex items-center justify-center shrink-0 border border-[#5b73ff]/15">
                  <Sparkles className="w-3.5 h-3.5 text-[#5b73ff]" />
                </div>
              )}

              <div className={`max-w-[85%] rounded-2xl px-5 py-3 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[#5b73ff] text-white rounded-tr-none font-semibold shadow-md'
                  : 'bg-slate-100 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.05] text-slate-700 dark:text-white/80 rounded-tl-none font-medium whitespace-pre-line'
              }`}>
                {m.role === 'user' ? m.content : renderMessageContent(m.content)}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-start gap-3.5 justify-start">
              <div className="w-7 h-7 bg-[#5b73ff]/10 rounded-lg flex items-center justify-center shrink-0 border border-[#5b73ff]/15 animate-pulse">
                <Sparkles className="w-3.5 h-3.5 text-[#5b73ff]" />
              </div>
              <div className="bg-slate-100 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.05] rounded-2xl px-5 py-3 text-xs text-slate-500 dark:text-white/40 font-semibold flex items-center gap-2">
                <Loader2 className="w-3 h-3 animate-spin text-slate-400 dark:text-white/40" />
                Consulting the Oracle...
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Message Form Footer */}
        <form onSubmit={handleSend} className="border-t border-slate-200 dark:border-white/[0.05] p-4 bg-slate-50 dark:bg-white/[0.01] shrink-0">
          <div className="relative flex items-center">
            <input
              type="text"
              placeholder="Ask a question..."
              value={input}
              onChange={e => setInput(e.target.value)}
              disabled={loading}
              className="w-full bg-white dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/20 rounded-xl pl-4 pr-12 py-3 text-xs focus:border-[#5b73ff]/40 focus:bg-white dark:focus:bg-white/[0.04] focus:outline-none transition-all shadow-sm disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="absolute right-2 p-2 bg-[#5b73ff] hover:bg-[#4a62ee] text-white rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
