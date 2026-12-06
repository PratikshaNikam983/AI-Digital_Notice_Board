import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Link } from 'react-router-dom';
import { Bell, Clock, UserCheck, ArrowRight, Sparkles, Filter, CheckCircle2, Languages } from 'lucide-react';

const StudentNotices = () => {
  const [notices, setNotices] = useState([]);
  const [tab, setTab] = useState('all'); // 'all' or 'unread'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/student/notices')
      .then(res => setNotices(res.data || []))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const unreadNotices = notices.filter(n => !n.isRead);
  const displayedNotices = tab === 'unread' ? unreadNotices : notices;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Bell className="text-indigo-600" size={24} /> Official Notices & Circulars
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Access and view all notices and AI summaries published by your connected teachers
          </p>
        </div>

        {/* Tab Filters */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
          <button
            onClick={() => setTab('all')}
            className={`px-3 py-1.5 rounded-lg transition ${
              tab === 'all'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Notices ({notices.length})
          </button>
          <button
            onClick={() => setTab('unread')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              tab === 'unread'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Unread</span>
            {unreadNotices.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-black">
                {unreadNotices.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Notices List */}
      {loading ? (
        <div className="py-20 text-center text-slate-400 font-semibold text-xs">
          Loading notices...
        </div>
      ) : displayedNotices.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl shadow-sm border border-slate-200 text-center text-slate-500">
          <CheckCircle2 size={40} className="mx-auto mb-2 text-emerald-500 opacity-60" />
          <h3 className="text-base font-bold text-slate-800">
            {tab === 'unread' ? 'You are all caught up!' : 'No notices published yet'}
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            {tab === 'unread'
              ? 'No unread notices remaining. Check the All Notices tab to review past announcements.'
              : 'When your connected teachers publish notices, they will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedNotices.map(notice => {
            const timeStr = new Date(notice.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
            const dateStr = new Date(notice.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
            const teacherName = notice.createdBy?.name || 'Teacher';

            return (
              <div
                key={notice._id}
                className={`bg-white p-6 rounded-2xl shadow-sm border transition hover:shadow-md ${
                  !notice.isRead ? 'border-l-4 border-l-indigo-600 border-indigo-200' : 'border-slate-200/90'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-md border border-indigo-100">
                        {notice.category}
                      </span>
                      {!notice.isRead && (
                        <span className="px-2 py-0.5 bg-rose-50 text-rose-600 text-[10px] font-black rounded-md border border-rose-200">
                          UNREAD
                        </span>
                      )}
                    </div>

                    <Link
                      to={`/student/notice/${notice._id}`}
                      className="block text-lg font-bold text-slate-900 hover:text-indigo-600 transition"
                    >
                      {notice.title}
                    </Link>

                    {notice.aiSummary && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {notice.aiSummary}
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right text-xs text-slate-400 space-y-1 shrink-0">
                    <p className="font-semibold text-slate-700">
                      Teacher: <strong className="text-slate-900">{teacherName}</strong>
                    </p>
                    <div className="flex items-center sm:justify-end gap-1 text-[11px] text-slate-500">
                      <Clock size={12} className="text-slate-400" />
                      <span>Published at <strong>{timeStr}</strong> ({dateStr})</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    {notice.deadline && notice.deadline.date && notice.deadline.date !== 'Not specified in the notice' && (
                      <div className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 px-3 py-1 rounded-lg text-xs font-semibold">
                        <Clock size={13} />
                        <span>Deadline: {notice.deadline.date} {notice.deadline.time && `(${notice.deadline.time})`}</span>
                      </div>
                    )}

                    {/* Quick Multilingual Switchers */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                        <Languages size={12} className="text-indigo-600" />
                        <span>Languages:</span>
                      </span>
                      <Link
                        to={`/student/notice/${notice._id}?lang=English`}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition"
                      >
                        EN
                      </Link>
                      <Link
                        to={`/student/notice/${notice._id}?lang=Marathi`}
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-100 transition"
                      >
                        मराठी
                      </Link>
                      <Link
                        to={`/student/notice/${notice._id}?lang=Hindi`}
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-100 transition"
                      >
                        हिन्दी
                      </Link>
                      <Link
                        to={`/student/notice/${notice._id}?lang=Gujarati`}
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-100 transition"
                      >
                        ગુજરાતી
                      </Link>
                    </div>
                  </div>

                  <Link
                    to={`/student/notice/${notice._id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 transition shadow-xs ml-auto"
                  >
                    <span>View Notice & AI Summary</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StudentNotices;

