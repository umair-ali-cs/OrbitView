// backend/models/Comment.js

const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  text: {
    type:      String,
    required:  [true, 'Comment text is required'],
    trim:      true,
    maxlength: [1000, 'Comment cannot exceed 1000 characters']
  },
  author: {
    type:     mongoose.Schema.Types.ObjectId,
    ref:      'User',
    required: true
  },
  video: {
    type:     mongoose.Schema.Types.ObjectId,
    ref:      'Video',
    required: true
  },
  likes: {
    type:    Number,
    default: 0
  },
  createdAt: {
    type:    Date,
    default: Date.now
  },
  updatedAt: {
    type:    Date,
    default: Date.now
  }
});

// Keep updatedAt in sync
commentSchema.pre('save', function () {
  if (!this.isNew) this.updatedAt = new Date();
});

module.exports = mongoose.model('Comment', commentSchema);
