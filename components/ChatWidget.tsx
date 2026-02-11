
import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, X, Send, Sparkles, Bot, User, 
  Loader2, Trash2, Maximize2, Minimize2, ChevronDown,
  TrendingUp, BarChart, ShieldCheck, Activity
} from 'lucide-react';
import { OracleChat } from '../lib/chatService';

interface Message {
  role: 'user' | 'oracle';
  text: string;
  timestamp: Date;
}

const ChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { role: 'oracle', text: "Systems online. I'm Leo, your B-Arm intelligence node. How can I assist your operations today?", timestamp: new Date() }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  
  const oracleRef = useRef<OracleChat | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!oracleRef.current) {
      oracleRef.current = new OracleChat();
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = async (textOverride?: string) => {
    const text = textOverride || input;
    if (!text.trim() || isTyping) return;

    const userMsg: Message = { role: 'user', text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const response = await oracleRef.current?.sendMessage(text);
      const botMsg: Message = { 
        role: 'oracle', 
        text: response || "Node timeout. Please re-issue the query.", 
        timestamp: new Date() 
      };
      setMessages(prev => [...prev, botMsg]);
    } catch (err) {
      setMessages(prev => [...prev, { 
        role: 'oracle', 
        text: "Gateway error. Connectivity to Supabase nodes disrupted.", 
        timestamp: new Date() 
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const suggestions = [
    "Yesterday's sales summary",
    "Inventory risk report",
    "Top losing ad campaigns",
    "Price rule violations"
  ];

  return (
    <>
      {/* Floating Trigger Button */}
      <button 
        onClick={() => {setIsOpen(true); setIsMinimized(false);}}
        className={`fixed bottom-6 right-6 z-[100] w-14 h-14 rounded-full brand-gradient text-white shadow-2xl flex items-center justify-center transition-all duration-500 hover:scale-110 active:scale-95 group ${isOpen ? 'opacity-0 scale-0 pointer-events-none' : 'opacity-100 scale-100'}`}
      >
        <div className="absolute inset-0 bg-white/20 rounded-full animate-ping opacity-20" />
        <MessageSquare className="w-6 h-6" />
        <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-white rounded-full" />
      </button>

      {/* Chat Window */}
      <div className={`fixed bottom-6 right-6 z-[110] w-[90vw] sm:w-[420px] transition-all duration-500 ease-out origin-bottom-right ${isOpen ? 'scale-100 opacity-100' : 'scale-0 opacity-0 pointer-events-none'}`}>
        <div className={`glass-panel rounded-[2.5rem] shadow-2xl overflow-hidden border border-white/40 flex flex-col ${isMinimized ? 'h-20' : 'h-[600px]'}`}>
          
          {/* Header */}
          <div className="brand-gradient p-5 flex items-center justify-between shrink-0">
             <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center shadow-glass relative">
                   <Bot className="text-white w-6 h-6" />
                   <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-emerald-400 border-2 border-fuchsia-600 rounded-full" />
                </div>
                <div>
                   <h3 className="text-white font-display font-black text-sm uppercase tracking-wider">Leo</h3>
                   <div className="flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-[9px] font-black text-white/70 uppercase tracking-widest">Protocol Active</span>
                   </div>
                </div>
             </div>
             <div className="flex items-center gap-2">
                <button onClick={() => setIsMinimized(!isMinimized)} className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white/80">
                   {isMinimized ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
                </button>
                <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-white/10 rounded-xl transition-colors text-white/80">
                   <X size={18} />
                </button>
             </div>
          </div>

          {!isMinimized && (
            <>
              {/* Messages Area */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-slate-50/30">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${msg.role === 'oracle' ? 'bg-white border border-slate-100 text-brand-primary' : 'brand-gradient text-white'}`}>
                      {msg.role === 'oracle' ? <Bot size={16} /> : <User size={16} />}
                    </div>
                    <div className={`max-w-[80%] p-4 rounded-2xl text-xs font-semibold leading-relaxed shadow-sm ${
                      msg.role === 'oracle' 
                        ? 'bg-white text-slate-700 rounded-tl-none border border-slate-100' 
                        : 'brand-gradient text-white rounded-tr-none'
                    }`}>
                      {msg.text}
                      <div className={`text-[8px] mt-2 font-black uppercase opacity-40 ${msg.role === 'user' ? 'text-right' : ''}`}>
                         {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                ))}
                {isTyping && (
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-white border border-slate-100 text-brand-primary flex items-center justify-center shrink-0 shadow-sm">
                      <Bot size={16} />
                    </div>
                    <div className="bg-white p-4 rounded-2xl rounded-tl-none border border-slate-100 shadow-sm">
                       <div className="flex gap-1">
                          <div className="w-1.5 h-1.5 bg-slate-200 rounded-full animate-bounce" />
                          <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:0.2s]" />
                          <div className="w-1.5 h-1.5 bg-slate-200 rounded-full animate-bounce [animation-delay:0.4s]" />
                       </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Suggestions */}
              {messages.length < 3 && !isTyping && (
                <div className="px-6 py-2 flex flex-wrap gap-2 shrink-0">
                   {suggestions.map(s => (
                     <button 
                       key={s} 
                       onClick={() => handleSend(s)}
                       className="px-3 py-1.5 bg-white border border-slate-100 rounded-full text-[9px] font-black text-slate-500 uppercase tracking-widest hover:border-brand-primary hover:text-brand-primary transition-all shadow-sm"
                     >
                       {s}
                     </button>
                   ))}
                </div>
              )}

              {/* Input Area */}
              <div className="p-6 bg-white border-t border-slate-100 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="relative flex-1">
                    <input 
                      type="text" 
                      placeholder="Ask Leo..."
                      className="w-full pl-5 pr-12 py-4 bg-slate-50 border-none rounded-2xl text-xs font-bold text-slate-700 focus:ring-2 focus:ring-fuchsia-100 outline-none transition-all shadow-inner"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    />
                    <button 
                      onClick={() => handleSend()}
                      disabled={isTyping}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-slate-900 text-white rounded-xl shadow-lg hover:bg-fuchsia-600 active:scale-90 transition-all disabled:opacity-30"
                    >
                      <Send size={14} />
                    </button>
                  </div>
                  <button 
                    onClick={() => setMessages([{ role: 'oracle', text: "Node cleared. Ready for fresh query.", timestamp: new Date() }])}
                    className="p-4 bg-slate-50 text-slate-300 hover:text-rose-500 rounded-2xl transition-colors"
                    title="Clear history"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="mt-4 flex items-center justify-center gap-6 text-[8px] font-black text-slate-300 uppercase tracking-[0.2em]">
                   <span className="flex items-center gap-1.5"><ShieldCheck size={10} className="text-emerald-500" /> Secure Cloud Query</span>
                   <span className="flex items-center gap-1.5"><Activity size={10} className="text-brand-primary" /> Supabase Realtime</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default ChatWidget;
