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
    <div className="bg-[#f8fafc] text-slate-800 -mx-6 -my-10 px-8 py-10 min-h-screen flex flex-col justify-between">
      
      {/* Title Header */}
      <div className="text-center max-w-2xl mx-auto mb-6">
        <button className="bg-[#1e293b] text-white px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase mb-3 hover:bg-slate-700 transition-colors shadow-sm">
          Start Free Trial
        </button>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-1">
          Resume Builder
        </h1>
        <p className="text-slate-500 text-sm">
          Chat, talk, or upload — build a professional ATS-optimized resume in minutes
        </p>
      </div>

      {/* Browser Mockup */}
      <div className="flex-1 max-w-4xl w-full mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col min-h-[500px]">
        {/* Browser Top Bar */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center gap-3 shrink-0">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          </div>
          <div className="flex-1 max-w-md mx-auto bg-slate-200/50 rounded-lg py-1 px-4 text-center text-[10px] font-mono text-slate-400 font-semibold tracking-wide">
            🌍 interndock.com/resume-builder
          </div>
        </div>

        {/* Tab Actions Header */}
        <div className="flex justify-center gap-3 py-4 border-b border-slate-100 bg-white shrink-0">
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-[#0f172a] text-white border-transparent shadow-sm'
                : 'border-slate-200 text-slate-500 hover:bg-slate-50'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Chat
          </button>

          <button
            onClick={() => setActiveTab('talk')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              activeTab === 'talk'
                ? 'bg-[#0f172a] text-white border-transparent shadow-sm'
                : 'border-slate-200 text-slate-500 hover:bg-slate-50'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            Talk
          </button>

          <button
            onClick={() => setActiveTab('upload')}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              activeTab === 'upload'
                ? 'bg-[#0f172a] text-white border-transparent shadow-sm'
                : 'border-slate-200 text-slate-500 hover:bg-slate-50'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload
          </button>
        </div>

        {/* Tab View Body Panels */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col justify-between min-h-0 bg-white">
            {/* Conversation Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.map(m => (
                <div key={m.id} className={`flex items-start gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[75%] rounded-2xl px-5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#1e3a8a] text-white rounded-tr-none font-semibold shadow-sm'
                      : 'bg-slate-100 text-slate-700 rounded-tl-none font-medium'
                  }`}>
                    {m.content}
                  </div>
                </div>
              ))}
            </div>

            {/* Input Message bar */}
            <form onSubmit={handleSend} className="border-t border-slate-100 p-4 bg-slate-50 shrink-0">
              <div className="relative flex items-center">
                <input
                  type="text"
                  placeholder="Type a message..."
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl pl-4 pr-12 py-3 text-xs text-slate-700 placeholder-slate-400 focus:border-[#5b73ff]/50 focus:outline-none transition-all shadow-sm"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="absolute right-2 p-2 bg-[#0f172a] hover:bg-[#1e293b] text-white rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'talk' && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 bg-white min-h-[300px]">
            <button className="w-20 h-20 bg-slate-50 border border-slate-200 rounded-full flex items-center justify-center shadow-sm hover:scale-105 hover:bg-slate-100 transition-transform active:scale-95 duration-200 cursor-pointer">
              <Mic className="w-8 h-8 text-slate-600 animate-pulse" />
            </button>
            <span className="text-slate-800 font-bold text-sm mt-6">Click to Talk</span>
            <span className="text-slate-400 text-xs mt-1">Dictate your resume achievements vocally</span>
          </div>
        )}

        {activeTab === 'upload' && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 bg-white min-h-[300px]">
            <div className="border-2 border-dashed border-slate-200 rounded-2xl p-10 max-w-md w-full text-center flex flex-col items-center justify-center hover:border-slate-300 transition-colors">
              <Upload className="w-10 h-10 text-slate-400 mb-4" />
              <span className="text-slate-800 font-bold text-sm">Drag and drop file here</span>
              <span className="text-slate-400 text-xs mt-1 mb-4">Supports PDF, DOCX up to 10MB</span>
              <button className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700 bg-white hover:bg-slate-50 transition-colors font-semibold text-xs shadow-sm cursor-pointer">
                Select File
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
