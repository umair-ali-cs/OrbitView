const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');
const UserVideoInteraction = require('../models/UserVideoInteraction');
const Video = require('../models/Video');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// reuse same storage config as channel.js
const storage = multer.diskStorage({
  destination(req, file, cb) {
    const folder = file.fieldname === 'avatar' ? 'uploads/avatars' : 'uploads/covers';
    fs.mkdirSync(path.join(__dirname, '..', folder), { recursive: true });
    cb(null, path.join(__dirname, '..', folder));
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${req.userId}-${file.fieldname}-${Date.now()}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

function deleteFile(relativePath) {
  if (!relativePath) return;
  const full = path.join(__dirname, '..', relativePath.replace(/^\//, ''));
  fs.unlink(full, () => { });
}


// GET /api/user/history – get current user's watch history (most recent first)
router.get('/history', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate({
        path: 'watchHistory.video',
        populate: {
          path: 'owner',
          select: 'username channelName channelAvatar subscribers'
        }
      })
      .select('watchHistory');

    if (!user) return res.status(404).json({ message: 'User not found.' });

    // Transform to a flat array with watchedAt timestamp
    const history = user.watchHistory
      .filter(entry => entry.video !== null) // in case a video was deleted
      .map(entry => ({
        ...entry.video.toObject(),
        watchedAt: entry.watchedAt
      }));

    res.json({ history });
  } catch (err) {
    console.error('Watch history error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/user/liked – get current user's liked videos
router.get('/liked', auth, async (req, res) => {
  try {
    const interactions = await UserVideoInteraction.find({
      user: req.userId,
      type: 'like'
    }).populate({
      path: 'video',
      populate: {
        path: 'owner',
        select: 'username channelName channelAvatar subscribers'
      }
    });

    const likedVideos = interactions
      .filter(i => i.video !== null)
      .map(i => i.video);

    res.json({ likedVideos });
  } catch (err) {
    console.error('Liked videos error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/user/subscriptions/feed – get videos from subscribed channels
router.get('/subscriptions/feed', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('subscribedTo');
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const subscribedChannelIds = user.subscribedTo;

    if (subscribedChannelIds.length === 0) {
      return res.json({ videos: [] });
    }

    const videos = await Video.find({
      owner: { $in: subscribedChannelIds },
      visibility: 'public'
    })
      .populate('owner', 'username channelName channelAvatar subscribers')
      .sort({ uploadDate: -1 })
      .limit(50);

    res.json({ videos });
  } catch (err) {
    console.error('Subscriptions feed error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// GET /api/user/settings – get current user settings (profile + channel)
router.get('/settings', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({
      username: user.username,
      email: user.email,
      channelName: user.channelName,
      channelDescription: user.channelDescription,
      channelAvatar: user.channelAvatar,
      channelCover: user.channelCover,
      hasChannel: user.hasChannel
    });
  } catch (err) {
    console.error('Get settings error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// PUT /api/user/settings/profile – update channel info and avatar/cover
router.put('/settings/profile', auth, upload.fields([
  { name: 'avatar', maxCount: 1 },
  { name: 'cover', maxCount: 1 }
]), async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    if (req.body.channelName !== undefined) user.channelName = req.body.channelName.trim();
    if (req.body.channelDescription !== undefined) user.channelDescription = req.body.channelDescription.trim();

    if (req.files?.avatar?.[0]) {
      // delete old avatar if exists
      if (user.channelAvatar) deleteFile(user.channelAvatar);
      user.channelAvatar = `/uploads/avatars/${req.files.avatar[0].filename}`;
    }
    if (req.files?.cover?.[0]) {
      if (user.channelCover) deleteFile(user.channelCover);
      user.channelCover = `/uploads/covers/${req.files.cover[0].filename}`;
    }

    await user.save();
    res.json({
      message: 'Profile updated successfully', channel: {
        channelName: user.channelName,
        channelDescription: user.channelDescription,
        channelAvatar: user.channelAvatar,
        channelCover: user.channelCover
      }
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// PUT /api/user/settings/password – change password
router.put('/settings/password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new password are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) return res.status(401).json({ message: 'Current password is incorrect.' });

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    console.error('Password change error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});


module.exports = router;