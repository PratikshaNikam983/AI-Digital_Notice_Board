const Notice = require('../models/Notice');
const NoticeReadStatus = require('../models/NoticeReadStatus');
const Connection = require('../models/Connection');
const Notification = require('../models/Notification');
const { translateNotice: translateAiNotice } = require('../services/ai/aiService');

// Student gets their notices list
const getStudentNotices = async (req, res) => {
  try {
    const { category, search } = req.query;

    // Find all admins the student is connected with (accepted status)
    const connections = await Connection.find({ studentId: req.user._id, status: 'accepted' });
    const connectedAdminIds = connections.map(c => c.adminId);

    let query = {
      $or: [
        { targetStudents: req.user._id },
        { createdBy: { $in: connectedAdminIds } }
      ]
    };

    if (category) {
      query.category = category;
    }

    if (search) {
      query.title = { $regex: search, $options: 'i' };
    }

    const notices = await Notice.find(query)
      .populate('createdBy', 'name email')
      .sort('-createdAt');

    // Attach read status
    const statuses = await NoticeReadStatus.find({ studentId: req.user._id });
    const statusMap = {};
    statuses.forEach(s => {
      statusMap[s.noticeId.toString()] = s.isRead;
    });

    const enrichedNotices = notices.map(notice => {
      const isRead = statusMap[notice._id.toString()] || false;
      return { ...notice.toObject({ flattenMaps: true }), isRead };
    });

    res.json(enrichedNotices);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Fast single notice fetch
const getNoticeById = async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id).populate('createdBy', 'name email');
    if (!notice) {
      return res.status(404).json({ message: 'Notice not found' });
    }

    const status = await NoticeReadStatus.findOne({ noticeId: notice._id, studentId: req.user._id });
    const isRead = status ? status.isRead : false;

    res.json({ ...notice.toObject({ flattenMaps: true }), isRead });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Student marks notice as read
const markNoticeRead = async (req, res) => {
  try {
    let status = await NoticeReadStatus.findOne({ 
      noticeId: req.params.id, 
      studentId: req.user._id 
    });

    if (status) {
      status.isRead = true;
      status.readAt = Date.now();
      await status.save();
    } else {
      await NoticeReadStatus.create({
        noticeId: req.params.id,
        studentId: req.user._id,
        isRead: true,
        readAt: Date.now()
      });
    }

    // Also mark any notification for this notice as read
    await Notification.updateMany(
      { userId: req.user._id, noticeId: req.params.id, isRead: false },
      { isRead: true }
    );

    res.json({ message: 'Marked as read' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getUpcomingDeadlines = async (req, res) => {
  try {
    const connections = await Connection.find({ studentId: req.user._id, status: 'accepted' });
    const connectedAdminIds = connections.map(c => c.adminId);

    const notices = await Notice.find({
      $or: [
        { targetStudents: req.user._id },
        { createdBy: { $in: connectedAdminIds } }
      ]
    });
    
    // Filter notices that have a future deadline
    const deadlines = notices.filter(n => {
      if (!n.deadline || !n.deadline.date || n.deadline.date === 'Not specified in the notice') return false;
      const deadlineDate = new Date(n.deadline.date);
      return !isNaN(deadlineDate) && deadlineDate > new Date();
    }).map(n => ({
      _id: n._id,
      title: n.title,
      deadline: n.deadline,
    })).sort((a, b) => new Date(a.deadline.date) - new Date(b.deadline.date));

    res.json(deadlines);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// Optimized notice translator with database caching
const translateNotice = async (req, res) => {
  try {
    const { language, contentJson } = req.body;
    const noticeId = req.params.id;

    if (!language) {
      return res.status(400).json({ message: 'Language is required' });
    }

    const { STANDARDIZED_LANG_NAMES } = require('../services/ai/translateService');
    const stdLang = STANDARDIZED_LANG_NAMES[(language || '').toLowerCase().trim()] || language;

    if (stdLang === 'English') {
      if (noticeId) {
        const notice = await Notice.findById(noticeId);
        if (notice) {
          return res.json({
            title: notice.title,
            summary: notice.aiSummary,
            aiSummary: notice.aiSummary,
            importantPoints: notice.importantPoints,
            dates: notice.dates,
            deadline: notice.deadline,
            requiredAction: notice.requiredAction,
            eligibility: notice.eligibility,
            contactInformation: notice.contactInformation,
            links: notice.links
          });
        }
      }
      return res.json(contentJson);
    }

    // 1. Check if translation is already cached in MongoDB (case-insensitive key search)
    let notice = null;
    if (noticeId) {
      notice = await Notice.findById(noticeId);
      if (notice && notice.translations) {
        for (const [key, val] of notice.translations.entries()) {
          if (key.toLowerCase().trim() === stdLang.toLowerCase().trim()) {
            return res.json(val);
          }
        }
      }
    }

    // 2. Resolve content to translate
    let payload = contentJson;
    if (!payload && notice) {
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

    if (!payload) {
      return res.status(400).json({ message: 'Content to translate is required' });
    }

    // 3. Perform fast translation
    const translated = await translateAiNotice(payload, stdLang);

    // 4. Persist to MongoDB so all future requests take <5ms
    if (noticeId && translated && notice) {
      if (!notice.translations) notice.translations = new Map();
      notice.translations.set(stdLang, translated);
      notice.save().catch(err => console.warn('Notice translation cache save failed:', err.message));
    }

    res.json(translated);
  } catch (error) {
    console.error('Translation endpoint error:', error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getStudentNotices,
  getNoticeById,
  markNoticeRead,
  getUpcomingDeadlines,
  translateNotice
};
