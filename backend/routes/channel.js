// backend/routes/channel.js

const express = require('express');
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const User    = require('../models/User');
const auth    = require('../middleware/auth');
const router  = express.Router();

// ── Multer storage for channel images ────────────────────────
const storage = multer.diskStorage({
  destination(req, file, cb) {
    const folder = file.fieldname === 'avatar'
      ? path.join(__dirname, '../uploads/avatars')
      : path.join(__dirname, '../uploads/covers');
    fs.mkdirSync(folder, { recursive: true });
    cb(null, folder);
  },
  filename(req, file, cb) {
    const ext  = path.extname(file.originalname).toLowerCase();
    const name = `${req.userId}-${file.fieldname}-${Date.now()}${ext}`;
    cb(null, name);
  }
});

function imageFilter(req, file, cb) {
  const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed (jpg, jpeg, png, gif, webp)'), false);
  }
}

const upload = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5 MB per image
});

// ── Helper: delete old file if it exists ─────────────────────
function deleteFile(relativePath) {
  if (!relativePath) return;
  const full = path.join(__dirname, '..', relativePath.replace(/^\//, ''));
  fs.unlink(full, () => {}); // silent fail
}

// ── POST /api/channel/create ─────────────────────────────────
router.post(
  '/create',
  auth,
  upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'cover', maxCount: 1 }]),
  async (req, res) => {
    try {
      const user = await User.findById(req.userId);
      if (!user) return res.status(404).json({ message: 'User not found.' });

      if (user.hasChannel) {
        return res.status(400).json({ message: 'You already have a channel.' });
      }

      const { channelName, channelDescription } = req.body;
      if (!channelName || !channelName.trim()) {
        return res.status(400).json({ message: 'Channel name is required.' });
      }

      user.hasChannel          = true;
      user.channelName         = channelName.trim();
      user.channelDescription  = (channelDescription || '').trim();
      user.channelCreatedAt    = new Date();

      if (req.files?.avatar?.[0]) {
        user.channelAvatar = `/uploads/avatars/${req.files.avatar[0].filename}`;
      }
      if (req.files?.cover?.[0]) {
        user.channelCover = `/uploads/covers/${req.files.cover[0].filename}`;
      }

      await user.save();

      res.status(201).json({
        message: 'Channel created successfully.',
        channel: buildChannelPayload(user)
      });
    } catch (err) {
      console.error('Channel create error:', err);
      res.status(500).json({ message: 'Server error while creating channel.' });
    }
  }
);

// ── GET /api/channel/my ───────────────────────────────────────
router.get('/my', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found.' });

    res.json({
      hasChannel: user.hasChannel,
      channel:    user.hasChannel ? buildChannelPayload(user) : null
    });
  } catch (err) {
    console.error('Channel my error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── GET /api/channel/:userId ──────────────────────────────────
router.get('/:userId', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select('-password -email');
    if (!user || !user.hasChannel) {
      return res.status(404).json({ message: 'Channel not found.' });
    }
    res.json({ channel: buildChannelPayload(user) });
  } catch (err) {
    console.error('Channel fetch error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── POST /api/channel/subscribe/:channelId ────────────────────
router.post('/subscribe/:channelId', auth, async (req, res) => {
  try {
    const subscriber = await User.findById(req.userId);
    const channelOwner = await User.findById(req.params.channelId);
    
    if (!channelOwner || !channelOwner.hasChannel) {
      return res.status(404).json({ message: 'Channel not found.' });
    }
    if (subscriber._id.equals(channelOwner._id)) {
      return res.status(400).json({ message: 'You cannot subscribe to your own channel.' });
    }

    const alreadySubscribed = subscriber.subscribedTo.includes(channelOwner._id);
    
    if (alreadySubscribed) {
      // Unsubscribe
      subscriber.subscribedTo = subscriber.subscribedTo.filter(
        id => !id.equals(channelOwner._id)
      );
      channelOwner.subscribers = Math.max(0, channelOwner.subscribers - 1);
      await Promise.all([subscriber.save(), channelOwner.save()]);
      return res.json({ 
        subscribed: false, 
        subscribers: channelOwner.subscribers,
        message: 'Unsubscribed'
      });
    } else {
      // Subscribe
      subscriber.subscribedTo.push(channelOwner._id);
      channelOwner.subscribers += 1;
      await Promise.all([subscriber.save(), channelOwner.save()]);
      return res.json({ 
        subscribed: true, 
        subscribers: channelOwner.subscribers,
        message: 'Subscribed'
      });
    }
  } catch (err) {
    console.error('Subscribe error:', err);
    res.status(500).json({ message: 'Server error while subscribing.' });
  }
});

// ── GET /api/channel/is-subscribed/:channelId ─────────────────
router.get('/is-subscribed/:channelId', auth, async (req, res) => {
  try {
    const subscriber = await User.findById(req.userId);
    const subscribed = subscriber.subscribedTo.some(
      id => id.toString() === req.params.channelId
    );
    res.json({ subscribed });
  } catch (err) {
    console.error('Check subscription error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── PUT /api/channel/update ───────────────────────────────────
router.put(
  '/update',
  auth,
  upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'cover', maxCount: 1 }]),
  async (req, res) => {
    try {
      const user = await User.findById(req.userId);
      if (!user)          return res.status(404).json({ message: 'User not found.' });
      if (!user.hasChannel) return res.status(400).json({ message: 'No channel to update.' });

      if (req.body.channelName?.trim())        user.channelName        = req.body.channelName.trim();
      if (req.body.channelDescription != null) user.channelDescription = req.body.channelDescription.trim();

      if (req.files?.avatar?.[0]) {
        deleteFile(user.channelAvatar);
        user.channelAvatar = `/uploads/avatars/${req.files.avatar[0].filename}`;
      }
      if (req.files?.cover?.[0]) {
        deleteFile(user.channelCover);
        user.channelCover = `/uploads/covers/${req.files.cover[0].filename}`;
      }

      await user.save();
      res.json({
        message: 'Channel updated.',
        channel: buildChannelPayload(user)
      });
    } catch (err) {
      console.error('Channel update error:', err);
      res.status(500).json({ message: 'Server error while updating channel.' });
    }
  }
);

// ── Helper ────────────────────────────────────────────────────
function buildChannelPayload(user) {
  return {
    userId:             user._id,
    username:           user.username,
    channelName:        user.channelName,
    channelDescription: user.channelDescription,
    channelAvatar:      user.channelAvatar || '',
    channelCover:       user.channelCover  || '',
    subscribers:        user.subscribers,
    videoCount:         user.videos.length,
    channelCreatedAt:   user.channelCreatedAt
  };
}

module.exports = router;