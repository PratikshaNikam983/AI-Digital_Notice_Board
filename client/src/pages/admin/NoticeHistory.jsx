import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Link } from 'react-router-dom';
import { Languages } from 'lucide-react';

const NoticeHistory = () => {
  const [notices, setNotices] = useState([]);
  useEffect(() => { api.get('/notices').then(res => setNotices(res.data)); }, []);

  return (
    <div className="bg-white rounded-xl shadow p-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Notice History</h2>
          <p className="text-xs text-slate-500 mt-0.5">All official notices published to students with full multilingual translations enabled</p>
        </div>
      </div>

      {notices.length === 0 ? <p className="text-gray-500 text-center py-8">No notices published yet.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b bg-gray-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                <th className="p-4">Title</th>
                <th className="p-4">Category</th>
                <th className="p-4">Published Date</th>
                <th className="p-4">Languages Enabled</th>
                <th className="p-4">Students Reached</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {notices.map(notice => {
                const transKeys = notice.translations ? Object.keys(notice.translations) : [];
                return (
                  <tr key={notice._id} className="border-b hover:bg-gray-50/80 transition">
                    <td className="p-4 font-semibold text-slate-900">{notice.title}</td>
                    <td className="p-4"><span className="px-2.5 py-1 bg-slate-100 text-slate-700 font-bold rounded-lg text-xs">{notice.category}</span></td>
                    <td className="p-4 text-xs text-slate-500">{new Date(notice.createdAt).toLocaleDateString()}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-1 flex-wrap">
                        <Link
                          to={`/admin/notice/${notice._id}?lang=English`}
                          className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
                          title="View English"
                        >
                          EN
                        </Link>
                        <Link
                          to={`/admin/notice/${notice._id}?lang=Marathi`}
                          className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
                          title="View Marathi"
                        >
                          मराठी
                        </Link>
                        <Link
                          to={`/admin/notice/${notice._id}?lang=Hindi`}
                          className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
                          title="View Hindi"
                        >
                          हिन्दी
                        </Link>
                        <Link
                          to={`/admin/notice/${notice._id}?lang=Gujarati`}
                          className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
                          title="View Gujarati"
                        >
                          ગુજરાતી
                        </Link>
                        {transKeys.filter(k => !['marathi', 'hindi', 'gujarati', 'english'].includes(k.toLowerCase())).length > 0 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                            +{transKeys.filter(k => !['marathi', 'hindi', 'gujarati', 'english'].includes(k.toLowerCase())).length}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-xs font-semibold text-slate-700">{notice.studentsReachedCount}</td>
                    <td className="p-4 text-right">
                      <Link to={`/admin/notice/${notice._id}`} className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800">
                        View Details →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
export default NoticeHistory;
