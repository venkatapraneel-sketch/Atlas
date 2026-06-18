'use client'

import { useState } from 'react'
import { MessageSquare, Mic, Upload, Sparkles, Send } from 'lucide-react'

interface ChatMessage {
  id: string
  role: 'assistant' | 'user'
  content: string
}

export default function ResumeBuilderPage() {
  const [activeTab, setActiveTab] = useState<'chat' | 'talk' | 'upload'>('chat')
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      role: 'assistant',
      content: 'Hi! 👋 What\'s your name and target role?'
    },
    {
      id: 'm2',
      role: 'user',
      content: 'Alex Chen — Software Engineering Intern'
    },
    {
      id: 'm3',
      role: 'assistant',
      content: 'Great! Tell me about your most recent experience.'
    },
    {
      id: 'm4',
      role: 'user',
      content: 'I interned at Stripe building React dashboards, reduced load times by 40%.'
    },
    {
      id: 'm5',
      role: 'assistant',
      content: 'Impressive! I have everything I need — building your resume now ✨'
    }
  ])
  const [inputText, setInputText] = useState('')

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim()) return
    
    // Simulate user message insertion and auto-assistant response
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputText
    }
    
    setMessages(prev => [...prev, userMsg])
    setInputText('')
    
    setTimeout(() => {
      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'I have logged your input! Resume build engine will generate an ATS-optimized draft using this context.'
      }
      setMessages(prev => [...prev, assistantMsg])
    }, 1000)
  }

  return (
    <div className="bg-[#0a0a0a] text-white -mx-6 -my-10 px-8 py-10 min-h-screen flex flex-col justify-between">
      
      {/* Title Header */}
      <div className="text-center max-w-2xl mx-auto mb-6">
        <button className="bg-[#5b73ff]/10 hover:bg-[#5b73ff]/20 text-[#5b73ff] border border-[#5b73ff]/25 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase mb-3 transition-colors shadow-sm">
          Start Free Trial
        </button>
        <h1 className="text-3xl font-extrabold text-white tracking-tight mb-1">
          Resume Builder
        </h1>
        <p className="text-white/45 text-sm">
          Chat, talk, or upload — build a professional ATS-optimized resume in minutes
        </p>
      </div>

      {/* Browser Mockup */}
      <div className="flex-1 max-w-4xl w-full mx-auto bg-[#0f0f0f]/60 border border-white/[0.06] backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden flex flex-col min-h-[500px]">
        {/* Browser Top Bar */}
        <div className="bg-white/[0.02] border-b border-white/[0.06] px-4 py-3 flex items-center gap-3 shrink-0">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
          </div>
          <div className="flex-1 max-w-md mx-auto bg-white/[0.03] rounded-lg py-1 px-4 text-center text-[10px] font-mono text-white/35 font-semibold tracking-wide">
            🌍 interndock.com/resume-builder
          </div>
        </div>

        {/* Tab Actions Header */}
        <div className="flex justify-center gap-3 py-4 border-b border-white/[0.05] bg-transparent shrink-0">
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-[#5b73ff] text-white border-transparent shadow-md'
                : 'border-white/[0.08] text-white/50 hover:bg-white/[0.04]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Chat
          </button>

          <button
            onClick={() => setActiveTab('talk')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              activeTab === 'talk'
                ? 'bg-[#5b73ff] text-white border-transparent shadow-md'
                : 'border-white/[0.08] text-white/50 hover:bg-white/[0.04]'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            Talk
          </button>

          <button
            onClick={() => setActiveTab('upload')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              activeTab === 'upload'
                ? 'bg-[#5b73ff] text-white border-transparent shadow-md'
                : 'border-white/[0.08] text-white/50 hover:bg-white/[0.04]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload
          </button>
        </div>

        {/* Tab View Body Panels */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col justify-between min-h-0 bg-transparent">
            {/* Conversation Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.map(m => (
                <div key={m.id} className={`flex items-start gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[75%] rounded-2xl px-5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#5b73ff] text-white rounded-tr-none font-semibold shadow-md'
                      : 'bg-white/[0.03] border border-white/[0.05] text-white/80 rounded-tl-none font-medium'
                  }`}>
                    {m.content}
                  </div>
                </div>
              ))}
            </div>

            {/* Input Message bar */}
            <form onSubmit={handleSend} className="border-t border-white/[0.05] p-4 bg-white/[0.01] shrink-0">
              <div className="relative flex items-center">
                <input
                  type="text"
                  placeholder="Type a message..."
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  className="w-full bg-white/[0.02] border border-white/[0.08] text-white placeholder-white/20 rounded-xl pl-4 pr-12 py-3 text-xs focus:border-[#5b73ff]/40 focus:bg-white/[0.04] focus:outline-none transition-all shadow-sm"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="absolute right-2 p-2 bg-[#5b73ff] hover:bg-[#4a62ee] text-white rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'talk' && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 bg-transparent min-h-[300px]">
            <button className="w-20 h-20 bg-white/[0.02] border border-white/[0.06] hover:bg-white/[0.05] rounded-full flex items-center justify-center shadow-lg hover:scale-105 transition-transform active:scale-95 duration-200 cursor-pointer text-white/80">
              <Mic className="w-8 h-8 text-[#5b73ff] animate-pulse" />
            </button>
            <span className="text-white font-bold text-sm mt-6">Click to Talk</span>
            <span className="text-white/40 text-xs mt-1">Dictate your resume achievements vocally</span>
          </div>
        )}

        {activeTab === 'upload' && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 bg-transparent min-h-[300px]">
            <div className="border-2 border-dashed border-white/[0.06] rounded-2xl p-10 max-w-md w-full text-center flex flex-col items-center justify-center hover:border-white/10 transition-colors">
              <Upload className="w-10 h-10 text-white/30 mb-4" />
              <span className="text-white font-bold text-sm">Drag and drop file here</span>
              <span className="text-white/40 text-xs mt-1 mb-4">Supports PDF, DOCX up to 10MB</span>
              <button className="px-4 py-2 border border-white/[0.07] rounded-lg text-white/80 bg-white/[0.02] hover:bg-white/[0.06] transition-colors font-semibold text-xs shadow-sm cursor-pointer">
                Select File
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
