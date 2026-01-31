
import React, { useState, useEffect, useMemo } from 'react';
import { supabase, updateSupabaseConfig } from '../supabaseClient';
import { User, Group, UserRole } from '../types';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell
} from 'recharts';

const AdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'kpis' | 'mentors' | 'groups' | 'students' | 'system'>('kpis');
  const [selectedGroup, setSelectedGroup] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [mentors, setMentors] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalStudents: 0, globalAvg: 0, activeGroups: 0, totalSubmissions: 0 });

  // System Settings State
  const [sysUrl, setSysUrl] = useState(localStorage.getItem('supabase_url') || 'https://qukrcpztlzwtlugcfiml.supabase.co');
  const [sysKey, setSysKey] = useState(localStorage.getItem('supabase_key') || 'sb_publishable_HkqF3HuGybba3D7MgdaoHQ_H986Hyuv');

  // Form State
  const [newMentor, setNewMentor] = useState({ name: '', phone: '+998', password: '' });
  const [newGroup, setNewGroup] = useState({ id: '', name: '', mentor_id: '' });

  useEffect(() => { 
    if (activeTab !== 'system') loadData(); 
  }, [activeTab]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [mRes, gRes, sRes, tRes, subRes] = await Promise.all([
        supabase.from('academy_users').select('*').eq('role', UserRole.MENTOR).is('is_deleted', false),
        supabase.from('groups').select('*'),
        supabase.from('academy_users').select('*').eq('role', UserRole.STUDENT).is('is_deleted', false),
        supabase.from('homework_tasks').select('*'),
        supabase.from('submissions').select('*')
      ]);

      const rawMentors = mRes.data || [];
      const rawGroups = gRes.data || [];
      const rawStudents = sRes.data || [];
      const rawTasks = tRes.data || [];
      const rawSubs = subRes.data || [];

      const enrichedStudents = rawStudents.map(student => {
        const groupTasks = rawTasks.filter(t => t.group_id === student.group_id);
        const approvedSubs = rawSubs.filter(sub => sub.user_id === student.id && sub.status === 'APPROVED');
        const performance = groupTasks.length > 0 
          ? Math.round((approvedSubs.length / groupTasks.length) * 100) 
          : 0;
        
        const mentor = rawMentors.find(m => m.id === student.mentor_id);
        const group = rawGroups.find(g => g.id === student.group_id);

        return { 
          ...student, 
          performance, 
          approvedCount: approvedSubs.length, 
          taskCount: groupTasks.length,
          groupName: group?.name || 'Unassigned',
          mentorName: mentor?.name || 'HQ'
        };
      }).sort((a, b) => b.performance - a.performance);

      const groupsWithStats = rawGroups.map(group => {
        const groupStudents = enrichedStudents.filter(s => s.group_id === group.id);
        const avgPerformance = groupStudents.length > 0 
          ? Math.round(groupStudents.reduce((acc, s) => acc + s.performance, 0) / groupStudents.length)
          : 0;
        const mentor = rawMentors.find(m => m.id === group.mentor_id);

        return { 
          ...group, 
          studentCount: groupStudents.length, 
          completionRate: avgPerformance, 
          mentor,
          students: groupStudents.sort((a, b) => b.performance - a.performance)
        };
      }).sort((a, b) => b.completionRate - a.completionRate);

      setMentors(rawMentors.map(m => ({
        ...m,
        assignedGroups: rawGroups.filter(g => g.mentor_id === m.id).map(g => g.name)
      })));
      setGroups(groupsWithStats);
      setStudents(enrichedStudents);
      setSubmissions(rawSubs);
      
      const globalAvg = groupsWithStats.length > 0 
        ? Math.round(groupsWithStats.reduce((acc, g) => acc + g.completionRate, 0) / groupsWithStats.length) 
        : 0;

      setStats({ 
        totalStudents: enrichedStudents.length, 
        activeGroups: rawGroups.length,
        globalAvg,
        totalSubmissions: rawSubs.length
      });

      if (selectedGroup) {
        const updated = groupsWithStats.find(g => g.id === selectedGroup.id);
        if (updated) setSelectedGroup(updated);
      }
    } catch (e) { 
      console.error('Admin Dashboard Sync Error:', e); 
    }
    setIsLoading(false);
  };

  const createMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from('academy_users').insert([{ 
      ...newMentor, id: `m_${Date.now()}`, role: UserRole.MENTOR, status: 'active' 
    }]);
    if (error) alert(error.message);
    else { alert('Commander Inducted'); setNewMentor({ name: '', phone: '+998', password: '' }); loadData(); }
  };

  const handlePhoneChange = (val: string) => {
    if (!val.startsWith('+998')) {
      val = '+998' + val.replace(/^\+?9?9?8?/, '');
    }
    setNewMentor({...newMentor, phone: val});
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from('groups').insert([newGroup]);
    if (error) alert(error.message);
    else { alert('Squad Established'); setNewGroup({ id: '', name: '', mentor_id: '' }); loadData(); }
  };

  const handleSystemSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (confirm("Applying new core settings will restart the application. Continue?")) {
      updateSupabaseConfig(sysUrl, sysKey);
    }
  };

  return (
    <div className="p-4 sm:p-10 max-w-[1600px] mx-auto space-y-12 pb-20">
      <header className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-8">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-8 h-1 bg-indigo-600 rounded-full"></span>
            <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em]">Operations Management</span>
          </div>
          <h1 className="text-5xl font-black text-slate-900 tracking-tighter">Command Centre</h1>
        </div>
        
        <div className="flex bg-white p-1.5 rounded-[24px] shadow-2xl border border-slate-100 overflow-x-auto no-scrollbar">
          {['kpis', 'mentors', 'groups', 'students', 'system'].map(t => (
            <button key={t} onClick={() => { setActiveTab(t as any); setSelectedGroup(null); }} 
              className={`px-8 py-3.5 rounded-[18px] text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === t ? 'bg-slate-900 text-white shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}>
              {t === 'kpis' ? 'Statistika' : t === 'system' ? 'System ⚙️' : t}
            </button>
          ))}
        </div>
      </header>

      {isLoading && activeTab !== 'system' ? (
        <div className="flex flex-col items-center justify-center h-96 gap-4">
           <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest animate-pulse">Synchronizing Tactical Data...</p>
        </div>
      ) : (
        <>
          {activeTab === 'system' && (
            <div className="max-w-4xl mx-auto animate-in fade-in zoom-in-95 duration-500">
              <div className="bg-white p-16 rounded-[60px] border border-slate-100 shadow-2xl space-y-12 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 rounded-full -mr-32 -mt-32 opacity-50 blur-3xl"></div>
                <div className="relative z-10">
                  <h3 className="text-4xl font-black text-slate-900 tracking-tighter mb-4">Core Integration</h3>
                  <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.3em]">Configure Primary SQL Connection Parameters</p>
                </div>

                <form onSubmit={handleSystemSave} className="space-y-8 relative z-10">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-indigo-600 uppercase tracking-widest ml-6">Supabase API URL</label>
                    <input 
                      required 
                      placeholder="https://your-project.supabase.co" 
                      className="w-full p-8 bg-slate-50 rounded-[35px] outline-none font-black text-slate-700 border-4 border-transparent focus:border-indigo-100 transition-all text-lg" 
                      value={sysUrl} 
                      onChange={e => setSysUrl(e.target.value)} 
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-indigo-600 uppercase tracking-widest ml-6">Supabase Anon/Service Key</label>
                    <textarea 
                      required 
                      placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." 
                      className="w-full h-40 p-8 bg-slate-50 rounded-[35px] outline-none font-mono text-xs text-slate-500 border-4 border-transparent focus:border-indigo-100 transition-all resize-none" 
                      value={sysKey} 
                      onChange={e => setSysKey(e.target.value)} 
                    />
                  </div>

                  <div className="pt-6">
                    <button type="submit" className="w-full py-10 bg-slate-900 text-white rounded-[40px] font-black text-xl uppercase tracking-widest hover:bg-black transition-all shadow-2xl flex items-center justify-center gap-4">
                      <span>Sync Core Database</span>
                      <span className="text-2xl">⚡</span>
                    </button>
                    <p className="text-center text-[10px] font-bold text-slate-400 mt-6 uppercase tracking-widest opacity-60">WARNING: RE-ALIGNS APP TO NEW DATA SOURCE</p>
                  </div>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'kpis' && (
            <div className="space-y-10">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  { label: 'Total Cadets', value: stats.totalStudents, icon: '👥' },
                  { label: 'Mission Yield', value: `${stats.globalAvg}%`, icon: '⚡' },
                  { label: 'Active Squads', value: stats.activeGroups, icon: '🛡️' },
                  { label: 'Total Submissions', value: stats.totalSubmissions, icon: '📡' }
                ].map((stat, i) => (
                  <div key={i} className="bg-white p-10 rounded-[40px] border border-slate-50 shadow-sm group hover:shadow-2xl transition-all">
                    <div className="text-2xl mb-4">{stat.icon}</div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
                    <p className="text-5xl font-black text-slate-900 tracking-tighter">{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white p-12 rounded-[50px] border border-slate-50 shadow-sm">
                 <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-8">Performance Radar</h3>
                 <div className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                       <AreaChart data={groups}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="name" tick={{fontSize: 9, fontWeight: 900}} />
                          <YAxis tick={{fontSize: 9, fontWeight: 900}} />
                          <Tooltip contentStyle={{borderRadius: '20px', border: 'none', boxShadow: '0 20px 40px -10px rgba(0,0,0,0.1)'}} />
                          <Area type="monotone" dataKey="completionRate" stroke="#6366f1" fill="#6366f1" fillOpacity={0.1} strokeWidth={4} />
                       </AreaChart>
                    </ResponsiveContainer>
                 </div>
              </div>
            </div>
          )}

          {activeTab === 'groups' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-4">
                {selectedGroup ? (
                  <div className="bg-white p-12 rounded-[50px] border border-indigo-100 shadow-2xl sticky top-24 space-y-8 animate-in slide-in-from-left-4">
                    <button onClick={() => setSelectedGroup(null)} className="text-[10px] font-black text-indigo-600 uppercase tracking-widest flex items-center gap-2">
                      ← All Squads
                    </button>
                    <div>
                      <h3 className="text-4xl font-black text-slate-900 tracking-tighter leading-none">{selectedGroup.name}</h3>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Unit: {selectedGroup.id}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-50 p-6 rounded-3xl text-center">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Squad Score</p>
                        <p className="text-3xl font-black text-indigo-600">{selectedGroup.completionRate}%</p>
                      </div>
                      <div className="bg-slate-50 p-6 rounded-3xl text-center">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Personnel</p>
                        <p className="text-3xl font-black text-slate-900">{selectedGroup.studentCount}</p>
                      </div>
                    </div>
                    <div className="p-6 bg-slate-900 text-white rounded-3xl">
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Commander</p>
                      <p className="text-lg font-black">{selectedGroup.mentor?.name || 'Unassigned'}</p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white p-10 rounded-[50px] border border-slate-100 shadow-2xl sticky top-24">
                    <h3 className="text-2xl font-black text-slate-900 mb-8 uppercase tracking-tight">Deploy New Unit</h3>
                    <form onSubmit={createGroup} className="space-y-4">
                      <input required placeholder="Squad Code (e.g. S-01)" className="w-full p-5 bg-slate-50 rounded-2xl outline-none font-black text-slate-700" value={newGroup.id} onChange={e => setNewGroup({...newGroup, id: e.target.value})} />
                      <input required placeholder="Unit Callsign" className="w-full p-5 bg-slate-50 rounded-2xl outline-none font-bold text-slate-500" value={newGroup.name} onChange={e => setNewGroup({...newGroup, name: e.target.value})} />
                      <select required className="w-full p-5 bg-slate-50 rounded-2xl outline-none font-black text-slate-700" value={newGroup.mentor_id} onChange={e => setNewGroup({...newGroup, mentor_id: e.target.value})}>
                        <option value="">Assign Commander...</option>
                        {mentors.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                      </select>
                      <button type="submit" className="w-full py-6 bg-slate-900 text-white rounded-[28px] font-black text-xs uppercase tracking-widest hover:bg-black transition-all shadow-xl">Activate Squad</button>
                    </form>
                  </div>
                )}
              </div>

              <div className="lg:col-span-8">
                {!selectedGroup ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {groups.map((g, idx) => (
                      <div key={g.id} onClick={() => setSelectedGroup(g)} 
                        className="bg-white p-10 rounded-[45px] border border-slate-100 shadow-sm cursor-pointer group hover:border-indigo-400 hover:shadow-2xl transition-all">
                        <div className="flex justify-between items-start mb-10">
                          <div>
                            <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase ${idx === 0 ? 'bg-amber-400 text-white' : 'bg-slate-900 text-white'}`}>Rank #{idx + 1}</span>
                            <h4 className="text-3xl font-black text-slate-900 tracking-tighter mt-2 group-hover:text-indigo-600 transition-colors">{g.name}</h4>
                          </div>
                          <span className="text-3xl font-black text-slate-900">{g.completionRate}%</span>
                        </div>
                        <div className="flex justify-between items-center pt-6 border-t border-slate-50">
                          <div className="space-y-0.5">
                            <p className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Active Cadets</p>
                            <p className="text-2xl font-black text-indigo-600">{g.studentCount}</p>
                          </div>
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest group-hover:text-indigo-600 transition-all">Intel Report →</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-white rounded-[50px] border border-slate-100 shadow-sm overflow-hidden animate-in zoom-in-95">
                    <div className="p-10 border-b flex justify-between items-center bg-slate-50/50">
                      <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Personnel Ranking: {selectedGroup.name}</h3>
                      <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">{selectedGroup.studentCount} Active Members</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead className="bg-slate-100 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                          <tr><th className="p-8">Squad Rank</th><th className="p-8">Personnel Identity</th><th className="p-8 text-right">Yield Score</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {selectedGroup.students.map((s: any, idx: number) => (
                            <tr key={s.id} className="hover:bg-slate-50 transition-colors group">
                              <td className="p-8">
                                <span className={`w-10 h-10 flex items-center justify-center rounded-xl font-black text-xs ${idx === 0 ? 'bg-amber-400 text-white shadow-lg' : 'bg-slate-100 text-slate-400'}`}>
                                  #{idx + 1}
                                </span>
                              </td>
                              <td className="p-8">
                                <p className="text-xl font-black text-slate-900 leading-none group-hover:text-indigo-600 transition-colors">{s.name}</p>
                                <p className="text-[10px] text-slate-400 uppercase mt-1 font-bold tracking-widest">{s.phone}</p>
                              </td>
                              <td className="p-8 text-right">
                                <div className="flex flex-col items-end gap-2">
                                  <span className={`text-3xl font-black ${s.performance > 80 ? 'text-emerald-500' : 'text-indigo-600'}`}>{s.performance}%</span>
                                  <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                     <div className={`h-full ${s.performance > 80 ? 'bg-emerald-500' : 'bg-indigo-600'}`} style={{width: `${s.performance}%`}}></div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {selectedGroup.students.length === 0 && (
                            <tr><td colSpan={3} className="p-32 text-center text-slate-300 font-black uppercase tracking-widest">No Cadets Assigned to Unit</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'students' && (
            <div className="bg-white rounded-[50px] border border-slate-100 shadow-2xl overflow-hidden">
               <div className="p-10 border-b flex flex-col lg:flex-row justify-between items-center gap-6 bg-slate-50/50">
                  <h3 className="text-3xl font-black text-slate-900 tracking-tighter">Global Matrix</h3>
                  <div className="relative w-full lg:w-96">
                    <input type="text" placeholder="Search Identity (Name or Phone)..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-12 pr-6 py-5 bg-white rounded-3xl outline-none font-bold text-slate-600 shadow-sm border border-slate-100" />
                    <span className="absolute left-5 top-1/2 -translate-y-1/2 opacity-30">🔍</span>
                  </div>
               </div>
               <div className="overflow-x-auto">
                 <table className="w-full text-left">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                      <tr><th className="p-10">Global Rank</th><th className="p-10">Personnel Intelligence</th><th className="p-10">Squad Identity</th><th className="p-10 text-right">Yield Health</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {students.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.phone.includes(searchQuery)).map((s, idx) => (
                        <tr key={s.id} className="hover:bg-slate-50/50 transition-all group">
                          <td className="p-10">
                             <span className={`w-12 h-12 flex items-center justify-center rounded-[20px] font-black text-lg ${idx < 3 ? 'bg-amber-400 text-white shadow-lg' : 'bg-slate-100 text-slate-400'}`}>
                                {idx + 1}
                             </span>
                          </td>
                          <td className="p-10">
                            <p className="text-2xl font-black text-slate-900 tracking-tighter leading-none group-hover:text-indigo-600 transition-colors">{s.name}</p>
                            <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 tracking-widest">{s.phone}</p>
                          </td>
                          <td className="p-10">
                             <span className="px-5 py-2 bg-indigo-50 text-indigo-600 text-[9px] font-black rounded-full uppercase border border-indigo-100">{s.groupName}</span>
                          </td>
                          <td className="p-10 text-right">
                             <span className={`text-4xl font-black tracking-tighter ${s.performance > 80 ? 'text-emerald-500' : 'text-indigo-600'}`}>{s.performance}%</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                 </table>
               </div>
            </div>
          )}

          {activeTab === 'mentors' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
               <div className="lg:col-span-4">
                  <div className="bg-white p-12 rounded-[50px] border border-slate-100 shadow-2xl sticky top-24">
                    <h3 className="text-2xl font-black text-slate-900 mb-8 uppercase tracking-tight">Induct Commander</h3>
                    <form onSubmit={createMentor} className="space-y-4">
                      <input required placeholder="Full Legal Name" className="w-full p-5 bg-slate-50 rounded-2xl outline-none font-black text-slate-700" value={newMentor.name} onChange={e => setNewMentor({...newMentor, name: e.target.value})} />
                      <input required placeholder="+998XXXXXXXXX" className="w-full p-5 bg-slate-50 rounded-2xl outline-none font-bold text-slate-500" value={newMentor.phone} onChange={e => handlePhoneChange(e.target.value)} />
                      <input required type="password" placeholder="Access Cipher" className="w-full p-5 bg-slate-50 rounded-2xl outline-none font-black text-slate-700" value={newMentor.password} onChange={e => setNewMentor({...newMentor, password: e.target.value})} />
                      <button type="submit" className="w-full py-6 bg-slate-900 text-white rounded-[28px] font-black text-xs uppercase tracking-widest hover:bg-black transition-all shadow-xl">Authorize Personnel</button>
                    </form>
                  </div>
               </div>
               <div className="lg:col-span-8 bg-white rounded-[50px] border border-slate-100 shadow-sm overflow-hidden">
                  <table className="w-full text-left">
                     <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b">
                       <tr><th className="p-10">Commander Intelligence</th><th className="p-10">Assigned Units</th><th className="p-10 text-right">Status</th></tr>
                     </thead>
                     <tbody className="divide-y divide-slate-50">
                       {mentors.map(m => (
                         <tr key={m.id} className="hover:bg-slate-50 transition-colors group">
                           <td className="p-10">
                              <p className="text-2xl font-black text-slate-900 tracking-tighter leading-none group-hover:text-indigo-600 transition-all">{m.name}</p>
                              <p className="text-[10px] text-slate-400 uppercase mt-1 font-bold">{m.phone}</p>
                           </td>
                           <td className="p-10">
                              <div className="flex flex-wrap gap-2">
                                 {m.assignedGroups.map((g: string) => <span key={g} className="px-4 py-1.5 bg-indigo-50 text-indigo-600 text-[9px] font-black rounded-full uppercase border border-indigo-100">{g}</span>)}
                                 {m.assignedGroups.length === 0 && <span className="text-[9px] font-black text-slate-300 uppercase italic">Awaiting Deployment</span>}
                              </div>
                           </td>
                           <td className="p-10 text-right">
                              <span className="px-5 py-2 bg-emerald-50 text-emerald-600 text-[9px] font-black rounded-full uppercase border border-emerald-100">Verified Officer</span>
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

export default AdminDashboard;
