const mongoose = require('mongoose');

const noticeSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    required: true,
  },
  originalFileUrl: {
    type: String, // path to the uploaded file
    required: true,
  },
  fileType: {
    type: String, // pdf, image
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  targetStudents: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  aiSummary: {
    type: String,
  },
  importantPoints: [{
    type: String,
  }],
  dates: [{
    label: String,
    date: String,
  }],
  deadline: {
    date: String,
    time: String,
  },
  requiredAction: {
    type: String,
  },
  eligibility: {
    type: String,
  },
  contactInformation: [{
    type: String,
  }],
  links: [{
    type: String,
  }],
  studentsReachedCount: {
    type: Number,
    default: 0,
  },
  translations: {
    type: Map,
    of: Object,
    default: {}
  }
}, { timestamps: true });

const Notice = mongoose.model('Notice', noticeSchema);
module.exports = Notice;
