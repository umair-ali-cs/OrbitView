// backend/models/User.js
// Compatible with Mongoose 9.x + bcrypt 6.x
// Channel fields are embedded directly in the User document (1-to-1 relationship)

const mongoose = require('mongoose');
const bcrypt   = require('bcrypt');

const userSchema = new mongoose.Schema({

  // ── Auth fields ──────────────────────────────────────────────
  username: {
    type:      String,
    required:  [true, 'Username is required'],
    unique:    true,
    trim:      true,
    minlength: [3,  'Username must be at least 3 characters'],
    maxlength: [50, 'Username cannot exceed 50 characters']
  },
  email: {
    type:      String,
    required:  [true, 'Email is required'],
    unique:    true,
    lowercase: true,
    trim:      true,
    match:     [/.+@.+\..+/, 'Please enter a valid email address']
  },
  password: {
    type:      String,
    required:  [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters']
  },

  // ── Channel fields (populated on channel creation) ───────────
  hasChannel: {
    type:    Boolean,
    default: false
  },
  channelName: {
    type:    String,
    default: '',
    trim:    true,
    maxlength: [100, 'Channel name cannot exceed 100 characters']
  },
  channelDescription: {
    type:    String,
    default: '',
    maxlength: [2000, 'Channel description cannot exceed 2000 characters']
  },
  // Stored as relative path: /uploads/avatars/filename.jpg
  channelAvatar: {
    type:    String,
    default: ''
  },
  // Stored as relative path: /uploads/covers/filename.jpg
  channelCover: {
    type:    String,
    default: ''
  },
  channelCreatedAt: {
    type: Date
  },

  // ── Social / content fields ──────────────────────────────────
  subscribers: {
    type:    Number,
    default: 0
  },
  subscribedTo: [{
    type: mongoose.Schema.Types.ObjectId,
    ref:  'User'
  }],
  videos: [{
    type: mongoose.Schema.Types.ObjectId,
    ref:  'Video'
  }],
  likedVideos: [{
    type: mongoose.Schema.Types.ObjectId,
    ref:  'Video'
  }],
  dislikedVideos: [{
    type: mongoose.Schema.Types.ObjectId,
    ref:  'Video'
  }],
  watchHistory: [{
    video:     { type: mongoose.Schema.Types.ObjectId, ref: 'Video' },
    watchedAt: { type: Date, default: Date.now }
  }],
  savedPlaylists: [{
    type: mongoose.Schema.Types.ObjectId,
    ref:  'Playlist'
  }],

  // ── Timestamps ───────────────────────────────────────────────
  lastActive: {
    type:    Date,
    default: Date.now
  },
  createdAt: {
    type:    Date,
    default: Date.now
  }
});

// ── Hash password before saving ───────────────────────────────
// Mongoose 9 fix: async pre hooks must NOT use next() — Mongoose
// awaits the returned promise automatically. Throw to signal errors.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt    = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// ── Instance methods ──────────────────────────────────────────
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.updateLastActive = async function () {
  this.lastActive = new Date();
  return this.save();
};

module.exports = mongoose.model('User', userSchema);
