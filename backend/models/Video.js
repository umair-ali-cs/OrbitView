// backend/models/Video.js

const mongoose = require('mongoose');

const videoSchema = new mongoose.Schema({
  title: {
    type:      String,
    required:  true,
    trim:      true,
    maxlength: 100
  },
  description: {
    type:    String,
    default: '',
    maxlength: 5000
  },
  videoUrl: {
    type:     String,
    required: true    // relative path: /uploads/videos/filename.mp4
  },
  thumbnailUrl: {
    type:    String,
    default: ''       // relative path: /uploads/thumbnails/filename.jpg
  },
  duration: {
    type:    Number,  // seconds (from ffprobe)
    default: 0
  },
  views: {
    type:    Number,
    default: 0
  },
  likes: {
    type:    Number,
    default: 0
  },
  dislikes: {
    type:    Number,
    default: 0
  },
  owner: {
    type:     mongoose.Schema.Types.ObjectId,
    ref:      'User',
    required: true
  },
  comments: [{
    type: mongoose.Schema.Types.ObjectId,
    ref:  'Comment'
  }],
  tags: [{
    type: String,
    trim: true
  }],
  category: {
    type: String,
    enum: ['Music', 'Gaming', 'News', 'Education', 'Entertainment', 'Sports', 'Tech', 'Other'],
    default: 'Other'
  },
  visibility: {
    type:    String,
    enum:    ['public', 'unlisted', 'private'],
    default: 'public'
  },
  // Shorts flag — true when video ≤ 60 seconds and uploaded as a Short
  isShort: {
    type:    Boolean,
    default: false
  },
  uploadDate: {
    type:    Date,
    default: Date.now
  },
  lastUpdated: {
    type:    Date,
    default: Date.now
  }
});

// Keep lastUpdated in sync
videoSchema.pre('save', function () {
  if (!this.isNew) this.lastUpdated = new Date();
});

module.exports = mongoose.model('Video', videoSchema);
