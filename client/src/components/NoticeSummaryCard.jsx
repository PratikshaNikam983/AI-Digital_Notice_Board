import React, { useState, useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  Printer,
  X,
  Languages,
  Eye,
  FileText,
  AlertCircle,
  AlertTriangle,
  Clock,
  Sparkles,
  RefreshCw
} from 'lucide-react';

const parseDateRobust = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const clean = dateStr.replace(/(\d+)(st|nd|rd|th)/gi, '$1').trim();

  // Match DD/MM/YYYY or DD-MM-YYYY
  const ddmmyyyy = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (ddmmyyyy) {
    const day = parseInt(ddmmyyyy[1], 10);
    const month = parseInt(ddmmyyyy[2], 10) - 1;
    const year = parseInt(ddmmyyyy[3], 10);
    const d = new Date(year, month, day);
    if (!isNaN(d.getTime())) return d;
  }

  const parsed = new Date(clean);
  if (!isNaN(parsed.getTime())) return parsed;
  return null;
};

// High-impact entity highlighter for important points
const renderEmphasizedText = (text) => {
  if (!text || typeof text !== 'string') return text;

  // Patterns for dates, times, percentages, strict warning clauses, and amounts
  const HIGHLIGHT_REGEX = /(\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4}\b|\b\d{1,2}:\d{2}\s*(?:AM|PM|noon)?(?:\s*(?:to|-)\s*\d{1,2}:\d{2}\s*(?:AM|PM)?)?|\b\d{1,2}\s*(?:min|minutes|hours)\s*(?:before|prior)\b|\b\d{1,2}\s*मिनिटे(?:\s*आधी)?\b|\b\d+%\s*(?:completion|पूर्णता|पूर्ण)?\b|\b(?:Rs\.?|₹)\s*[\d,]+(?:\s*\/-)?\b|will not be permitted to appear|will not be permitted|not be permitted|under any circumstances|fail to fulfill|must be done|आवश्यक आहे|परवानगी मिळणार नाही|अंतिम मुदतीपूर्वी)/gi;

  const parts = text.split(HIGHLIGHT_REGEX);

  return parts.map((part, index) => {
    if (!part) return null;

    // 1. Strict Warning & Disqualification clauses
    if (/will not be permitted|not be permitted|under any circumstances|fail to fulfill|परवानगी मिळणार नाही/i.test(part)) {
      return (
        <span
          key={index}
          className="font-extrabold text-rose-900 bg-rose-100/80 px-1.5 py-0.5 rounded-md border border-rose-200/90 inline-block my-0.5"
        >
          {part}
        </span>
      );
    }

    // 2. Percentages & Mandatory criteria
    if (/\d+%\s*(?:completion|पूर्णता|पूर्ण)?|must be done|आवश्यक आहे|अंतिम मुदतीपूर्वी/i.test(part)) {
      return (
        <span
          key={index}
          className="font-extrabold text-emerald-950 bg-emerald-100/90 px-1.5 py-0.5 rounded-md border border-emerald-200/80 inline-block my-0.5"
        >
          {part}
        </span>
      );
    }

    // 3. Dates & Deadlines
    if (/(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))/i.test(part)) {
      return (
        <span
          key={index}
          className="font-extrabold text-blue-950 bg-blue-100/90 px-1.5 py-0.5 rounded-md border border-blue-200/80 inline-block my-0.5"
        >
          {part}
        </span>
      );
    }

    // 4. Timings & Durations
    if (/\d{1,2}:\d{2}\s*(?:AM|PM|noon)?|\d{1,2}\s*(?:min|minutes|मिनिटे)/i.test(part)) {
      return (
        <span
          key={index}
          className="font-extrabold text-indigo-950 bg-indigo-100/90 px-1.5 py-0.5 rounded-md border border-indigo-200/80 inline-block my-0.5"
        >
          {part}
        </span>
      );
    }

    // 5. Fees & Currency
    if (/(?:Rs\.?|₹)\s*[\d,]+/i.test(part)) {
      return (
        <span
          key={index}
          className="font-extrabold text-amber-950 bg-amber-100 px-1.5 py-0.5 rounded-md border border-amber-200 inline-block my-0.5"
        >
          {part}
        </span>
      );
    }

    return <span key={index}>{part}</span>;
  });
};

const NoticeSummaryCard = ({
  summaryData,
  meta = {},
  onClose = null,
  language = 'English',
  onTranslate = null,
  isTranslating = false
}) => {
  const [copied, setCopied] = useState(false);
  const [showOriginalPreview, setShowOriginalPreview] = useState(false);

  if (!summaryData) return null;

  // Normalize data keys
  const title = summaryData.title || meta.title || 'Official Document Notice';
  const rawSummaryText = summaryData.summary || summaryData.aiSummary || 'Summary not available.';
  const importantPoints = Array.isArray(summaryData.importantPoints) ? summaryData.importantPoints : [];
  const dates = Array.isArray(summaryData.dates) ? summaryData.dates : [];
  const deadline = summaryData.deadline || {};
  const requiredAction = summaryData.requiredAction;
  const eligibility = summaryData.eligibility;
  const contactInformation = Array.isArray(summaryData.contactInformation) ? summaryData.contactInformation : [];
  const links = Array.isArray(summaryData.links) ? summaryData.links : [];

  // Filter out invalid/empty strings
  const rawDeadlineDate = deadline.date && !/not specified/i.test(deadline.date) ? deadline.date : null;
  const rawDeadlineTime = deadline.time && !/not specified/i.test(deadline.time) ? deadline.time : null;

  const category = meta.category || 'General';

  // Determine institution name and published date
  const institutionName = meta.institution || 'R. C. Patel Institute of Technology';
  const publishedDateStr = meta.createdAt
    ? new Date(meta.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  // Safe and complete summary presentation (Fixes abbreviation cut issue like "R. C.")
  const displaySummary = useMemo(() => {
    const text = rawSummaryText && rawSummaryText !== 'Summary not available.'
      ? rawSummaryText
      : (summaryData.aiSummary || summaryData.summary || '');

    if (!text || text === 'Summary not available.') {
      return 'Summary not available.';
    }

    const clean = text.trim();
    // Do not cut or butcher if it's already a reasonable summary length (< 280 chars)
    if (clean.length <= 280) return clean;

    // If text is very long, extract the first sentence safely without splitting on initials (R., C., Dr., B.Tech, etc.)
    const sentenceMatch = clean.match(/^((?:[^.!?]|(?<=\b[A-Z])\.(?=\s*[A-Z]\.)|\b(?:Dr|Prof|Mr|Mrs|Ms|vs|A\.Y|B\.Tech|M\.Tech)\.)+?[.!?])(?:\s+|$)/);
    if (sentenceMatch && sentenceMatch[1] && sentenceMatch[1].length >= 35) {
      return sentenceMatch[1].trim();
    }

    return clean;
  }, [rawSummaryText, summaryData]);

  // Detect primary highlighted date (Deadline or Event/Holiday/Notice date)
  const highlightedDateInfo = useMemo(() => {
    if (rawDeadlineDate) {
      const parsed = parseDateRobust(rawDeadlineDate);
      let formattedDate = rawDeadlineDate;

      if (parsed) {
        try {
          formattedDate = parsed.toLocaleDateString('en-US', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          });
        } catch (e) {
          formattedDate = rawDeadlineDate;
        }
      }

      let subtext = 'Submission deadline';
      if (parsed) {
        const now = new Date();
        const diffMs = parsed.getTime() - now.getTime();
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

        if (!isNaN(diffDays)) {
          if (diffMs < 0) subtext = 'Deadline passed';
          else if (diffDays <= 1) subtext = 'Due today · Urgent';
          else if (diffDays <= 4) subtext = `Due in ${diffDays} days`;
          else subtext = `Upcoming · ${diffDays} days left`;
        }
      }

      if (rawDeadlineTime) {
        subtext += ` · by ${rawDeadlineTime}`;
      }

      return {
        label: 'SUBMISSION DEADLINE',
        dateStr: formattedDate,
        subtext
      };
    }

    const eventDate = dates.find(d => /event|holiday|closed|held|exam|schedule|date/i.test(d.label || '')) || dates[0];
    if (eventDate && eventDate.date) {
      const parsed = parseDateRobust(eventDate.date);
      let formattedDate = eventDate.date;

      if (parsed) {
        try {
          formattedDate = parsed.toLocaleDateString('en-US', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          });
        } catch (e) {
          formattedDate = eventDate.date;
        }
      }

      const isHoliday = /holiday|closed/i.test(category) || /holiday|closed/i.test(displaySummary);
      return {
        label: 'IMPORTANT DATE',
        dateStr: formattedDate,
        subtext: isHoliday ? 'Institute closed · Holiday' : (eventDate.label || 'Scheduled milestone')
      };
    }

    return {
      label: 'IMPORTANT DATE',
      dateStr: publishedDateStr,
      subtext: 'Refer to original notice for detailed schedule'
    };
  }, [rawDeadlineDate, rawDeadlineTime, dates, category, displaySummary, publishedDateStr]);

  // Determine Action Status
  const actionInfo = useMemo(() => {
    const isHoliday = /holiday|closed/i.test(category) || /closed|holiday/i.test(displaySummary);
    const hasExplicitNoAction = !requiredAction ||
      /not specified|no action|none required|not required/i.test(requiredAction);

    if (isHoliday || hasExplicitNoAction) {
      return {
        isActionRequired: false,
        text: 'No action required'
      };
    }

    return {
      isActionRequired: true,
      text: requiredAction
    };
  }, [requiredAction, category, displaySummary]);

  // Quick Details list (Stacked key-value format)
  const quickDetails = useMemo(() => {
    const list = [];

    // Applies to
    if (eligibility && eligibility !== 'Not specified in the notice') {
      list.push({ label: 'Applies to', value: eligibility });
    } else {
      list.push({ label: 'Applies to', value: 'All students' });
    }

    // Notice type
    list.push({
      label: 'Notice type',
      value: category === 'Holiday' ? 'Institute Holiday' : `${category} Notice`
    });

    // Fee details
    const feePoint = importantPoints.find(p => /fee[s]?|rs\.?\s*\d+/i.test(p));
    if (feePoint) {
      const feeMatch = feePoint.match(/rs\.?\s*[\d,]+(?:\s*\/-)?/i);
      if (feeMatch) {
        list.push({ label: 'Fee amount', value: feeMatch[0] });
      }
    }

    // Official portal
    if (links.length > 0) {
      const cleanUrl = links[0].replace(/^https?:\/\//, '').replace(/\/$/, '');
      list.push({
        label: 'Official portal',
        value: cleanUrl,
        isLink: true,
        href: links[0]
      });
    }

    // Contact
    if (contactInformation.length > 0) {
      list.push({
        label: 'Contact',
        value: contactInformation[0]
      });
    }

    return list;
  }, [eligibility, category, importantPoints, links, contactInformation]);

  // Categorize and filter key highlights
  const highlightedPointsData = useMemo(() => {
    return importantPoints
      .filter(p => {
        const cleanP = (p || '').trim().toLowerCase();
        if (!cleanP) return false;
        if (cleanP === (requiredAction || '').trim().toLowerCase()) return false;
        return true;
      })
      .slice(0, 4)
      .map((pointText) => {
        let tagType = 'requirement';
        let tagLabel = 'Requirement';

        if (/fail|will not be permitted|not permitted|under any circumstances|mandatory|compulsory|100%|परवानगी मिळणार नाही|अंतिम मुदतीपूर्वी/i.test(pointText)) {
          tagType = 'mandatory';
          tagLabel = 'Mandatory Rule';
        } else if (/(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}:\d{2}|is on|test is|schedule|timing|वेळापत्रक)/i.test(pointText)) {
          tagType = 'schedule';
          tagLabel = 'Schedule / Timing';
        }

        return {
          text: pointText,
          tagType,
          tagLabel
        };
      });
  }, [importantPoints, requiredAction]);

  // Category Badge Color
  const getCategoryBadgeClass = (cat) => {
    const c = (cat || '').toLowerCase();
    if (c.includes('holiday')) return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    if (c.includes('exam') || c.includes('fee')) return 'bg-amber-50 text-amber-800 border-amber-200';
    if (c.includes('academic')) return 'bg-blue-50 text-blue-700 border-blue-100';
    if (c.includes('placement') || c.includes('event')) return 'bg-purple-50 text-purple-700 border-purple-100';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const copyToClipboard = () => {
    let text = `📢 ${title.toUpperCase()}\n\n`;
    text += `${displaySummary}\n\n`;
    text += `📅 ${highlightedDateInfo.label}: ${highlightedDateInfo.dateStr} (${highlightedDateInfo.subtext})\n`;
    text += `🎯 ACTION: ${actionInfo.text}\n\n`;
    if (quickDetails.length > 0) {
      text += `QUICK DETAILS:\n` + quickDetails.map(d => `• ${d.label}: ${d.value}`).join('\n') + '\n';
    }
    if (highlightedPointsData.length > 0) {
      text += `\nKEY POINTS:\n` + highlightedPointsData.map((p, i) => `${i + 1}. [${p.tagLabel}] ${p.text}`).join('\n');
    }
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Comprehensive Multilingual Translation List
  const primaryLanguages = [
    { label: 'English', value: 'English' },
    { label: 'मराठी', value: 'Marathi' },
    { label: 'हिन्दी', value: 'Hindi' },
    { label: 'ગુજરાતી', value: 'Gujarati' },
  ];

  const extendedLanguages = [
    { label: 'தமிழ் (Tamil)', value: 'Tamil' },
    { label: 'తెలుగు (Telugu)', value: 'Telugu' },
    { label: 'ಕನ್ನಡ (Kannada)', value: 'Kannada' },
    { label: 'বাংলা (Bengali)', value: 'Bengali' },
    { label: 'ਪੰਜਾਬੀ (Punjabi)', value: 'Punjabi' },
    { label: 'മലയാളം (Malayalam)', value: 'Malayalam' },
    { label: 'اردو (Urdu)', value: 'Urdu' },
    { label: 'ଓଡ଼ିଆ (Odia)', value: 'Odia' },
    { label: 'অসমীয়া (Assamese)', value: 'Assamese' },
  ];

  const isExtendedLanguageActive = extendedLanguages.some(l => l.value.toLowerCase() === (language || '').toLowerCase());

  return (
    <div className="w-full max-w-4xl lg:max-w-5xl mx-auto space-y-3">
      
      {/* Top Utility Bar (Translation & Tools) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
        
        {/* Multilingual Selector */}
        {onTranslate && (
          <div className="flex items-center gap-1 bg-white/95 p-1 rounded-xl border border-slate-200 shadow-2xs flex-wrap">
            <div className="flex items-center gap-1 text-slate-600 px-1.5 font-medium">
              {isTranslating ? (
                <RefreshCw size={13} className="animate-spin text-indigo-600" />
              ) : (
                <Languages size={13} className="text-indigo-600" />
              )}
              <span className="hidden sm:inline font-bold text-slate-700">Translate:</span>
            </div>

            {/* Primary Quick-Switch Buttons */}
            {primaryLanguages.map((lang) => {
              const isActive = (language || '').toLowerCase() === lang.value.toLowerCase();
              return (
                <button
                  key={lang.value}
                  onClick={() => onTranslate(lang.value)}
                  disabled={isTranslating}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-2xs font-bold'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  } ${isTranslating ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isActive && isTranslating ? '...' : lang.label}
                </button>
              );
            })}

            {/* Extended Languages Dropdown */}
            <select
              value={isExtendedLanguageActive ? language : ''}
              onChange={(e) => {
                if (e.target.value) onTranslate(e.target.value);
              }}
              disabled={isTranslating}
              className={`text-xs font-semibold px-2 py-1 rounded-lg border transition cursor-pointer focus:outline-none ${
                isExtendedLanguageActive
                  ? 'bg-indigo-600 text-white border-indigo-600 font-bold'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              } ${isTranslating ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <option value="" disabled className="bg-white text-slate-700">
                🌐 More Languages ({extendedLanguages.length})
              </option>
              {extendedLanguages.map((l) => (
                <option key={l.value} value={l.value} className="bg-white text-slate-900">
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Copy & Print Tools */}
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            onClick={copyToClipboard}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
            title="Copy summary"
          >
            {copied ? (
              <>
                <Check size={13} className="text-emerald-600" />
                <span className="text-emerald-700 font-bold">Copied</span>
              </>
            ) : (
              <>
                <Copy size={13} className="text-slate-400" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            onClick={() => window.print()}
            title="Print summary"
            className="p-1.5 rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 transition shadow-2xs"
          >
            <Printer size={14} />
          </button>

          {onClose && (
            <button
              onClick={onClose}
              title="Close"
              className="p-1.5 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition shadow-2xs"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Main Notice Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-md p-6 sm:p-8 lg:p-9 space-y-5 sm:space-y-6 text-slate-800">
        
        {/* Top Header Row: AI Badge & Category Pill */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            AI Notice Summary
          </span>
          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getCategoryBadgeClass(category)}`}>
            {category}
          </span>
        </div>

        {/* Notice Title & Subtitle */}
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#111e48] tracking-tight leading-snug">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {institutionName} · {publishedDateStr}
          </p>
        </div>

        {/* Subtle Divider */}
        <div className="border-t border-slate-100" />

        {/* Concise Brief Summary (Displays cleanly without truncation bugs) */}
        <p className="text-sm sm:text-base lg:text-lg text-slate-700 leading-relaxed font-medium">
          {displaySummary}
        </p>

        {/* =======================================================================
            RESPONSIVE 2-COLUMN SECTION:
            SWAPPED AS REQUESTED:
            - Left Column: Date Box & Quick Details
            - Right Column: Required Action (Top), Important Points, & View Document
        ======================================================================= */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-7 items-start pt-1">
          
          {/* LEFT COLUMN: Date Box & Quick Details (Swapped!) */}
          <div className="md:col-span-5 lg:col-span-5 space-y-4">
            
            {/* Highlighted Date Card */}
            <div className="bg-[#eff5ff] border border-[#d6e4fd] rounded-2xl p-5 space-y-1.5 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 block">
                {highlightedDateInfo.label}
              </span>

              <div className="flex items-start gap-2.5 pt-0.5">
                <Calendar size={20} className="text-blue-600 shrink-0 mt-1" />
                <span className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#111e48] leading-tight tracking-tight">
                  {highlightedDateInfo.dateStr}
                </span>
              </div>

              <p className="text-xs sm:text-sm font-semibold text-blue-700/90 pl-7">
                {highlightedDateInfo.subtext}
              </p>
            </div>

            {/* SWAPPED TO LEFT COLUMN: Quick Details */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 shadow-2xs">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Quick Details
              </p>

              <div className="divide-y divide-slate-100 text-sm">
                {quickDetails.map((item, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-500 font-medium shrink-0">
                      {item.label}
                    </span>
                    {item.isLink ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:text-blue-800 font-bold underline inline-flex items-center gap-1 truncate max-w-[190px]"
                      >
                        <span className="truncate">{item.value}</span>
                        <ExternalLink size={12} className="shrink-0" />
                      </a>
                    ) : (
                      <span className="text-slate-900 font-bold text-right truncate max-w-[210px]">
                        {item.value}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: Required Action (Top!), Important Points, & View Document (Swapped!) */}
          <div className="md:col-span-7 lg:col-span-7 space-y-4">
            
            {/* SWAPPED TO TOP OF RIGHT COLUMN: Required Action */}
            <div className={`rounded-2xl p-5 border flex items-start gap-3.5 shadow-2xs transition ${
              actionInfo.isActionRequired
                ? 'bg-indigo-50/40 border-indigo-200/80'
                : 'bg-emerald-50/50 border-emerald-200/80'
            }`}>
              {actionInfo.isActionRequired ? (
                <>
                  <AlertCircle size={22} className="text-indigo-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-950/70 block">
                      Required Action
                    </span>
                    <p className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                      {actionInfo.text}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <CheckCircle2 size={22} className="text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-900/70 block">
                      Status
                    </span>
                    <p className="text-sm sm:text-base font-bold text-emerald-900">
                      {actionInfo.text}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* PROPERLY EMPHASIZED IMPORTANT POINTS */}
            {highlightedPointsData.length > 0 && (
              <div className="bg-slate-50/70 rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Sparkles size={13} className="text-indigo-600" />
                    Important Points
                  </p>
                  <span className="text-[10px] font-bold text-slate-400 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {highlightedPointsData.length} Key Highlights
                  </span>
                </div>

                <div className="space-y-2.5">
                  {highlightedPointsData.map((point, idx) => (
                    <div
                      key={idx}
                      className="p-3 sm:p-3.5 rounded-xl bg-white border border-slate-200/80 space-y-1.5 shadow-2xs transition hover:border-slate-300"
                    >
                      <div className="flex items-center gap-1.5">
                        {point.tagType === 'mandatory' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                            <AlertTriangle size={11} className="text-rose-600" /> Mandatory Requirement
                          </span>
                        )}
                        {point.tagType === 'schedule' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                            <Clock size={11} className="text-blue-600" /> Test Schedule & Venue
                          </span>
                        )}
                        {point.tagType === 'requirement' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                            <CheckCircle2 size={11} className="text-indigo-600" /> Key Instruction
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
                        {renderEmphasizedText(point.text)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* View Original Notice Document Button */}
            {meta.originalFileUrl && (
              <div className="pt-1">
                <button
                  onClick={() => setShowOriginalPreview(!showOriginalPreview)}
                  className="w-full text-sm font-bold text-blue-600 hover:text-blue-800 bg-blue-50/50 hover:bg-blue-50 border border-blue-100 rounded-xl px-4 py-2.5 flex items-center justify-between group transition shadow-2xs"
                >
                  <span>{showOriginalPreview ? 'Hide Original Notice Document' : 'View Original Notice Document'}</span>
                  <ExternalLink size={15} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform text-blue-600" />
                </button>
              </div>
            )}

          </div>

        </div>

        {/* Embedded Original Document Preview Drawer (Spans full width when toggled) */}
        {showOriginalPreview && meta.originalFileUrl && (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-bold flex items-center gap-1.5 text-slate-700">
                <FileText size={14} className="text-indigo-600" /> Original Source Verification Document
              </span>
              <a
                href={`http://localhost:5000${meta.originalFileUrl}`}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:text-blue-800 font-bold underline inline-flex items-center gap-1"
              >
                <span>Open in new browser tab</span>
                <ExternalLink size={12} />
              </a>
            </div>

            <div className="bg-slate-50 rounded-2xl overflow-hidden border border-slate-200 h-96 lg:h-[450px] flex items-center justify-center p-2 shadow-inner">
              {meta.fileType?.startsWith('image/') || /\.(jpe?g|png|webp|bmp|gif)$/i.test(meta.originalFileUrl || '') ? (
                <img
                  src={`http://localhost:5000${meta.originalFileUrl}`}
                  alt="Original Notice Image"
                  className="max-h-full max-w-full object-contain rounded-xl"
                />
              ) : (
                <iframe
                  src={`http://localhost:5000${meta.originalFileUrl}`}
                  title="Original Notice Document"
                  className="w-full h-full rounded-xl"
                />
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default NoticeSummaryCard;
