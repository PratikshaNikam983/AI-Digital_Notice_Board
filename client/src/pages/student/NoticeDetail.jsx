import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import api from '../../services/api';
import NoticeSummaryCard from '../../components/NoticeSummaryCard';
import { ArrowLeft, RefreshCw } from 'lucide-react';

const StudentNoticeDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const initialLang = searchParams.get('lang') || 'English';

  const [notice, setNotice] = useState(null);
  const [translatedNotice, setTranslatedNotice] = useState(null);
  const [language, setLanguage] = useState(initialLang);
  const [isTranslating, setIsTranslating] = useState(false);
  const [loading, setLoading] = useState(true);
  // Client-side cache: switching between languages becomes 0ms instantaneous!
  const [translationCache, setTranslationCache] = useState({});

  useEffect(() => {
    const fetchNotice = async () => {
      try {
        // High-speed direct notice fetch endpoint
        const res = await api.get(`/student/notices/${id}`);
        const found = res.data;
        setNotice(found);

        // Preload any pre-existing database translations into local state cache
        if (found?.translations) {
          const preloaded = {};
          if (typeof found.translations === 'object') {
            Object.entries(found.translations).forEach(([k, v]) => {
              preloaded[k] = v;
              preloaded[k.toLowerCase()] = v;
            });
          }
          setTranslationCache(preloaded);

          if (initialLang && initialLang !== 'English') {
            const match = preloaded[initialLang] || preloaded[initialLang.toLowerCase()];
            if (match) {
              setTranslatedNotice(match);
              setLanguage(initialLang);
            }
          }
        }

        if (found && !found.isRead) {
          api.put(`/student/notices/${id}/read`).catch(() => {});
        }
      } catch (err) {
        console.error('Failed to load notice:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchNotice();
  }, [id, initialLang]);

  const handleTranslate = async (langOrEvent) => {
    const targetLang = typeof langOrEvent === 'string' ? langOrEvent : langOrEvent?.target?.value;
    if (!targetLang || !notice) return;

    setLanguage(targetLang);

    if (targetLang === 'English') {
      return setTranslatedNotice(null);
    }

    // 0ms Instant Response if already cached locally in state
    if (translationCache[targetLang]) {
      setTranslatedNotice(translationCache[targetLang]);
      return;
    }

    setIsTranslating(true);
    try {
      const contentJson = {
        title: notice.title,
        summary: notice.aiSummary,
        importantPoints: notice.importantPoints,
        dates: notice.dates,
        deadline: notice.deadline,
        requiredAction: notice.requiredAction,
        eligibility: notice.eligibility,
        contactInformation: notice.contactInformation,
        links: notice.links
      };

      const res = await api.post(`/student/notices/${id}/translate`, {
        language: targetLang,
        contentJson
      });

      setTranslatedNotice(res.data);
      // Cache in client memory
      setTranslationCache((prev) => ({ ...prev, [targetLang]: res.data }));
    } catch (error) {
      console.error('Translation error:', error);
      alert('Translation service temporarily unavailable.');
      setLanguage('English');
    } finally {
      setIsTranslating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500 space-y-3">
        <RefreshCw size={28} className="animate-spin text-indigo-600" />
        <p className="text-sm font-semibold">Loading notice details...</p>
      </div>
    );
  }

  if (!notice) {
    return (
      <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm text-center">
        <p className="text-slate-600 font-semibold mb-4">Notice not found or no longer available.</p>
        <Link
          to="/student/notices"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs"
        >
          <ArrowLeft size={14} /> Back to Notices
        </Link>
      </div>
    );
  }

  const activeData = translatedNotice || {
    title: notice.title,
    summary: notice.aiSummary,
    importantPoints: notice.importantPoints,
    dates: notice.dates,
    deadline: notice.deadline,
    requiredAction: notice.requiredAction,
    eligibility: notice.eligibility,
    contactInformation: notice.contactInformation,
    links: notice.links
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <Link
          to="/student/notices"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-indigo-600 transition group"
        >
          <ArrowLeft size={16} className="group-hover:-translate-x-1 transition" />
          Back to Notice Board
        </Link>
      </div>

      <NoticeSummaryCard
        summaryData={activeData}
        meta={{
          category: notice.category,
          createdAt: notice.createdAt,
          originalFileUrl: notice.originalFileUrl,
          fileType: notice.fileType,
          createdBy: notice.createdBy
        }}
        language={language}
        onTranslate={handleTranslate}
        isTranslating={isTranslating}
      />
    </div>
  );
};

export default StudentNoticeDetail;
