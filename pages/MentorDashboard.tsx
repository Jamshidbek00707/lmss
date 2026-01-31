
import React, { useState, useEffect, useMemo } from 'react';
import { User, SubmissionStatus, HomeworkTask, UserRole } from '../types';
import { supabase } from '../supabaseClient';
import { analyzeSubmission, generateHomeworkSuggestion } from '../geminiService';

interface MentorDashboardProps { user: User; }

const MentorDashboard: React.FC<MentorDashboardProps> = ({ user }) => {
  const [activeTab, setActiveTab] = useState<'queue' | 'planner' | 'matrix' | 'history' | 'roster'>('queue');
  const [isLoading, setIsLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const [pending, setPending] = useState<any[]>([]);
  const [tasks, setTasks] = useState<HomeworkTask[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [group, setGroup] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [historyFilter, setHistoryFilter] = useState('');

  const [newStudent, setNewStudent] = useState({ name: '', phone: '+998', password: '' });
  const [newHW, setNewHW] = useState({ day: 1, title: '', instruction: '', topic: '' });
  const [feedback, setFeedback] = useState('');
  const [selectedSub, setSelectedSub] = useState<any | null>(null);
  const [aiReport, setAiReport] = useState<any | null>(null);

  useEffect(() => { loadData(); }, [activeTab, user.id]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const { data: groupData } = await supabase.from('groups').select('*').eq('mentor_id', user.id).maybeSingle();
      if (!groupData) { setIsLoading(false); return; }
      setGroup(groupData);

      const [tRes, sRes, uRes] = await Promise.all([
        supabase.from('homework_tasks').select('*').eq('group_id', groupData.id).order('day_number', { ascending: true }),
        supabase.from('submissions').select('*, academy_users(name, phone, id), homework_tasks(title, day_number, instruction, group_id)'),
        supabase.from('academy_users').select('*').eq('mentor_id', user.id).eq('role', UserRole.STUDENT).is('is_deleted', false)
      ]);

      setTasks(tRes.data || []);
      setStudents(uRes.data || []);
      
      const allSubs = sRes.data || [];
      const groupSubs = allSubs.filter(sub => sub.homework_tasks?.group_id === groupData.id);
      setSubmissions(groupSubs);

      if (activeTab === 'queue') {
        setPending(groupSubs.filter(s => s.status === SubmissionStatus.SUBMITTED));
      }
    } catch (e) { console.error('Mentor Sync Error:', e); }
    setIsLoading(false);
  };

  const handleAiAudit = async () => {
    if (!selectedSub) return;
    setAiLoading(true);
    const analysis = await analyzeSubmission(selectedSub.homework_tasks.instruction, selectedSub.content_text);
    if (analysis) {
      setAiReport(analysis);
      setFeedback(analysis.suggested_feedback || analysis.suggest_feedback || '');
    }
    setAiLoading(false);
  };

  const deployMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group) return alert('Squad data missing.');
    const { error } = await supabase.from('homework_tasks').insert([{
      day_number: newHW.day,
      title: newHW.title,
      instruction: newHW.instruction,
      group_id: group.id
    }]);
    if (error) alert(error.message);
    else { alert('Directive Deployed'); setNewHW({ ...newHW, day: newHW.day + 1, title: '', instruction: '', topic: '' }); loadData(); }
  };

  const handlePhoneChange = (val: string) => {
    if (!val.startsWith('+998')) {
      val = '+998' + val.replace(/^\+?9?9?8?/, '');
    }
    setNewStudent({...newStudent, phone: val});
  };

  const handleReview = async (status: SubmissionStatus) => {
    if (!selectedSub) return;
    await supabase.from('submissions').update({ 
      status, 
      mentor_feedback: feedback,
      updated_at: new Date().toISOString()
    }).eq('id', selectedSub.id);
    setSelectedSub(null); setFeedback(''); setAiReport(null); loadData();
  };

  const filteredHistory = useMemo(() => {
    return submissions.filter(sub => 
      sub.academy_users?.name.toLowerCase().includes(historyFilter.toLowerCase()) ||
      sub.homework_tasks?.title.toLowerCase().includes(historyFilter.toLowerCase())
    ).sort((a, b) => new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime());
  }, [submissions, historyFilter]);

  return (
    <div className="p-4 sm:p-10 max-w-[1600px] mx-auto space-y-10 pb-20">
      <header className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
             <span className="w-6 h-0.5 bg-indigo-600 rounded-full"></span>
             <p className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em]">Strategic Leadership Center</p>
          </div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter">Commander: {group?.name || 'Awaiting Squad'}</h1>
        </div>
        
        <div className="flex bg-white p-1.5 rounded-[24px] shadow-xl border border-slate-100 overflow-x-auto no-scrollbar">
          {[
            { id: 'queue', label: `Pending (${pending.length})` },
            { id: 'matrix', label: 'Mission Matrix' },
            { id: 'history', label: 'Full Logs' },
            { id: 'planner', label: 'Deploy' },
            { id: 'roster', label: 'Cadets' }
          ].map(t => (
            <button key={t.id} onClick={() => { setActiveTab(t.id as any); setSelectedSub(null); }} 
              className={`px-8 py-3.5 rounded-[18px] text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === t.id ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center h-96 gap-4">
           <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
           <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Accessing Neural Records...</p>
        </div>
      ) : (
        <>
          {activeTab === 'matrix' && (
            <div className="bg-white rounded-[40px] border border-slate-100 shadow-sm overflow-hidden flex flex-col h-[700px]">
              <div className="p-10 border-b flex flex-col md:flex-row justify-between items-center gap-6 bg-slate-50/50">
                <div>
                  <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Mission Matrix</h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase mt-1 tracking-widest">Cohort Progress Visualization</p>
                </div>
                <div className="flex items-center gap-4 bg-white p-3 px-6 rounded-2xl shadow-inner border border-slate-100">
                   <span className="text-[10px] font-black text-slate-400 uppercase">Calendar View:</span>
                   <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} 
                    className="bg-transparent font-black text-indigo-600 outline-none text-xs" />
                </div>
              </div>
              <div className="flex-grow overflow-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-20 bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    <tr>
                      <th className="p-8 border-b border-r min-w-[250px] bg-slate-50">Cadet Personnel</th>
                      {tasks.map(t => (
                        <th key={t.id} className="p-8 border-b min-w-[120px] text-center">
                          <p className="text-indigo-600">Day {t.day_number}</p>
                          <p className="text-[8px] opacity-40 truncate w-24 mx-auto">{t.title}</p>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map(s => (
                      <tr key={s.id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="p-8 border-r sticky left-0 bg-white z-10 group-hover:bg-indigo-50 transition-all">
                          <p className="font-black text-slate-900 leading-none">{s.name}</p>
                          <p className="text-[9px] text-slate-400 uppercase font-bold mt-1 tracking-widest">{s.phone}</p>
                        </td>
                        {tasks.map(t => {
                          const sub = submissions.find(sub => sub.user_id === s.id && sub.task_id === t.id);
                          const statusColor = 
                            sub?.status === SubmissionStatus.APPROVED ? 'bg-emerald-500' : 
                            sub?.status === SubmissionStatus.SUBMITTED ? 'bg-amber-400 animate-pulse' : 
                            sub?.status === SubmissionStatus.REVISION ? 'bg-indigo-400' :
                            'bg-slate-100';
                          return (
                            <td key={t.id} className="p-4 text-center">
                              <div className={`w-10 h-10 mx-auto rounded-xl ${statusColor} shadow-md transition-all flex items-center justify-center text-white font-black text-[10px]`}>
                                 {sub?.status === 'APPROVED' ? '✓' : sub?.status === 'SUBMITTED' ? '?' : sub?.status === 'REVISION' ? '↺' : '—'}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="p-6 bg-slate-50 border-t flex flex-wrap gap-8 text-[9px] font-black uppercase tracking-widest text-slate-400">
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500"></div><span>Approved</span></div>
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-400"></div><span>Awaiting</span></div>
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-indigo-400"></div><span>Revision</span></div>
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-slate-200"></div><span>Missing</span></div>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="bg-white rounded-[40px] border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[600px]">
              <div className="p-10 border-b flex flex-col md:flex-row justify-between items-center gap-6 bg-slate-50/50">
                <div>
                  <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Mission Logs</h3>
                  <p className="text-[10px] font-bold text-slate-400 uppercase mt-1 tracking-widest">Comprehensive Answer & Feedback Repository</p>
                </div>
                <div className="relative w-full md:w-80">
                  <input type="text" placeholder="Search Cadet or Task..." value={historyFilter} onChange={e => setHistoryFilter(e.target.value)}
                    className="w-full pl-12 pr-6 py-4 bg-white rounded-2xl outline-none font-bold text-slate-600 shadow-sm border border-slate-100 focus:ring-4 focus:ring-indigo-50 transition-all" />
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 opacity-30">🔍</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    <tr>
                      <th className="p-8">Cadet</th>
                      <th className="p-8">Mission</th>
                      <th className="p-8">Response Content</th>
                      <th className="p-8">Feedback Issued</th>
                      <th className="p-8 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredHistory.map(sub => (
                      <tr key={sub.id} className="hover:bg-slate-50 transition-colors align-top">
                        <td className="p-8">
                          <p className="font-black text-slate-900">{sub.academy_users?.name}</p>
                          <p className="text-[9px] text-slate-400 font-bold uppercase">{sub.academy_users?.phone}</p>
                        </td>
                        <td className="p-8">
                          <p className="font-black text-indigo-600">Day {sub.homework_tasks?.day_number}</p>
                          <p className="text-[10px] font-bold text-slate-500 uppercase">{sub.homework_tasks?.title}</p>
                        </td>
                        <td className="p-8 max-w-md">
                          <p className="text-sm text-slate-600 line-clamp-3 italic">"{sub.content_text}"</p>
                        </td>
                        <td className="p-8 max-w-sm">
                          {sub.mentor_feedback ? (
                            <p className="text-sm font-bold text-slate-900 leading-relaxed">{sub.mentor_feedback}</p>
                          ) : (
                            <span className="text-[9px] font-black text-slate-300 uppercase italic">No Feedback Provided</span>
                          )}
                        </td>
                        <td className="p-8 text-right">
                          <span className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest ${
                            sub.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                          }`}>
                            {sub.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {filteredHistory.length === 0 && (
                      <tr><td colSpan={5} className="p-40 text-center text-slate-200 font-black uppercase tracking-[0.4em] text-2xl opacity-30">Archive Empty</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'queue' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-10">
              <div className="xl:col-span-4 space-y-6">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-4">Interception Queue</h3>
                <div className="space-y-4 max-h-[700px] overflow-y-auto pr-2 custom-scrollbar">
                  {pending.map(sub => (
                    <div key={sub.id} onClick={() => { setSelectedSub(sub); setAiReport(null); }} 
                      className={`p-10 rounded-[40px] border-2 cursor-pointer transition-all ${selectedSub?.id === sub.id ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xl scale-[1.02]' : 'bg-white border-slate-50 hover:border-indigo-100 shadow-sm'}`}>
                      <div className="flex justify-between items-center mb-4">
                         <span className={`text-[9px] font-black uppercase tracking-widest ${selectedSub?.id === sub.id ? 'text-indigo-200' : 'text-indigo-600'}`}>Day {sub.homework_tasks?.day_number}</span>
                         <span className={`w-2.5 h-2.5 rounded-full ${selectedSub?.id === sub.id ? 'bg-white animate-pulse' : 'bg-amber-400 animate-pulse'}`}></span>
                      </div>
                      <h4 className="font-black text-2xl tracking-tighter leading-none">{sub.academy_users?.name}</h4>
                      <p className={`text-[10px] mt-2 font-bold uppercase tracking-widest ${selectedSub?.id === sub.id ? 'text-indigo-200/50' : 'text-slate-300'}`}>{sub.homework_tasks?.title}</p>
                    </div>
                  ))}
                  {pending.length === 0 && (
                    <div className="p-20 text-center bg-white rounded-[40px] border-4 border-dashed border-slate-100 text-slate-200 font-black flex flex-col items-center">
                      <span className="text-6xl mb-4">⚡</span>
                      <p className="uppercase tracking-widest text-[10px]">Cohort Successfully Verified</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="xl:col-span-8">
                {selectedSub ? (
                  <div className="bg-white p-12 rounded-[50px] border border-slate-100 shadow-2xl animate-in zoom-in-95">
                    <div className="flex flex-col lg:flex-row justify-between items-start gap-8 mb-12">
                       <div>
                          <span className="px-5 py-2 bg-amber-50 text-amber-600 text-[10px] font-black rounded-full uppercase border border-amber-100 mb-6 inline-block">Manual Review Protocol</span>
                          <h2 className="text-5xl font-black text-slate-900 tracking-tighter leading-none mb-2">{selectedSub.academy_users?.name}</h2>
                          <p className="text-xl font-bold text-slate-400 italic">Target Mission: {selectedSub.homework_tasks?.title}</p>
                       </div>
                       <button onClick={handleAiAudit} disabled={aiLoading} 
                         className="px-8 py-5 bg-slate-900 text-white rounded-[30px] font-black text-[10px] uppercase tracking-[0.2em] shadow-xl hover:bg-indigo-600 transition-all active:scale-95 disabled:opacity-50">
                         {aiLoading ? 'Accessing Core...' : '✨ Gemini Intelligence Audit'}
                       </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                       <div className="space-y-10">
                          <div className="p-10 bg-slate-50 rounded-[40px] text-2xl font-serif italic text-slate-700 leading-relaxed border border-slate-100 shadow-inner">
                             "{selectedSub.content_text}"
                          </div>
                          <div className="space-y-4">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4">Strategic Feedback</label>
                            <textarea value={feedback} onChange={e => setFeedback(e.target.value)} 
                              placeholder="Issue Commander's instructions..."
                              className="w-full h-48 p-8 border-none bg-slate-50/50 rounded-[40px] outline-none focus:ring-4 focus:ring-indigo-50 transition-all text-lg font-medium" />
                          </div>
                       </div>

                       <div className="space-y-8">
                          {aiReport ? (
                            <div className="bg-indigo-50/50 p-10 rounded-[45px] border border-indigo-100 animate-in fade-in slide-in-from-right-4">
                               <h4 className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.3em] mb-8">AI Tactical Briefing</h4>
                               <div className="grid grid-cols-2 gap-4 mb-8">
                                  <div className="bg-white p-6 rounded-3xl">
                                     <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Atmosphere</p>
                                     <p className="text-lg font-black text-indigo-600">{aiReport.sentiment}</p>
                                  </div>
                                  <div className="bg-white p-6 rounded-3xl">
                                     <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Leadership Score</p>
                                     <p className="text-lg font-black text-slate-900">{aiReport.leadership_score}/10</p>
                                  </div>
                               </div>
                               <div className="space-y-6">
                                  <div>
                                     <p className="text-[10px] font-black text-emerald-600 uppercase mb-2">Capabilities Observed</p>
                                     <ul className="text-xs font-bold text-slate-600 space-y-2">
                                        {aiReport.strengths?.map((s: string, i: number) => <li key={i} className="flex gap-2"><span>⚡</span> {s}</li>)}
                                     </ul>
                                  </div>
                                  <div>
                                     <p className="text-[10px] font-black text-rose-500 uppercase mb-2">Tactical Gaps</p>
                                     <ul className="text-xs font-bold text-slate-600 space-y-2">
                                        {aiReport.weaknesses?.map((w: string, i: number) => <li key={i} className="flex gap-2"><span>⚠️</span> {w}</li>)}
                                     </ul>
                                  </div>
                               </div>
                            </div>
                          ) : (
                            <div className="h-full flex flex-col items-center justify-center border-4 border-dashed border-slate-50 rounded-[45px] p-20 text-center">
                               <div className="text-6xl mb-6 opacity-10 grayscale">🧠</div>
                               <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest leading-loose">Request AI Audit to deconstruct mission performance</p>
                            </div>
                          )}
                       </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-6 mt-12">
                       <button onClick={() => handleReview(SubmissionStatus.APPROVED)} className="flex-1 py-8 bg-emerald-600 text-white rounded-[32px] font-black text-xl shadow-xl hover:bg-emerald-700 transition-all active:scale-95">Accept Protocol</button>
                       <button onClick={() => handleReview(SubmissionStatus.REVISION)} className="flex-1 py-8 bg-indigo-500 text-white rounded-[32px] font-black text-xl shadow-xl hover:bg-indigo-600 transition-all active:scale-95">Flag Revision</button>
                    </div>
                  </div>
                ) : (
                  <div className="h-[700px] flex flex-col items-center justify-center bg-slate-50/50 border-4 border-dashed border-white rounded-[50px] text-slate-200">
                     <div className="text-9xl mb-10 opacity-10">📡</div>
                     <p className="text-2xl font-black tracking-tighter uppercase">Signal Monitor Standby</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'planner' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <div className="bg-white p-12 rounded-[50px] border border-slate-100 shadow-2xl sticky top-24">
                  <h3 className="text-3xl font-black text-slate-900 mb-8 tracking-tighter uppercase">Directive Deployment</h3>
                  <form onSubmit={deployMission} className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-50 p-6 rounded-3xl">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Target Day</label>
                        <input type="number" required className="bg-transparent outline-none font-black text-indigo-600 text-2xl w-full"
                          value={newHW.day} onChange={e => setNewHW({...newHW, day: parseInt(e.target.value)})} />
                      </div>
                      <button type="button" onClick={async () => {
                        setAiLoading(true);
                        const suggestion = await generateHomeworkSuggestion(newHW.day, newHW.topic, 'High-Impact');
                        if (suggestion) setNewHW({...newHW, title: suggestion.title, instruction: suggestion.description});
                        setAiLoading(false);
                      }} disabled={aiLoading} className="flex flex-col items-center justify-center p-6 bg-indigo-50 text-indigo-600 rounded-3xl font-black text-[10px] uppercase tracking-widest border border-indigo-100 hover:bg-indigo-100 transition-colors">
                        {aiLoading ? 'Thinking...' : '✨ Suggestion'}
                      </button>
                    </div>
                    <input placeholder="Core Topic (e.g. Discipline)" className="w-full p-5 bg-slate-50 rounded-2xl font-bold outline-none" 
                      value={newHW.topic} onChange={e => setNewHW({...newHW, topic: e.target.value})} />
                    <input required placeholder="Directive Heading" className="w-full p-6 bg-slate-50 rounded-2xl font-black text-xl outline-none" 
                      value={newHW.title} onChange={e => setNewHW({...newHW, title: e.target.value})} />
                    <textarea required placeholder="Mission Intelligence & Rules of Engagement..." className="w-full h-48 p-8 bg-slate-50 rounded-[40px] font-medium leading-relaxed outline-none resize-none" 
                      value={newHW.instruction} onChange={e => setNewHW({...newHW, instruction: e.target.value})} />
                    <button type="submit" className="w-full py-8 bg-slate-900 text-white rounded-[32px] font-black text-xl shadow-2xl hover:bg-black transition-all">Activate Protocol</button>
                  </form>
                </div>
              </div>
              <div className="lg:col-span-7 space-y-4 max-h-[900px] overflow-y-auto pr-4 custom-scrollbar">
                {tasks.map(t => (
                  <div key={t.id} className="bg-white p-10 rounded-[45px] border border-slate-100 shadow-sm relative group overflow-hidden">
                    <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-4 py-2 rounded-full uppercase tracking-widest mb-6 inline-block">Day {t.day_number} Logic</span>
                    <h4 className="text-3xl font-black text-slate-900 mb-4 tracking-tighter leading-tight">{t.title}</h4>
                    <p className="text-slate-500 font-medium leading-relaxed italic opacity-80">"{t.instruction}"</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'roster' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
               <div className="lg:col-span-4">
                  <div className="bg-white p-12 rounded-[50px] border border-slate-100 shadow-2xl sticky top-24">
                    <h3 className="text-2xl font-black text-slate-900 mb-8 uppercase">Induct Cadet</h3>
                    <form onSubmit={async (e) => {
                      e.preventDefault();
                      const { error } = await supabase.from('academy_users').insert([{...newStudent, id: `s_${Date.now()}`, group_id: group.id, mentor_id: user.id, role: UserRole.STUDENT, status: 'active'}]);
                      if (error) alert(error.message); else { alert('Personnel Authorized'); setNewStudent({name:'', phone:'+998', password:''}); loadData(); }
                    }} className="space-y-4">
                      <input required placeholder="Personnel Name" className="w-full p-5 bg-slate-50 rounded-2xl outline-none font-black" value={newStudent.name} onChange={e => setNewStudent({...newStudent, name: e.target.value})} />
                      <input required placeholder="+998XXXXXXXXX" className="w-full p-5 bg-slate-50 rounded-2xl outline-none font-bold" value={newStudent.phone} onChange={e => handlePhoneChange(e.target.value)} />
                      <input required type="password" placeholder="Access Cipher" className="w-full p-5 bg-slate-50 rounded-2xl outline-none font-black" value={newStudent.password} onChange={e => setNewStudent({...newStudent, password: e.target.value})} />
                      <button type="submit" className="w-full py-6 bg-slate-900 text-white rounded-[24px] font-black shadow-xl">Enroll into Cohort</button>
                    </form>
                  </div>
               </div>
               <div className="lg:col-span-8 bg-white rounded-[50px] border border-slate-100 shadow-sm overflow-hidden">
                  <table className="w-full text-left">
                     <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                       <tr><th className="p-10">Candidate Records</th><th className="p-10 text-right">Clearance</th></tr>
                     </thead>
                     <tbody className="divide-y divide-slate-50">
                       {students.map(s => (
                         <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                           <td className="p-10">
                              <p className="text-2xl font-black text-slate-900 leading-none">{s.name}</p>
                              <p className="text-[10px] text-slate-400 mt-2 font-black uppercase tracking-widest">{s.phone}</p>
                           </td>
                           <td className="p-10 text-right">
                              <span className="px-5 py-2 bg-emerald-50 text-emerald-600 text-[9px] font-black rounded-full uppercase border border-emerald-100">Active Duty</span>
                           </td>
                         </tr>
                       ))}
                     </tbody>
                  </table>
               </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default MentorDashboard;
