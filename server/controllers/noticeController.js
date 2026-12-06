const Notice = require('../models/Notice');
const NoticeReadStatus = require('../models/NoticeReadStatus');
const Notification = require('../models/Notification');
const Connection = require('../models/Connection');
const { extractTextFromFile } = require('../services/file/fileService');
const { analyzeNotice } = require('../services/ai/aiService');

// Admin publishes a notice
const createNotice = async (req, res) => {
  try {
    const { title, category, targetStudentsStr } = req.body;
    let targetStudents = [];
    if (targetStudentsStr) {
      targetStudents = JSON.parse(targetStudentsStr);
    }
    
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const originalFileUrl = `/uploads/${req.file.filename}`;
    const fileType = req.file.mimetype;

    // 1. Extract text
    const text = await extractTextFromFile(req.file.path, fileType);
    
    // 2. AI Analysis
    const aiResult = await analyzeNotice(text, { filePath: req.file.path, mimeType: fileType });

    // 3. Determine target students (if empty, all accepted connections)
    if (targetStudents.length === 0) {
      const connections = await Connection.find({ adminId: req.user._id, status: 'accepted' });
      targetStudents = connections.map(c => c.studentId);
    }

    // 4. Pre-warm primary regional translations (Marathi, Hindi, Gujarati) immediately
    const translations = new Map();
    try {
      const cleanContent = {
        title: title || aiResult.title,
        summary: aiResult.summary,
        importantPoints: aiResult.importantPoints ? [...aiResult.importantPoints] : [],
        dates: (aiResult.dates || []).map(d => ({ label: d.label, date: d.date })),
        deadline: aiResult.deadline ? { date: aiResult.deadline.date, time: aiResult.deadline.time } : {},
        requiredAction: aiResult.requiredAction,
        eligibility: aiResult.eligibility,
        contactInformation: aiResult.contactInformation ? [...aiResult.contactInformation] : [],
        links: aiResult.links ? [...aiResult.links] : []
      };

      const { translateNoticeContent } = require('../services/ai/translateService');
      const [mr, hi, gu] = await Promise.all([
        translateNoticeContent(cleanContent, 'Marathi'),
        translateNoticeContent(cleanContent, 'Hindi'),
        translateNoticeContent(cleanContent, 'Gujarati')
      ]);

      if (mr && (mr.summary || mr.title)) translations.set('Marathi', mr);
      if (hi && (hi.summary || hi.title)) translations.set('Hindi', hi);
      if (gu && (gu.summary || gu.title)) translations.set('Gujarati', gu);
    } catch (transErr) {
      console.warn('Initial notice translation error:', transErr.message);
    }

    // 5. Save Notice with translations pre-populated
    const notice = await Notice.create({
      title: title || aiResult.title,
      category: category || 'General',
      originalFileUrl,
      fileType,
      createdBy: req.user._id,
      targetStudents,
      aiSummary: aiResult.summary,
      importantPoints: aiResult.importantPoints,
      dates: aiResult.dates,
      deadline: aiResult.deadline,
      requiredAction: aiResult.requiredAction,
      eligibility: aiResult.eligibility,
      contactInformation: aiResult.contactInformation,
      links: aiResult.links,
      studentsReachedCount: targetStudents.length,
      translations
    });

    // 6. Create initial unread status & notifications for students
    const statusDocs = targetStudents.map(studentId => ({
      noticeId: notice._id,
      studentId,
      isRead: false
    }));
    if (statusDocs.length > 0) {
      await NoticeReadStatus.insertMany(statusDocs);
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    const dateStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const teacherName = req.user.name || 'Your teacher';

    const notificationDocs = targetStudents.map(studentId => ({
      userId: studentId,
      senderId: req.user._id,
      teacherName: teacherName,
      noticeId: notice._id,
      noticeTitle: notice.title,
      publishedTime: `${timeStr}, ${dateStr}`,
      message: `Your teacher ${teacherName} published a notice "${notice.title}" at ${timeStr}`
    }));
    if (notificationDocs.length > 0) {
      await Notification.insertMany(notificationDocs);
    }

    res.status(201).json(notice.toObject ? notice.toObject({ flattenMaps: true }) : notice);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Error creating notice' });
  }
};

// Admin gets all their published notices
const getAdminNotices = async (req, res) => {
  try {
    const notices = await Notice.find({ createdBy: req.user._id }).sort('-createdAt');
    res.json(notices.map(n => n.toObject({ flattenMaps: true })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin views notice stats
const getNoticeStats = async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id);
    if (!notice || notice.createdBy.toString() !== req.user._id.toString()) {
      return res.status(404).json({ message: 'Notice not found' });
    }

    const statuses = await NoticeReadStatus.find({ noticeId: notice._id });
    const read = statuses.filter(s => s.isRead).length;
    const unread = statuses.length - read;

    res.json({
      notice: notice.toObject({ flattenMaps: true }),
      stats: {
        totalReached: notice.studentsReachedCount,
        read,
        unread
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { createNotice, getAdminNotices, getNoticeStats };
