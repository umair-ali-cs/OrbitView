const mongoose = require('mongoose');

const userVideoInteractionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  video: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
  type: { type: String, enum: ['like', 'dislike'], required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Ensure one interaction per user per video
userVideoInteractionSchema.index({ user: 1, video: 1 }, { unique: true });

module.exports = mongoose.model('UserVideoInteraction', userVideoInteractionSchema);