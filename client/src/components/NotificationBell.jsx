import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Bell, Clock, Check, ArrowRight, Sparkles, CheckCheck, UserCheck } from 'lucide-react';

const NotificationBell = () => {
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data || []);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();

    // Auto-poll every 12 seconds so notifications appear dynamically
    const interval = setInterval(fetchNotifications, 12000);
    return () => clearInterval(interval);
  }, []);

  // Handle clicking outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      setLoading(true);
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleNotificationClick = async (notification) => {
    // Mark as read in backend and local state
    if (!notification.isRead) {
      handleMarkAsRead(notification._id);
    }
    setIsOpen(false);

    const noticeId = notification.noticeId?._id || notification.noticeId;
    if (noticeId) {
      navigate(`/student/notice/${noticeId}`);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 rounded-full text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/80 transition focus:outline-none focus:ring-2 focus:ring-indigo-400"
        aria-label="Teacher notifications"
        title="Teacher notifications"
      >
        <Bell size={22} className={unreadCount > 0 ? 'text-indigo-600 animate-wiggle' : ''} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 bg-rose-500 text-white text-[11px] font-black rounded-full flex items-center justify-center shadow-sm animate-pulse border-2 border-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Floating Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800 text-sm">Notifications</span>
              {unreadCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-extrabold text-xs">
                  {unreadCount} new
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium text-xs">
                  All caught up
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                disabled={loading}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition disabled:opacity-50"
              >
                <CheckCheck size={14} />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-400">
                <Bell size={32} className="mx-auto mb-2 opacity-30 text-slate-500" />
                <p className="text-xs font-medium text-slate-500">No notifications yet.</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  When your connected teachers publish notices, they'll appear here.
                </p>
              </div>
            ) : (
              notifications.map((notif) => {
                const noticeId = notif.noticeId?._id || notif.noticeId;
                const teacher = notif.teacherName || notif.senderId?.name || 'Your teacher';
                const title = notif.noticeTitle || notif.noticeId?.title || 'Notice';
                const time = notif.publishedTime || (notif.createdAt ? new Date(notif.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }) : '');

                return (
                  <div
                    key={notif._id}
                    onClick={() => handleNotificationClick(notif)}
                    className={`p-4 transition cursor-pointer flex gap-3 hover:bg-slate-50 ${
                      !notif.isRead ? 'bg-indigo-50/40' : 'bg-white'
                    }`}
                  >
                    {/* Icon / Unread indicator */}
                    <div className="relative mt-0.5 shrink-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${
                          !notif.isRead
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <UserCheck size={16} />
                      </div>
                      {!notif.isRead && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-indigo-600 rounded-full border-2 border-white ring-1 ring-indigo-200" />
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-800 leading-snug">
                        Your teacher <strong className="font-semibold text-slate-900">{teacher}</strong> published a notice:
                      </p>
                      <p className="text-xs font-bold text-indigo-700 truncate mt-0.5">
                        "{title}"
                      </p>

                      <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-400">
                        <Clock size={12} className="text-slate-400 shrink-0" />
                        <span>Published at {time}</span>
                      </div>

                      {noticeId && (
                        <div className="mt-2 flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800">
                          <span>View Notice & AI Summary</span>
                          <ArrowRight size={12} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
            <button
              onClick={() => {
                setIsOpen(false);
                navigate('/student/notifications');
              }}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition"
            >
              View all notifications history →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
