process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
/**
 * High-Speed Multilingual Translation Engine
 * Translates structured notice JSON into Marathi, Hindi, Gujarati, Tamil, Telugu, etc.
 * Features:
 * 1. In-memory LRU-style cache for sub-millisecond repeated lookups.
 * 2. Robust POST-based request mechanism without URI length limitations.
 * 3. Delimiter batching with parallel fallback for uncached strings.
 * 4. Fallback to Gemini AI translation if external service is unreachable or rate-limited.
 * 5. Preserves deadlines, dates, numbers, URLs, and keys untouched.
 */

const LANG_CODE_MAP = {
  marathi: 'mr',
  mr: 'mr',
  hindi: 'hi',
  hi: 'hi',
  gujarati: 'gu',
  gu: 'gu',
  tamil: 'ta',
  ta: 'ta',
  telugu: 'te',
  te: 'te',
  kannada: 'kn',
  kn: 'kn',
  bengali: 'bn',
  bn: 'bn',
  punjabi: 'pa',
  pa: 'pa',
  malayalam: 'ml',
  ml: 'ml',
  urdu: 'ur',
  ur: 'ur',
  odia: 'or',
  or: 'or',
  assamese: 'as',
  as: 'as',
  english: 'en',
  en: 'en'
};

const STANDARDIZED_LANG_NAMES = {
  marathi: 'Marathi',
  mr: 'Marathi',
  hindi: 'Hindi',
  hi: 'Hindi',
  gujarati: 'Gujarati',
  gu: 'Gujarati',
  tamil: 'Tamil',
  ta: 'Tamil',
  telugu: 'Telugu',
  te: 'Telugu',
  kannada: 'Kannada',
  kn: 'Kannada',
  bengali: 'Bengali',
  bn: 'Bengali',
  punjabi: 'Punjabi',
  pa: 'Punjabi',
  malayalam: 'Malayalam',
  ml: 'Malayalam',
  urdu: 'Urdu',
  ur: 'Urdu',
  odia: 'Odia',
  or: 'Odia',
  assamese: 'Assamese',
  as: 'Assamese',
  english: 'English',
  en: 'English'
};

// Global in-memory translation cache (Key: `${langCode}:::${text}`)
const translationMemoryCache = new Map();
const MAX_CACHE_SIZE = 5000;

const getCacheKey = (langCode, text) => `${langCode}:::${(text || '').trim()}`;

const setCache = (langCode, text, translated) => {
  if (!text || !translated) return;
  if (translationMemoryCache.size > MAX_CACHE_SIZE) {
    const firstKey = translationMemoryCache.keys().next().value;
    translationMemoryCache.delete(firstKey);
  }
  translationMemoryCache.set(getCacheKey(langCode, text), translated);
};

const translateRawText = async (text, targetLangCode) => {
  if (!text || typeof text !== 'string' || text.trim() === '') return text;
  if (targetLangCode === 'en') return text;

  const cacheKey = getCacheKey(targetLangCode, text);
  if (translationMemoryCache.has(cacheKey)) {
    return translationMemoryCache.get(cacheKey);
  }

  // 1. Try POST to Google Translate single API (avoids URL length limits)
  try {
    const postUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLangCode}&dt=t`;
    const res = await fetch(postUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
      },
      body: 'q=' + encodeURIComponent(text)
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const translated = data[0].map(s => (s && s[0]) ? s[0] : '').join('').trim();
        if (translated && translated.toLowerCase() !== text.toLowerCase()) {
          setCache(targetLangCode, text, translated);
          return translated;
        }
      }
    }
  } catch (postErr) {
    // Continue to GET fallback
  }

  // 2. Fallback to GET
  try {
    const getUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLangCode}&dt=t&q=${encodeURIComponent(text.slice(0, 1800))}`;
    const res = await fetch(getUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const translated = data[0].map(s => (s && s[0]) ? s[0] : '').join('').trim();
        if (translated && translated.toLowerCase() !== text.toLowerCase()) {
          setCache(targetLangCode, text, translated);
          return translated;
        }
      }
    }
  } catch (getErr) {
    // Both failed or rate limited
  }

  return null;
};

/**
 * Translates an array of strings in ONE single network request using delimiter batching,
 * with parallel fallback for uncached items.
 */
const translateMultipleStrings = async (stringsList, targetLangCode) => {
  if (!Array.isArray(stringsList) || stringsList.length === 0) return [];
  if (targetLangCode === 'en') return stringsList;

  // 1. Identify which items are already cached
  const results = new Array(stringsList.length);
  const uncachedIndices = [];
  const uncachedTexts = [];

  for (let i = 0; i < stringsList.length; i++) {
    const original = stringsList[i];
    if (!original || typeof original !== 'string' || original.trim() === '') {
      results[i] = original;
      continue;
    }
    const cacheKey = getCacheKey(targetLangCode, original);
    if (translationMemoryCache.has(cacheKey)) {
      results[i] = translationMemoryCache.get(cacheKey);
    } else {
      uncachedIndices.push(i);
      uncachedTexts.push(original);
    }
  }

  // If all were cached, return immediately in 0ms!
  if (uncachedTexts.length === 0) {
    return results;
  }

  // 2. Batch uncached items into single request using delimiter
  const DELIM = ' ||| ';
  const combined = uncachedTexts.join(DELIM);

  try {
    const translatedCombined = await translateRawText(combined, targetLangCode);
    const splitParts = translatedCombined.split(/\s*\|\|\|\s*/);

    if (splitParts.length === uncachedTexts.length) {
      for (let j = 0; j < uncachedTexts.length; j++) {
        const translatedItem = splitParts[j].trim();
        const origIdx = uncachedIndices[j];
        results[origIdx] = translatedItem;
        setCache(targetLangCode, uncachedTexts[j], translatedItem);
      }
      return results;
    }
  } catch (err) {
    console.warn('Batch translation delimiter mismatch, falling back to parallel single items:', err.message);
  }

  // 3. Fallback: translate remaining uncached items in parallel
  const translations = await Promise.all(
    uncachedTexts.map(text => translateRawText(text, targetLangCode))
  );

  for (let k = 0; k < uncachedTexts.length; k++) {
    const origIdx = uncachedIndices[k];
    const trans = translations[k] || uncachedTexts[k];
    results[origIdx] = trans;
    setCache(targetLangCode, uncachedTexts[k], trans);
  }

  return results;
};

const translateNoticeContent = async (contentJson, targetLanguage) => {
  if (!contentJson || typeof contentJson !== 'object') return contentJson;

  const langKey = (targetLanguage || '').toLowerCase().trim();
  const langCode = LANG_CODE_MAP[langKey] || 'en';

  if (langCode === 'en') {
    return contentJson;
  }

  try {
    const translated = { ...contentJson };

    // Collect all translatable fields into a single list
    const fieldsToTranslate = [];
    const mapping = [];

    // Title
    if (contentJson.title) {
      fieldsToTranslate.push(contentJson.title);
      mapping.push({ type: 'title' });
    }

    // Summary
    const summaryVal = contentJson.summary || contentJson.aiSummary;
    if (summaryVal) {
      fieldsToTranslate.push(summaryVal);
      mapping.push({ type: 'summary' });
    }

    // Required Action
    if (contentJson.requiredAction && contentJson.requiredAction !== 'Not specified in the notice') {
      fieldsToTranslate.push(contentJson.requiredAction);
      mapping.push({ type: 'requiredAction' });
    }

    // Eligibility
    if (contentJson.eligibility && contentJson.eligibility !== 'Not specified in the notice') {
      fieldsToTranslate.push(contentJson.eligibility);
      mapping.push({ type: 'eligibility' });
    }

    // Important Points
    const points = Array.isArray(contentJson.importantPoints) ? contentJson.importantPoints : [];
    points.forEach((pt, idx) => {
      if (pt && typeof pt === 'string') {
        fieldsToTranslate.push(pt);
        mapping.push({ type: 'importantPoint', index: idx });
      }
    });

    // Date Labels
    const dates = Array.isArray(contentJson.dates) ? contentJson.dates : [];
    dates.forEach((d, idx) => {
      if (d && d.label) {
        fieldsToTranslate.push(d.label);
        mapping.push({ type: 'dateLabel', index: idx });
      }
    });

    // Translate ALL strings at once!
    let translatedStrings = null;
    try {
      translatedStrings = await translateMultipleStrings(fieldsToTranslate, langCode);
    } catch (e) {
      translatedStrings = null;
    }

    const hasValidGoogle = Array.isArray(translatedStrings) &&
      translatedStrings.length === fieldsToTranslate.length &&
      translatedStrings.some((val, idx) => val && val.trim() !== '' && val.toLowerCase() !== fieldsToTranslate[idx].toLowerCase());

    if (!hasValidGoogle) {
      console.log(`Google translate unavailable or rate-limited for ${targetLanguage}. Engaging Gemini AI translation engine...`);
      const { translateContent } = require('./geminiService');
      const geminiRes = await translateContent(contentJson, targetLanguage);
      if (geminiRes && (geminiRes.title || geminiRes.summary)) {
        return JSON.parse(JSON.stringify(geminiRes));
      }
    }

    // Map translated strings back into pure plain JavaScript objects (no Mongoose subdocuments/circular structures)
    const newPoints = points.map((p, i) => (typeof p === 'string' ? p : String(p || '')));
    const newDates = dates.map(d => ({
      label: typeof d?.label === 'string' ? d.label : '',
      date: typeof d?.date === 'string' ? d.date : ''
    }));

    mapping.forEach((mapItem, idx) => {
      const val = (translatedStrings && translatedStrings[idx]) || fieldsToTranslate[idx];
      if (mapItem.type === 'title') {
        translated.title = val;
      } else if (mapItem.type === 'summary') {
        translated.summary = val;
        translated.aiSummary = val;
      } else if (mapItem.type === 'requiredAction') {
        translated.requiredAction = val;
      } else if (mapItem.type === 'eligibility') {
        translated.eligibility = val;
      } else if (mapItem.type === 'importantPoint') {
        newPoints[mapItem.index] = val;
      } else if (mapItem.type === 'dateLabel') {
        if (newDates[mapItem.index]) {
          newDates[mapItem.index].label = val;
        }
      }
    });

    translated.importantPoints = newPoints;
    translated.dates = newDates;

    // Ensure deadline is a clean object
    if (contentJson.deadline && typeof contentJson.deadline === 'object') {
      translated.deadline = {
        date: typeof contentJson.deadline.date === 'string' ? contentJson.deadline.date : '',
        time: typeof contentJson.deadline.time === 'string' ? contentJson.deadline.time : ''
      };
    }

    // Ensure both summary and aiSummary are populated
    if (translated.summary && !translated.aiSummary) {
      translated.aiSummary = translated.summary;
    } else if (translated.aiSummary && !translated.summary) {
      translated.summary = translated.aiSummary;
    }

    return JSON.parse(JSON.stringify(translated));
  } catch (error) {
    console.error('Unified translation error, trying Gemini fallback:', error.message);
    try {
      const { translateContent } = require('./geminiService');
      const geminiRes = await translateContent(contentJson, targetLanguage);
      if (geminiRes && (geminiRes.title || geminiRes.summary)) {
        return JSON.parse(JSON.stringify(geminiRes));
      }
    } catch (geminiErr) {
      console.warn('Gemini translation fallback error:', geminiErr.message);
    }
    return contentJson;
  }
};

module.exports = {
  translateNoticeContent,
  LANG_CODE_MAP,
  STANDARDIZED_LANG_NAMES,
  translationMemoryCache
};
