import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  BookOpen, 
  Settings as SettingsIcon, 
  Plus, 
  Trash2, 
  MessageSquare, 
  BrainCircuit, 
  Sparkles,
  ChevronRight,
  User,
  Bot,
  Loader2,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Message, StudySession, AISettings } from './types';

const App: React.FC = () => {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<AISettings>(() => {
    const saved = localStorage.getItem('study-buddy-settings');
    return saved ? JSON.parse(saved) : { apiKey: '', model: 'DeepSeek-V3.1', provider: 'sambanova' };
  });

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedSessions = localStorage.getItem('study-buddy-sessions');
    if (savedSessions) {
      const parsed = JSON.parse(savedSessions);
      setSessions(parsed);
      if (parsed.length > 0) setCurrentSessionId(parsed[0].id);
    } else {
      createNewSession();
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('study-buddy-sessions', JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    localStorage.setItem('study-buddy-settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [sessions, currentSessionId]);

  const createNewSession = () => {
    const newSession: StudySession = {
      id: Date.now().toString(),
      title: 'New Study Topic',
      messages: [],
      createdAt: Date.now()
    };
    setSessions([newSession, ...sessions]);
    setCurrentSessionId(newSession.id);
    if (window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = sessions.filter(s => s.id !== id);
    setSessions(updated);
    if (currentSessionId === id) {
      setCurrentSessionId(updated.length > 0 ? updated[0].id : null);
    }
  };

  const currentSession = sessions.find(s => s.id === currentSessionId);

  const handleSendMessage = async (e?: React.FormEvent, presetPrompt?: string) => {
    if (e) e.preventDefault();
    const content = presetPrompt || input;
    if (!content.trim() || !currentSessionId || isLoading) return;

    if (!settings.apiKey) {
      setShowSettings(true);
      return;
    }

    const newMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: content.trim(),
      timestamp: Date.now()
    };

    const updatedSessions = sessions.map(s => {
      if (s.id === currentSessionId) {
        return { ...s, messages: [...s.messages, newMessage] };
      }
      return s;
    });

    setSessions(updatedSessions);
    setInput('');
    setIsLoading(true);

    try {
      const baseUrl = settings.provider === 'sambanova' 
        ? 'https://api.sambanova.ai/v1/chat/completions' 
        : 'https://api.openai.com/v1/chat/completions';

      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${settings.apiKey}`
        },
        body: JSON.stringify({
          model: settings.model,
          messages: [
            { role: 'system', content: 'You are an expert study assistant. Help the student understand complex topics, explain concepts simply, and provide examples.' },
            ...updatedSessions.find(s => s.id === currentSessionId)!.messages.map(m => ({
              role: m.role,
              content: m.content
            }))
          ],
          stream: false
        })
      });

      const data = await response.json();
      
      if (data.error) {
        if (typeof data.error === 'string') throw new Error(data.error);
        throw new Error(data.error.message || 'API Error');
      }

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.choices[0].message.content,
        timestamp: Date.now()
      };

      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          // Update title if it's the first message
          const title = s.messages.length === 1 ? content.slice(0, 30) + '...' : s.title;
          return { ...s, title, messages: [...s.messages, aiMessage] };
        }
        return s;
      }));
    } catch (error: any) {
      alert(`Error: ${error.message || 'Failed to get AI response'}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ 
          width: isSidebarOpen ? 300 : 0,
          x: isSidebarOpen ? 0 : -300
        }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className={`fixed lg:relative inset-y-0 left-0 z-50 bg-white border-r border-slate-200 flex flex-col overflow-hidden shadow-2xl lg:shadow-none`}
      >
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl text-indigo-600">
            <BookOpen size={24} />
            <span>StudyBuddy</span>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-2 hover:bg-slate-100 rounded-full lg:hidden text-slate-500"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4">
          <button 
            onClick={createNewSession}
            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-lg transition-colors shadow-sm"
          >
            <Plus size={18} />
            <span>New Study Topic</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 space-y-1">
          {sessions.map(session => (
              <div
              key={session.id}
              onClick={() => {
                setCurrentSessionId(session.id);
                if (window.innerWidth < 1024) setIsSidebarOpen(false);
              }}
              className={`group flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all ${
                currentSessionId === session.id 
                ? 'bg-indigo-50 text-indigo-700' 
                : 'hover:bg-slate-100 text-slate-600'
              }`}
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <MessageSquare size={18} className="flex-shrink-0" />
                <span className="truncate text-sm font-medium">{session.title}</span>
              </div>
              <button 
                onClick={(e) => deleteSession(session.id, e)}
                className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-500 transition-opacity"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-slate-100">
          <button 
            onClick={() => setShowSettings(true)}
            className="w-full flex items-center gap-3 p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-600"
          >
            <SettingsIcon size={20} />
            <span className="text-sm font-medium">AI Settings</span>
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 z-10">
          <div className="flex items-center gap-4">
            {!isSidebarOpen && (
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 hover:bg-slate-100 rounded-lg text-slate-600"
              >
                <ChevronRight size={20} />
              </button>
            )}
            <h2 className="font-semibold text-slate-700 truncate max-w-[200px] md:max-w-md">
              {currentSession?.title || 'Study Assistant'}
            </h2>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center gap-1 bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full text-xs font-medium border border-indigo-100 mr-2">
              <Sparkles size={12} className="mr-1" />
              {settings.provider === 'sambanova' ? 'SambaNova' : 'OpenAI'}
            </div>
            <div className={`hidden md:flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border ${
              settings.apiKey ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'
            }`}>
              <div className={`w-2 h-2 rounded-full animate-pulse ${settings.apiKey ? 'bg-green-500' : 'bg-red-500'}`}></div>
              {settings.apiKey ? 'AI Ready' : 'API Key Missing'}
            </div>
          </div>
        </header>

        {/* Chat Area */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6"
        >
          {currentSession?.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-8">
              <div className="w-20 h-20 bg-indigo-100 rounded-2xl flex items-center justify-center text-indigo-600">
                <BrainCircuit size={48} />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-slate-800 mb-2">How can I help you study today?</h1>
                <p className="text-slate-500">Choose a study mode or ask anything about your subjects.</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                <QuickTool 
                  icon={<Sparkles className="text-amber-500" />}
                  title="Summarize Topic"
                  desc="Paste a text and get a concise summary"
                  onClick={() => handleSendMessage(undefined, "Please summarize this topic for me in simple terms: ")}
                />
                <QuickTool 
                  icon={<BookOpen className="text-blue-500" />}
                  title="Practice Questions"
                  desc="Generate quiz questions to test your knowledge"
                  onClick={() => handleSendMessage(undefined, "Generate 5 practice questions about: ")}
                />
                <QuickTool 
                  icon={<Bot className="text-purple-500" />}
                  title="Explain Like I'm 5"
                  desc="Break down complex concepts simply"
                  onClick={() => handleSendMessage(undefined, "Explain this concept like I'm 5 years old: ")}
                />
                <QuickTool 
                  icon={<Plus className="text-green-500" />}
                  title="Create Flashcards"
                  desc="Make a set of study cards"
                  onClick={() => handleSendMessage(undefined, "Create a set of 5 flashcards for: ")}
                />
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-6 pb-20">
              {currentSession?.messages.map((msg) => (
                <div 
                  key={msg.id}
                  className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center ${
                    msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-indigo-600'
                  }`}>
                    {msg.role === 'user' ? <User size={18} /> : <Bot size={18} />}
                  </div>
                  <div className={`flex flex-col max-w-[85%] ${msg.role === 'user' ? 'items-end' : ''}`}>
                    <div className={`p-4 rounded-2xl shadow-sm ${
                      msg.role === 'user' 
                      ? 'bg-indigo-600 text-white rounded-tr-none' 
                      : 'bg-white border border-slate-100 rounded-tl-none text-slate-800'
                    }`}>
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider font-semibold">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-indigo-600">
                    <Bot size={18} />
                  </div>
                  <div className="bg-white border border-slate-100 p-4 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-2">
                    <Loader2 size={18} className="animate-spin text-indigo-500" />
                    <span className="text-slate-500 text-sm">Thinking...</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="bg-white border-t border-slate-200 p-4 md:p-6">
          <form 
            onSubmit={handleSendMessage}
            className="max-w-4xl mx-auto relative flex items-end gap-2"
          >
            <div className="relative flex-1">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Ask your study buddy anything..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-none max-h-32"
                rows={1}
              />
              <button 
                type="submit"
                disabled={!input.trim() || isLoading}
                className="absolute right-2 bottom-2 p-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-lg transition-colors"
              >
                <Send size={18} />
              </button>
            </div>
          </form>
          <p className="text-center text-[10px] text-slate-400 mt-2">
            Press Enter to send. Powered by your AI API Key.
          </p>
        </div>
      </main>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettings(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-800">AI Configuration</h3>
                <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={24} />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Provider</label>
                  <select 
                    value={settings.provider}
                    onChange={(e) => {
                      const provider = e.target.value as any;
                      setSettings({
                        ...settings, 
                        provider,
                        model: provider === 'sambanova' ? 'DeepSeek-V3.1' : 'gpt-4o'
                      });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="sambanova">SambaNova Cloud</option>
                    <option value="openai">OpenAI</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">Model</label>
                  <select 
                    value={settings.model}
                    onChange={(e) => setSettings({...settings, model: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {settings.provider === 'sambanova' ? (
                      <>
                        <option value="DeepSeek-V3.1">DeepSeek V3.1 (Latest)</option>
                        <option value="Meta-Llama-3.3-70B-Instruct">Llama 3.3 70B (State of the art)</option>
                        <option value="Meta-Llama-3.1-405B-Instruct">Llama 3.1 405B (Powerhouse)</option>
                        <option value="Meta-Llama-3.1-70B-Instruct">Llama 3.1 70B (Balanced)</option>
                        <option value="Qwen2.5-72B-Instruct">Qwen 2.5 72B (Coding/Math)</option>
                      </>
                    ) : (
                      <>
                        <option value="gpt-4o">GPT-4o</option>
                        <option value="gpt-4-turbo">GPT-4 Turbo</option>
                        <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {settings.provider === 'sambanova' ? 'SambaNova API Key' : 'OpenAI API Key'}
                  </label>
                  <input 
                    type="password"
                    value={settings.apiKey}
                    onChange={(e) => setSettings({...settings, apiKey: e.target.value})}
                    placeholder={settings.provider === 'sambanova' ? "Paste your SambaNova key here" : "sk-..."}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    Your key is stored locally in your browser.
                  </p>
                </div>
              </div>
              <div className="p-6 bg-slate-50 flex justify-end gap-3">
                <button 
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Close
                </button>
                <button 
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-sm"
                >
                  Save Changes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const QuickTool: React.FC<{ icon: React.ReactNode, title: string, desc: string, onClick: () => void }> = ({ icon, title, desc, onClick }) => (
  <button 
    onClick={onClick}
    className="flex items-start gap-4 p-4 bg-white border border-slate-200 rounded-xl hover:border-indigo-400 hover:shadow-md transition-all text-left group"
  >
    <div className="p-2 bg-slate-50 rounded-lg group-hover:bg-indigo-50 transition-colors">
      {icon}
    </div>
    <div>
      <h4 className="font-semibold text-slate-800 text-sm">{title}</h4>
      <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
    </div>
  </button>
);

export default App;
