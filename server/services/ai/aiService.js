const crypto = require('crypto');
const fs = require('fs');
const geminiService = require('./geminiService');
const openAIService = require('./openAIService');
const { extractWithFallback } = require('./fallbackService');
const { translateNoticeContent } = require('./translateService');

// In-memory summary cache to prevent redundant re-analysis of identical notices
const summaryMemoryCache = new Map();
const MAX_CACHE_ENTRIES = 500;

const getTextHash = (text) => {
  return crypto.createHash('sha256').update((text || '').trim()).digest('hex');
};

const analyzeNotice = async (text, fileContext = {}) => {
  const safeText = typeof text === 'string' ? text : '';
  const cacheKey = getTextHash(safeText + (fileContext.filePath || ''));

  if (summaryMemoryCache.has(cacheKey)) {
    console.log('Returning notice summary from in-memory cache (<1ms)');
    return summaryMemoryCache.get(cacheKey);
  }

  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  let result = null;

  try {
    if (provider === 'gemini') {
      // 1. If physical file is an image, use multimodal vision directly (reads Marathi, Hindi, English with high precision)
      if (fileContext.filePath && fileContext.mimeType && (fileContext.mimeType.startsWith('image/') || /\.(jpe?g|png|webp|bmp|gif)$/i.test(fileContext.filePath))) {
        try {
          console.log('Attempting high-precision Gemini multimodal vision analysis for image notice...');
          result = await geminiService.generateSummaryFromMedia(fileContext.filePath, fileContext.mimeType || 'image/jpeg');
        } catch (mediaErr) {
          console.warn(`Image vision failed (${mediaErr.message}), falling back to text...`);
        }
      }

      // 2. If physical file is a PDF:
      if (!result && fileContext.filePath && fileContext.mimeType === 'application/pdf') {
        const wordCount = safeText.split(/\s+/).filter(w => w.length > 2).length;
        // If direct readable text is rich (>= 30 words), try text analysis first
        if (wordCount >= 30) {
          try {
            console.log('Direct text detected in PDF. Running Gemini text-based analysis...');
            result = await geminiService.generateSummary(safeText);
          } catch (textErr) {
            console.warn(`Direct PDF text analysis failed (${textErr.message}), will try screenshot vision...`);
          }
        }

        // If scanned/image PDF or if text analysis didn't succeed, render page screenshot for Gemini Vision
        if (!result) {
          try {
            console.log('Rendering scanned PDF page screenshot for Gemini vision analysis...');
            const { PDFParse } = require('pdf-parse');
            const pdfBuffer = fs.readFileSync(fileContext.filePath);
            const parser = new PDFParse({ data: pdfBuffer });
            try {
              const screenshots = await parser.getScreenshot({ scale: 2.0 });
              if (screenshots?.pages?.[0]?.data) {
                const pageImageBuffer = Buffer.from(screenshots.pages[0].data);
                result = await geminiService.generateSummaryFromMedia(pageImageBuffer, 'image/png');
              }
            } finally {
              await parser.destroy();
            }
          } catch (pdfVisionErr) {
            console.warn(`PDF screenshot vision failed (${pdfVisionErr.message}), falling back...`);
          }
        }
      }

      // 3. Fall back to Gemini text-based analysis if still no result
      if (!result && safeText && safeText.trim().length > 10) {
        result = await geminiService.generateSummary(safeText);
      }
    } else if (provider === 'openai' && safeText) {
      result = await openAIService.generateSummary(safeText);
    }
  } catch (error) {
    console.warn(`Primary AI provider (${provider}) unavailable: ${error.message}`);
    console.log('Engaging Universal Intelligent Notice Extractor...');
  }

  // 4. Guaranteed zero-failure local extractor if AI call failed, timed out, or network blocked
  if (!result || !result.title || !result.summary) {
    result = extractWithFallback(safeText);
  }

  // Ensure all keys conform strictly to client contract
  result = {
    title: result.title || 'Official College Notice',
    summary: result.summary || 'Summary not available.',
    importantPoints: Array.isArray(result.importantPoints) && result.importantPoints.length > 0 ? result.importantPoints.slice(0, 4) : ['Please review the uploaded notice for full details.'],
    dates: Array.isArray(result.dates) ? result.dates : [],
    deadline: result.deadline && typeof result.deadline === 'object' ? result.deadline : { date: 'Not specified in the notice', time: 'Not specified in the notice' },
    requiredAction: result.requiredAction || 'Please review the uploaded notice instructions.',
    eligibility: result.eligibility || 'All Enrolled Students',
    contactInformation: Array.isArray(result.contactInformation) ? result.contactInformation : [],
    links: Array.isArray(result.links) ? result.links : []
  };

  // Cache result
  if (summaryMemoryCache.size > MAX_CACHE_ENTRIES) {
    const firstKey = summaryMemoryCache.keys().next().value;
    summaryMemoryCache.delete(firstKey);
  }
  summaryMemoryCache.set(cacheKey, result);

  return result;
};

/**
 * High-Speed Multilingual Notice Translator
 */
const translateNotice = async (contentJson, targetLanguage) => {
  if (!contentJson || typeof contentJson !== 'object') return contentJson;

  const targetLangLower = (targetLanguage || '').toLowerCase().trim();
  if (targetLangLower === 'english' || targetLangLower === 'en') {
    return contentJson;
  }

  return await translateNoticeContent(contentJson, targetLanguage);
};

module.exports = { analyzeNotice, translateNotice };
