import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { FileText, Image as ImageIcon, X, Sparkles } from 'lucide-react';

const CreateNotice = () => {
  const [file, setFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [connections, setConnections] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [status, setStatus] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/connections/admin').then(res => setConnections(res.data.filter(c => c.status === 'accepted')));
  }, []);

  const handleStudentToggle = (studentId) => {
    setSelectedStudents(prev => prev.includes(studentId) ? prev.filter(id => id !== studentId) : [...prev, studentId]);
  };

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      setFile(selected);
      if (selected.type.startsWith('image/') || /\.(jpe?g|png|webp|bmp|gif)$/i.test(selected.name)) {
        setImagePreview(URL.createObjectURL(selected));
      } else {
        setImagePreview(null);
      }
    }
  };

  const clearFile = () => {
    setFile(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) return alert('Please select a file');
    const formData = new FormData();
    formData.append('file', file);
    if (title) formData.append('title', title);
    formData.append('category', category);
    if (selectedStudents.length > 0) formData.append('targetStudentsStr', JSON.stringify(selectedStudents));

    try {
      const isImg = file.type.startsWith('image/') || /\.(jpe?g|png|webp|bmp|gif)$/i.test(file.name);
      setStatus(isImg ? 'Scanning image notice with OCR & generating summary...' : 'Uploading and processing document with AI...');
      await api.post('/notices', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setStatus('Notice successfully published and summarized!');
      setTimeout(() => navigate('/admin/history'), 1000);
    } catch (error) {
      setStatus(error.response?.data?.message || 'Failed to process notice.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
      <h2 className="text-2xl font-bold mb-6 text-slate-900">Create New Notice</h2>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Notice Document or Image (PDF, JPG, PNG, WEBP, Scanned Notice)
          </label>
          
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.bmp,image/*"
            onChange={handleFileChange}
            className="w-full border border-slate-300 p-2.5 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-slate-50"
            required={!file}
          />
          <p className="text-xs text-slate-500 mt-1">
            Supports both digital PDF circulars and photographed / scanned image notices (JPG, PNG, WEBP).
          </p>

          {/* Visual Image Thumbnail if Image is selected */}
          {imagePreview && (
            <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src={imagePreview} alt="Selected notice" className="w-16 h-16 object-cover rounded-lg border shadow-xs" />
                <div>
                  <p className="text-xs font-bold text-slate-800">{file.name}</p>
                  <span className="text-[10px] font-black uppercase text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    IMAGE OCR READY
                  </span>
                </div>
              </div>
              <button type="button" onClick={clearFile} className="text-rose-600 hover:text-rose-800 p-1">
                <X size={16} />
              </button>
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Optional Title</label>
          <input
            type="text"
            placeholder="Leave empty to auto-extract from document"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border border-slate-300 p-2.5 rounded-xl text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full border border-slate-300 p-2.5 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
          >
            {['General', 'Exam', 'Assignment', 'Placement', 'Scholarship', 'Fee', 'Event', 'Holiday', 'Academic'].map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">
            Target Students (Leave empty for ALL connected)
          </label>
          <div className="max-h-40 overflow-y-auto border border-slate-200 p-3 rounded-xl space-y-2 bg-slate-50">
            {connections.length === 0 && <p className="text-xs text-slate-500">No connected students found.</p>}
            {connections.map(c => (
              <label key={c.studentId._id} className="flex items-center space-x-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedStudents.includes(c.studentId._id)}
                  onChange={() => handleStudentToggle(c.studentId._id)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span>{c.studentId.name} ({c.studentId.email})</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-indigo-700 bg-indigo-50/70 p-2.5 rounded-lg border border-indigo-100 mt-2 flex items-center gap-1.5">
            <Sparkles size={14} className="text-indigo-600 shrink-0" />
            <span>Connected students will automatically receive a notification informing them that you published this notice at the specific time.</span>
          </p>
        </div>

        {status && (
          <div className="p-3.5 bg-blue-50 text-blue-800 rounded-xl font-medium text-xs border border-blue-200 flex items-center gap-2">
            <Sparkles size={16} className="text-indigo-600" />
            <span>{status}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={!file || (!!status && status !== 'Failed to process notice.')}
          className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm"
        >
          Publish & Analyze Notice
        </button>
      </form>
    </div>
  );
};

export default CreateNotice;
