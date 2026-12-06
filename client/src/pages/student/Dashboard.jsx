import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Bell, Clock, Calendar, ArrowRight, UserCheck, Sparkles, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

const StudentDashboard = () => {
  const [stats, setStats] = useState({ totalNotices: 0, unreadNotices: 0, unreadNotifs: 0 });
  const [deadlines, setDeadlines] = useState([]);
  const [recentNotices, setRecentNotices] = useState([]);
  const [recentNotifications, setRecentNotifications] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [noticesRes, deadlinesRes, notifsRes] = await Promise.all([
          api.get('/student/notices'),
          api.get('/student/deadlines'),
          api.get('/notifications')
        ]);
        const notices = noticesRes.data || [];
        const notifs = notifsRes.data || [];
        setStats({
          totalNotices: notices.length,
          unreadNotices: notices.filter(n => !n.isRead).length,
          unreadNotifs: notifs.filter(n => !n.isRead).length
        });
        setRecentNotices(notices.slice(0, 5));
        setDeadlines(deadlinesRes.data.slice(0, 3));
        setRecentNotifications(notifs.slice(0, 4));
      } catch (error) {
        console.error(error);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="space-y-8">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5 flex items-center space-x-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl font-bold"><Bell size={22} /></div>
          <div>
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Total Notices</p>
            <p className="text-2xl font-black text-slate-900 mt-0.5">{stats.totalNotices}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5 flex items-center space-x-4">
          <div className="p-3 bg-rose-50 text-rose-600 rounded-xl font-bold"><Clock size={22} /></div>
          <div>
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Unread Notices</p>
            <p className="text-2xl font-black text-slate-900 mt-0.5">{stats.unreadNotices}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5 flex items-center space-x-4">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl font-bold"><UserCheck size={22} /></div>
          <div>
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">New Alerts</p>
            <p className="text-2xl font-black text-indigo-700 mt-0.5">{stats.unreadNotifs}</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5 flex items-center space-x-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl font-bold"><Calendar size={22} /></div>
          <div>
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Deadlines</p>
            <p className="text-2xl font-black text-slate-900 mt-0.5">{deadlines.length}</p>
          </div>
        </div>
      </div>

      {/* Teacher Notice Notifications Banner / Stream */}
      {recentNotifications.length > 0 && (
        <div className="bg-gradient-to-r from-indigo-900 to-indigo-800 text-white rounded-2xl p-6 shadow-md">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-white/10 text-white"><Sparkles size={18} /></span>
              <h3 className="text-lg font-bold">Teacher Notice Notifications</h3>
            </div>
            <Link to="/student/notifications" className="text-indigo-200 text-xs font-bold hover:text-white transition">
              View All Notifications →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recentNotifications.map(notif => {
              const noticeId = notif.noticeId?._id || notif.noticeId;
              const teacher = notif.teacherName || notif.senderId?.name || 'Your teacher';
              const title = notif.noticeTitle || notif.noticeId?.title || 'Notice';
              const time = notif.publishedTime || (notif.createdAt ? new Date(notif.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }) : '');

              return (
                <div
                  key={notif._id}
                  className="bg-white/10 backdrop-blur-md rounded-xl p-4 border border-white/10 hover:bg-white/15 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-indigo-200 mb-1">
                      <span>By: <strong className="text-white font-semibold">{teacher}</strong></span>
                      <span className="flex items-center gap-1 text-[11px] text-indigo-300">
                        <Clock size={11} /> at {time}
                      </span>
                    </div>
                    <p className="font-bold text-sm text-white line-clamp-1">{title}</p>
                  </div>

                  {noticeId && (
                    <Link
                      to={`/student/notice/${noticeId}`}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-200 transition"
                    >
                      <span>View Notice & Summary</span>
                      <ArrowRight size={13} />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Grid: Recent Notices & Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center">
            <h3 className="text-base font-bold text-slate-900">Recent Notices</h3>
            <Link to="/student/notices" className="text-indigo-600 text-xs font-bold hover:underline">View All</Link>
          </div>
          <div>
            {recentNotices.length === 0 ? (
              <p className="p-8 text-slate-400 text-xs text-center">No notices available.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentNotices.map(notice => (
                  <li key={notice._id} className={`p-4 flex justify-between items-center hover:bg-slate-50/80 transition ${!notice.isRead ? 'bg-indigo-50/30' : ''}`}>
                    <div className="flex items-center space-x-3 min-w-0 pr-4">
                      {!notice.isRead ? (
                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-600 shrink-0"></div>
                      ) : (
                        <div className="w-2.5 h-2.5 rounded-full bg-slate-200 shrink-0"></div>
                      )}
                      <div className="min-w-0">
                        <Link to={`/student/notice/${notice._id}`} className={`block hover:text-indigo-600 truncate ${!notice.isRead ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>
                          {notice.title}
                        </Link>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {new Date(notice.createdAt).toLocaleDateString()} at {new Date(notice.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })} • Teacher: {notice.createdBy?.name || 'Admin'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-600 text-[11px] font-bold rounded-lg">{notice.category}</span>
                      <Link
                        to={`/student/notice/${notice._id}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
                        title="View Notice"
                      >
                        <ArrowRight size={16} />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Deadlines Section */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 h-fit">
          <div className="p-6 border-b border-slate-100">
            <h3 className="text-base font-bold text-rose-600 flex items-center gap-2">
              <Clock size={18} /> Upcoming Deadlines
            </h3>
          </div>
          <div className="p-5 space-y-3">
            {deadlines.length === 0 ? (
              <p className="text-slate-400 text-xs text-center py-6">No upcoming deadlines.</p>
            ) : deadlines.map(d => (
              <div key={d._id} className="border border-rose-100 bg-rose-50/50 p-3.5 rounded-xl">
                <Link to={`/student/notice/${d._id}`} className="font-bold text-xs text-rose-950 hover:underline line-clamp-1">
                  {d.title}
                </Link>
                <p className="text-xs text-rose-700 font-semibold mt-1">
                  {d.deadline.date} {d.deadline.time && `at ${d.deadline.time}`}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;

