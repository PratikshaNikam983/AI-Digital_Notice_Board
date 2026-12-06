const PersonalUpload = require('../models/PersonalUpload');
const Notice = require('../models/Notice');
const { extractTextFromFile } = require('../services/file/fileService');
const { analyzeNotice, translateNotice } = require('../services/ai/aiService');
const { translateNoticeContent, STANDARDIZED_LANG_NAMES } = require('../services/ai/translateService');

const summarizePersonal = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const originalFileUrl = `/uploads/${req.file.filename}`;
    const fileType = req.file.mimetype;

    const text = await extractTextFromFile(req.file.path, fileType);
    const aiResult = await analyzeNotice(text, { filePath: req.file.path, mimeType: fileType });

    // Pre-warm primary regional translations (Marathi, Hindi, Gujarati) immediately
    const translations = new Map();
    try {
      const cleanContent = JSON.parse(JSON.stringify(aiResult));
      const [mr, hi, gu] = await Promise.all([
        translateNoticeContent(cleanContent, 'Marathi'),
        translateNoticeContent(cleanContent, 'Hindi'),
        translateNoticeContent(cleanContent, 'Gujarati')
      ]);
      if (mr && (mr.summary || mr.title)) translations.set('Marathi', mr);
      if (hi && (hi.summary || hi.title)) translations.set('Hindi', hi);
      if (gu && (gu.summary || gu.title)) translations.set('Gujarati', gu);
    } catch (bgErr) {
      console.warn('Initial personal translation error:', bgErr.message);
    }

    const upload = await PersonalUpload.create({
      studentId: req.user._id,
      originalFileUrl,
      fileType,
      aiSummary: aiResult,
      translations
    });

    res.status(201).json(upload.toObject ? upload.toObject({ flattenMaps: true }) : upload);
  } catch (error) {
    console.error('Personal summarize error:', error);
    res.status(500).json({ message: error.message || 'Error processing file' });
  }
};

const getPersonalHistory = async (req, res) => {
  try {
    const uploads = await PersonalUpload.find({ studentId: req.user._id }).sort('-createdAt');
    res.json(uploads.map(u => u.toObject({ flattenMaps: true })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const translatePersonal = async (req, res) => {
  try {
    const { language, contentJson, uploadId } = req.body;
    if (!language) {
      return res.status(400).json({ message: 'Language is required' });
    }

    const stdLang = STANDARDIZED_LANG_NAMES[(language || '').toLowerCase().trim()] || language;

    if (stdLang === 'English') {
      if (uploadId) {
        const upload = await PersonalUpload.findById(uploadId);
        if (upload && upload.aiSummary) return res.json(upload.aiSummary);
      }
      return res.json(contentJson);
    }

    // 1. Check database cache if uploadId provided (case-insensitive)
    if (uploadId) {
      try {
        const upload = await PersonalUpload.findById(uploadId);
        if (upload && upload.translations) {
          for (const [key, val] of upload.translations.entries()) {
            if (key.toLowerCase().trim() === stdLang.toLowerCase().trim()) {
              return res.json(val);
            }
          }
        }
      } catch (e) {}

      try {
        const notice = await Notice.findById(uploadId);
        if (notice && notice.translations) {
          for (const [key, val] of notice.translations.entries()) {
            if (key.toLowerCase().trim() === stdLang.toLowerCase().trim()) {
              return res.json(val);
            }
          }
        }
      } catch (e) {}
    }

    // 2. Resolve payload to translate
    let payload = contentJson;
    if (!payload && uploadId) {
      const upload = await PersonalUpload.findById(uploadId);
      if (upload && upload.aiSummary) {
        payload = upload.aiSummary;
      } else {
        const notice = await Notice.findById(uploadId);
        if (notice) {
          payload = {
            title: notice.title,
            summary: notice.aiSummary,
            importantPoints: notice.importantPoints ? [...notice.importantPoints] : [],
            dates: (notice.dates || []).map(d => ({ label: d.label, date: d.date })),
            deadline: notice.deadline ? { date: notice.deadline.date, time: notice.deadline.time } : {},
            requiredAction: notice.requiredAction,
            eligibility: notice.eligibility,
            contactInformation: notice.contactInformation ? [...notice.contactInformation] : [],
            links: notice.links ? [...notice.links] : []
          };
        }
      }
    }

    if (!payload) {
      return res.status(400).json({ message: 'Content to translate is required' });
    }

    // 3. Perform fast translation
    const translated = await translateNotice(payload, stdLang);

    // 4. Persist to DB asynchronously
    if (uploadId && translated) {
      PersonalUpload.findById(uploadId).then(upload => {
        if (upload) {
          if (!upload.translations) upload.translations = new Map();
          upload.translations.set(stdLang, translated);
          return upload.save();
        }
        return Notice.findById(uploadId).then(notice => {
          if (notice) {
            if (!notice.translations) notice.translations = new Map();
            notice.translations.set(stdLang, translated);
            return notice.save();
          }
        });
      }).catch(err => console.warn('Cache save notice/upload warning:', err.message));
    }

    res.json(translated);
  } catch (error) {
    console.error('Personal translation error:', error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = { summarizePersonal, getPersonalHistory, translatePersonal };
