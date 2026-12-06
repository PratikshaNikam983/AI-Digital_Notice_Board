const express = require('express');
const router = express.Router();
const { createNotice, getAdminNotices, getNoticeStats } = require('../controllers/noticeController');
const { translateNotice } = require('../controllers/studentController');
const { protect, admin } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/', protect, admin, upload.single('file'), createNotice);
router.get('/', protect, admin, getAdminNotices);
router.get('/:id/stats', protect, admin, getNoticeStats);
router.post('/:id/translate', protect, translateNotice);

module.exports = router;

