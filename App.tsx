
import React, { useState, useEffect } from 'react';
import { User, UserRole, AuthState } from './types';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import MentorDashboard from './pages/MentorDashboard';
import StudentDashboard from './pages/StudentDashboard';
import Navbar from './components/Navbar';
import { supabase } from './supabaseClient';

const App: React.FC = () => {
  const [auth, setAuth] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true
  });

  useEffect(() => {
    const checkSession = () => {
      const savedUser = localStorage.getItem('academy_user');
      if (savedUser) {
        setAuth({
          user: JSON.parse(savedUser),
          isAuthenticated: true,
          isLoading: false
        });
      } else {
        setAuth({ user: null, isAuthenticated: false, isLoading: false });
      }
    };
    checkSession();
  }, []);

  const handleLogin = (user: User) => {
    localStorage.setItem('academy_user', JSON.stringify(user));
    setAuth({
      user,
      isAuthenticated: true,
      isLoading: false
    });
  };

  const handleLogout = () => {
    localStorage.removeItem('academy_user');
    setAuth({
      user: null,
      isAuthenticated: false,
      isLoading: false
    });
  };

  if (auth.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!auth.isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={auth.user!} onLogout={handleLogout} />
      <main className="flex-grow">
        {auth.user?.role === UserRole.ADMIN && <AdminDashboard />}
        {auth.user?.role === UserRole.MENTOR && <MentorDashboard user={auth.user} />}
        {auth.user?.role === UserRole.STUDENT && <StudentDashboard user={auth.user} />}
      </main>
      <footer className="bg-white border-t py-4 px-6 text-center text-slate-500 text-sm">
        © 2024 Uygonish Leaders Academy. Empowering tomorrow's leaders.
      </footer>
    </div>
  );
};

export default App;
