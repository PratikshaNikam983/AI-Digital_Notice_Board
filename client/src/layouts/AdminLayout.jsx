import React, { useContext } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { LayoutDashboard, FilePlus, History, Users, Link as LinkIcon, LogOut } from 'lucide-react';

const AdminLayout = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Create Notice', path: '/admin/create-notice', icon: FilePlus },
    { name: 'Notice History', path: '/admin/history', icon: History },
    { name: 'Students', path: '/admin/students', icon: Users },
    { name: 'Connections', path: '/admin/connections', icon: LinkIcon },
  ];

  return (
    <div className="flex h-screen bg-gray-100">
      <div className="w-64 bg-white shadow-md">
        <div className="p-4 border-b">
          <h1 className="text-xl font-bold text-blue-600">Admin Panel</h1>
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
                className={`flex items-center space-x-2 p-2 rounded hover:bg-blue-50 ${isActive ? 'bg-blue-100 text-blue-700 font-semibold' : 'text-gray-700'}`}
              >
                <Icon size={20} />
                <span>{item.name}</span>
              </Link>
            )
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
        <header className="bg-white shadow-sm p-4 flex justify-between items-center">
          <h2 className="text-xl font-semibold text-gray-800">
            {navItems.find(i => location.pathname.startsWith(i.path))?.name || 'Admin'}
          </h2>
        </header>
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
