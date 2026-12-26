import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { sessionsApi, agentApi } from '../services/api';
import AgentMessage from '../components/AgentMessage';
import type { AgentStep, AnalysisSession, ConversationMessage } from '../types';
import { 
  Upload, Navigation, FileText, Menu, Square,
  Send, Plus, AlertTriangle, Terminal, BarChart2, Download, LogOut, MessageSquare, Settings
} from 'lucide-react';
import { useReactToPrint } from 'react-to-print';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  
  const [sessions, setSessions] = useState<AnalysisSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  
  const [input, setInput] = useState('');
  const [runningSessionId, setRunningSessionId] = useState<string | null>(null);
  const [isStopping, setIsStopping] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); // mobile only
  const [isUploading, setIsUploading] = useState(false);
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const isProcessing = runningSessionId !== null;
  const activeSession = sessions.find(s => s.id === currentSessionId);

  useEffect(() => {
    sessionsApi.list()
      .then((data) => {
        setSessions(data);
        setCurrentSessionId(data[0]?.id ?? null);
      })
      .catch((error) => console.error('Failed to load sessions', error));
  }, []);

  useEffect(() => { 
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); 
  }, [activeSession?.messages]);

  const createNewChat = async () => {
    try {
      const newSession = await sessionsApi.create('New Analysis');
      setSessions(prev => [newSession, ...prev]);
      setCurrentSessionId(newSession.id);
    } catch (error) {
      console.error('Failed to create session', error);
    }
  };

  const addLocalMessage = (sessionId: string, message: ConversationMessage) => {
    setSessions(prev => prev.map(s => s.id === sessionId ? { ...s, messages: [...s.messages, message] } : s));
  };

  const updateLocalMessage = (sessionId: string, messageId: string, updates: Partial<ConversationMessage>) => {
    setSessions(prev => prev.map(s => s.id === sessionId ? {
      ...s,
      messages: s.messages.map(m => m.id === messageId ? { ...m, ...updates } : m)
    } : s));
  };

  // --- NEW MARKDOWN EXPORT FUNCTION ---
  const exportToMarkdown = () => {
    if (!activeSession || activeSession.messages.length === 0) return;

    let markdownContent = `# DataPilot Analysis Report\n`;
    markdownContent += `**Dataset:** ${activeSession.title}\n`;
    markdownContent += `**Generated on:** ${new Date().toLocaleString()}\n\n---\n\n`;

    activeSession.messages.forEach(msg => {
      if (msg.role === 'user') {
        markdownContent += `### 👤 You asked:\n${msg.content}\n\n`;
      } else if (msg.role === 'ai' && msg.content) {
        markdownContent += `### 🤖 AI Analysis:\n${msg.content}\n\n`;
        if (msg.generated_code) {
          markdownContent += `**Generated Python Code:**\n\`\`\`python\n${msg.generated_code}\n\`\`\`\n\n`;
        }
      } else if (msg.role === 'error') {
        markdownContent += `### ⚠️ Error:\n${msg.content}\n\n`;
      }
    });

    const blob = new Blob([markdownContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(activeSession.title || 'report').replace(/\s+/g, '_')}_Report.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportPDF = useReactToPrint({
    contentRef: reportRef,
    documentTitle: 'DataPilot_Analysis_Report',
    onAfterPrint: () => alert('PDF export completed!'),
  });

  // Shows the agent's real steps while it works, then the saved answer
  const askAgent = async (sessionId: string, prompt: string, file?: File) => {
    const createdAt = new Date().toISOString();
    const localId = `local-${Date.now()}`;
    const steps: AgentStep[] = [];
    const emptyRun = { attempts: [], output: '', input_tokens: 0, output_tokens: 0, seconds: 0 };

    addLocalMessage(sessionId, { id: `${localId}-user`, role: 'user', content: prompt, created_at: createdAt });
    addLocalMessage(sessionId, { id: localId, role: 'ai', content: '', execution_status: 'running', created_at: createdAt });
    setRunningSessionId(sessionId);

    try {
      const answer = await agentApi.analyze(prompt, sessionId, (step) => {
        steps[step.id - 1] = step; // a step arrives twice: when it starts and when it ends
        updateLocalMessage(sessionId, localId, { run: { ...emptyRun, steps: [...steps] } });
      }, file);
      updateLocalMessage(sessionId, localId, answer);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong.';
      updateLocalMessage(sessionId, localId, { role: 'error', content: message, execution_status: 'error' });
    } finally {
      setRunningSessionId(null);
      setIsStopping(false);
    }
  };

  const handleStop = async () => {
    if (!runningSessionId) return;
    setIsStopping(true);
    try {
      await agentApi.stop(runningSessionId);
    } catch (error) {
      console.error('Failed to stop the agent', error);
      setIsStopping(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    e.target.value = ''; // allows choosing the same file again
    if (!uploadedFile) return;

    setIsUploading(true);
    try {
      let sessionId = currentSessionId;
      if (!sessionId || !activeSession || activeSession.messages.length > 0) {
        const newSession = await sessionsApi.create(uploadedFile.name.replace(/\.(csv|xlsx)$/i, ''));
        setSessions(prev => [newSession, ...prev]);
        setCurrentSessionId(newSession.id);
        sessionId = newSession.id;
      }
      await askAgent(
        sessionId,
        `Give me an overview of ${uploadedFile.name}: its size, missing data, the key findings, and a relevant chart.`,
        uploadedFile,
      );
    } catch (error) {
      console.error('Failed to create session', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !currentSessionId || isProcessing) return;
    askAgent(currentSessionId, input.trim());
    setInput('');
  };

  const getInitials = (name?: string) => {
    if (!name) return 'DP';
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <div className="flex h-dvh bg-[#0B1120] text-slate-200 font-sans selection:bg-cyan-500/30 selection:text-cyan-50">
      
      {/* CHATGPT-STYLE SIDEBAR (Added .no-print) */}
      {isSidebarOpen && (
        <div className="no-print fixed inset-0 bg-black/60 z-30 md:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}
      <div className={`no-print fixed inset-y-0 left-0 md:static md:visible md:translate-x-0 w-64 shrink-0 bg-[#080C17] border-r border-slate-800/80 flex flex-col z-40 md:z-20 shadow-xl transition-all ${isSidebarOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}>
        <div className="p-5 flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
          <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Navigation className="w-4 h-4 text-white" strokeWidth={2.5}/>
          </div>
          <span className="font-extrabold tracking-tight text-slate-100 text-lg">DataPilot <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400">AI</span></span>
        </div>
        
        <div className="px-4 py-2">
           <button 
             onClick={() => { createNewChat(); setIsSidebarOpen(false); }}
             className="w-full flex items-center gap-3 px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-all font-semibold shadow-md shadow-blue-900/20"
           >
             <Plus className="w-4 h-4" /> New Chat
           </button>
        </div>
        
        {/* Chat History List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
          <div className="text-[10px] font-bold text-slate-500 mb-3 uppercase tracking-widest pl-1">Recent</div>
          {sessions.map((session) => (
            <div 
              key={session.id}
              onClick={() => { setCurrentSessionId(session.id); setIsSidebarOpen(false); }}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all text-sm ${
                currentSessionId === session.id 
                  ? 'bg-slate-800/80 text-cyan-50 font-medium border border-slate-700/50' 
                  : 'text-slate-400 hover:bg-slate-800/30 hover:text-slate-200'
              }`}
            >
              <MessageSquare className={`w-4 h-4 flex-shrink-0 ${currentSessionId === session.id ? 'text-cyan-400' : 'text-slate-500'}`} />
              <span className="truncate">{session.title || 'New Analysis'}</span>
            </div>
          ))}
        </div>
        
        {/* Modern Log Out Profile Area */}
        <div className="p-4 border-t border-slate-800/50">
          <div className="flex flex-col gap-2">
            <button onClick={() => navigate('/settings')} className="flex items-center gap-3 px-2 py-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 rounded-lg transition-colors w-full">
              <Settings className="w-4 h-4" />
              <span className="text-sm font-medium">Settings</span>
            </button>
            <div className="flex items-center justify-between px-2 pt-2 border-t border-slate-800/50">
               <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-slate-800 rounded-full flex items-center justify-center font-bold text-xs text-slate-300 border border-slate-700">{getInitials(user?.name)}</div>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-slate-300 truncate w-24">{user?.name || user?.email}</span>
                  </div>
               </div>
               <button onClick={logout} className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors group" title="Log out">
                  <LogOut className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
               </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 min-w-0 flex flex-col relative bg-[#0F172A]" ref={reportRef}>
        <div className="no-print md:hidden flex items-center gap-3 px-4 h-14 shrink-0 border-b border-slate-800/80 z-10">
          <button onClick={() => setIsSidebarOpen(true)} className="p-2 -ml-2 text-slate-300" aria-label="Open menu">
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-extrabold text-slate-100">DataPilot AI</span>
        </div>
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-600/5 rounded-full filter blur-[120px] pointer-events-none"></div>

        {/* --- EXPORT BUTTONS --- */}
        <div className="absolute top-2.5 right-3 md:top-4 md:right-6 z-20 flex gap-2 md:gap-3 no-print">
            {activeSession && activeSession.messages.length > 0 && (
                <>
                  <button 
                    onClick={exportToMarkdown} 
                    aria-label="Export as Markdown"
                    className="flex items-center gap-2 px-3 md:px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-semibold text-slate-300 transition-all border border-slate-700/50 shadow-sm"
                  >
                      <FileText className="w-4 h-4 text-cyan-400" /> <span className="hidden sm:inline">Markdown</span>
                  </button>
                  <button 
                    onClick={exportPDF} 
                    aria-label="Export as PDF"
                    className="flex items-center gap-2 px-3 md:px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-semibold text-white transition-all shadow-md shadow-blue-900/20"
                  >
                    <Download className="w-4 h-4" /> <span className="hidden sm:inline">PDF</span>
                  </button>
                </>
            )}
        </div>

        {!activeSession || activeSession.messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 z-10">
             <div className="w-20 h-20 mb-6 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 flex items-center justify-center shadow-xl shadow-black/40">
                <BarChart2 className="w-10 h-10 text-cyan-400" />
             </div>
             <h2 className="text-3xl font-bold text-white mb-3 tracking-tight">Welcome to DataPilot</h2>
             <p className="text-slate-400 mb-10 max-w-md text-center text-base">Upload a spreadsheet, and our AI agent will autonomously write and execute code to uncover insights.</p>
             <label className={`bg-white text-slate-900 hover:bg-slate-100 px-8 py-3.5 rounded-xl font-bold cursor-pointer transition-all shadow-lg hover:-translate-y-0.5 flex items-center gap-2 ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                {isUploading ? <div className="w-5 h-5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin"></div> : <Upload className="w-5 h-5" />}
                {isUploading ? 'Uploading...' : 'Upload Dataset'}
                <input type="file" accept=".csv, .xlsx" className="sr-only" onChange={handleFileUpload} disabled={isUploading} />
             </label>
             <p className="mt-4 text-xs text-slate-500 font-medium">Supports .CSV and .XLSX files</p>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 md:p-10 scroll-smooth z-10">
              <div className="max-w-4xl mx-auto space-y-10">
                {activeSession.messages.map((msg) => {
                  return (
                    <div key={msg.id} className="flex gap-3 md:gap-5">
                      <div className="flex-shrink-0 mt-1">
                        {msg.role === 'user' ? (
                          <div className="w-10 h-10 bg-slate-800 border border-slate-700 rounded-xl flex items-center justify-center text-sm font-bold text-slate-300 shadow-md">U</div>
                        ) : msg.role === 'ai' ? (
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                            <Terminal className="w-5 h-5 text-white" strokeWidth={2.5}/>
                          </div>
                        ) : null}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        {msg.role === 'user' && (
                          <div className="text-slate-200 font-semibold text-[15px] leading-relaxed mt-2 break-words">{msg.content}</div>
                        )}

                        {msg.role === 'error' && (
                           <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl p-4 flex items-start gap-3 mt-1 shadow-sm">
                              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                              <div className="font-medium text-sm leading-relaxed">{msg.content}</div>
                           </div>
                        )}

                        {(msg.role === 'ai' || (msg.role === 'error' && msg.run)) && (
                          <AgentMessage sessionId={activeSession.id} message={msg} />
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>
            </div>

            {/* Input Box (Added .no-print) */}
            <div className="no-print p-3 md:p-5 bg-transparent z-20 pb-4 md:pb-8">
              <form onSubmit={handleSendMessage} className="max-w-4xl mx-auto relative flex items-end bg-slate-800/80 backdrop-blur-md border border-slate-700/80 rounded-2xl overflow-hidden focus-within:border-cyan-500/50 focus-within:ring-1 focus-within:ring-cyan-500/50 transition-all shadow-2xl">
                <textarea 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(e); } }}
                  placeholder="Ask a question..."
                  className="w-full max-h-40 bg-transparent text-slate-100 placeholder-slate-400 p-4 md:p-5 outline-none resize-none font-medium"
                  rows={1}
                  disabled={isProcessing}
                />
                <div className="p-3">
                  {isProcessing ? (
                    <button
                      type="button"
                      onClick={handleStop}
                      disabled={isStopping}
                      className="p-3 bg-red-500/90 text-white rounded-xl hover:bg-red-500 disabled:opacity-60 transition-all shadow-lg flex items-center gap-2 text-sm font-semibold"
                    >
                      <Square className="w-5 h-5" fill="currentColor" /> {isStopping ? 'Stopping...' : 'Stop'}
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      aria-label="Send"
                      className="p-3 bg-white text-slate-900 rounded-xl hover:bg-slate-200 disabled:bg-slate-700 disabled:text-slate-500 transition-all shadow-lg"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}