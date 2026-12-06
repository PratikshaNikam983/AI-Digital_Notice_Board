import React, { useContext } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { LayoutDashboard, Bell, BellRing, History, UploadCloud, Link as LinkIcon, LogOut, FileText } from 'lucide-react';
import NotificationBell from '../components/NotificationBell';

const StudentLayout = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
    { name: 'My Notices', path: '/student/notices', icon: FileText },
    { name: 'Notifications', path: '/student/notifications', icon: BellRing },
    { name: 'History', path: '/student/history', icon: History },
    { name: 'Upload & Summarize', path: '/student/upload', icon: UploadCloud },
    { name: 'Connections', path: '/student/connections', icon: LinkIcon },
  ];

  return (
    <div className="flex h-screen bg-gray-100">
      <div className="w-64 bg-white shadow-md">
        <div className="p-4 border-b">
          <h1 className="text-xl font-bold text-green-600">Student Portal</h1>
          <p className="text-sm text-gray-500">{user?.name}</p>
        </div>
        <nav className="p-4 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center space-x-2 p-2 rounded hover:bg-green-50 ${isActive ? 'bg-green-100 text-green-700 font-semibold' : 'text-gray-700'}`}
              >
                <Icon size={20} />
                <span>{item.name}</span>
              </Link>
            );
          })}
          <button
            onClick={handleLogout}
            className="flex items-center space-x-2 p-2 rounded text-red-600 hover:bg-red-50 w-full mt-8"
          >
            <LogOut size={20} />
            <span>Logout</span>
          </button>
        </nav>
      </div>
      <div className="flex-1 overflow-auto">
        <header className="bg-white shadow-sm px-6 py-4 flex justify-between items-center sticky top-0 z-30">
          <div>
            <h2 className="text-xl font-semibold text-gray-800">
              {navItems.find(i => location.pathname.startsWith(i.path))?.name || 'Student Portal'}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
              Welcome, <strong className="text-slate-800">{user?.name}</strong>
            </span>
            <NotificationBell />
          </div>
        </header>
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default StudentLayout;

