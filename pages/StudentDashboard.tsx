
import React, { useState, useEffect } from 'react';
import { User, SubmissionStatus, HomeworkTask, Submission } from '../types';
import { supabase } from '../supabaseClient';

interface StudentDashboardProps { user: User; }

const StudentDashboard: React.FC<StudentDashboardProps> = ({ user }) => {
  const [currentDay, setCurrentDay] = useState(1);
  const [task, setTask] = useState<HomeworkTask | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => { loadTask(); }, [currentDay, user.group_id]);

  const loadTask = async () => {
    if (!user.group_id) return;
    setIsLoading(true);
    try {
      const { data: tData } = await supabase.from('homework_tasks').select('*').eq('group_id', user.group_id).eq('day_number', currentDay).maybeSingle();
      setTask(tData);
      if (tData) {
        const { data: sData } = await supabase.from('submissions').select('*').eq('user_id', user.id).eq('task_id', tData.id).maybeSingle();
        setSubmission(sData);
      } else { setSubmission(null); }
    } catch (e) { console.error(e); }
    setIsLoading(false);
  };

  const submitMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    const { error } = await supabase.from('submissions').insert([{ user_id: user.id, task_id: task.id, content_text: text, status: SubmissionStatus.SUBMITTED }]);
    if (error) alert(error.message);
    else { setShowModal(false); setText(''); loadTask(); }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="bg-slate-900 text-white p-12 rounded-[48px] shadow-2xl relative overflow-hidden">
        <div className="relative z-10">
          <p className="text-indigo-400 font-black text-xs uppercase tracking-widest mb-6">Day {currentDay} Directive</p>
          <h2 className="text-4xl font-black mb-6 tracking-tight">{task ? task.title : "Standby for Mission"}</h2>
          <p className="text-slate-400 text-2xl font-serif italic mb-10 leading-relaxed">
            {task ? `"${task.instruction}"` : "The Academy has not issued orders for today yet."}
          </p>
          
          {task && !submission && (
            <button onClick={() => setShowModal(true)} className="px-12 py-5 bg-indigo-600 rounded-[32px] font-black text-lg shadow-xl shadow-indigo-600/30 hover:bg-indigo-500 transition-all">Submit Report</button>
          )}

          {submission && (
            <div className="bg-white/5 p-8 rounded-[40px] border border-white/10">
              <div className="flex items-center gap-3 mb-6">
                <div className={`w-3 h-3 rounded-full ${submission.status === SubmissionStatus.APPROVED ? 'bg-emerald-400' : 'bg-amber-400'}`}></div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-300">{submission.status}</span>
              </div>
              <p className="text-lg italic text-slate-200 leading-relaxed opacity-70">"{submission.content_text}"</p>
              {submission.mentor_feedback && (
                <div className="mt-6 pt-6 border-t border-white/10">
                  <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-2">Mentor Feedback</p>
                  <p className="font-black text-xl text-white leading-tight">{submission.mentor_feedback}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-6 sm:grid-cols-10 gap-2">
        {Array.from({ length: 30 }, (_, i) => i + 1).map(d => (
          <button key={d} onClick={() => setCurrentDay(d)}
            className={`aspect-square rounded-2xl flex items-center justify-center font-black text-sm transition-all border-2 ${d === currentDay ? 'bg-indigo-600 border-indigo-600 text-white scale-110 shadow-lg' : 'bg-white border-slate-100 text-slate-300'}`}>
            {d}
          </button>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl z-[100] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-[40px] p-10 shadow-2xl">
            <h3 className="text-2xl font-black mb-6">Mission Report</h3>
            <form onSubmit={submitMission} className="space-y-6">
              <textarea required value={text} onChange={e => setText(e.target.value)} placeholder="Detail your actions..."
                className="w-full h-48 p-6 bg-slate-50 border-2 border-transparent rounded-[32px] focus:border-indigo-600 outline-none text-lg font-medium resize-none" />
              <div className="flex gap-4">
                <button type="submit" className="flex-1 py-5 bg-indigo-600 text-white rounded-[24px] font-black shadow-lg">Submit Mission</button>
                <button type="button" onClick={() => setShowModal(false)} className="px-8 py-5 bg-slate-100 text-slate-500 rounded-[24px] font-black">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;
