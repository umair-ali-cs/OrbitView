// backend/routes/video.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const ffprobe = require('ffprobe-static');
const User = require('../models/User');
const Video = require('../models/Video');
const Comment = require('../models/Comment');
const UserVideoInteraction = require('../models/UserVideoInteraction');
const auth = require('../middleware/auth');
const jwt = require('jsonwebtoken');
const router = express.Router();
const ffmpeg = require('fluent-ffmpeg');

ffmpeg.setFfmpegPath('C:\\ffmpeg\\bin\\ffmpeg.exe');   // <-- add this line

// ── Multer storage ────────────────────────────────────────────
const videoStorage = multer.diskStorage({
  destination(req, file, cb) {
    const folder = file.fieldname === 'video'
      ? path.join(__dirname, '../uploads/videos')
      : path.join(__dirname, '../uploads/thumbnails');
    fs.mkdirSync(folder, { recursive: true });
    cb(null, folder);
  },
  filename(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const name = `${req.userId}-${file.fieldname}-${Date.now()}${ext}`;
    cb(null, name);
  }
});

function videoFilter(req, file, cb) {
  if (file.fieldname === 'video') {
    const allowed = ['.mp4', '.mov', '.avi', '.mkv', '.webm'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) return cb(null, true);
    return cb(new Error('Only video files are allowed (mp4, mov, avi, mkv, webm)'), false);
  }
  if (file.fieldname === 'thumbnail') {
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) return cb(null, true);
    return cb(new Error('Only image files are allowed for thumbnail'), false);
  }
  cb(null, true);
}

const upload = multer({
  storage: videoStorage,
  fileFilter: videoFilter,
  limits: { fileSize: 200 * 1024 * 1024 }
});

function getVideoDuration(filePath) {
  return new Promise((resolve) => {
    execFile(
      ffprobe.path,
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', filePath],
      (err, stdout) => {
        if (err) return resolve(0);
        try {
          const data = JSON.parse(stdout);
          resolve(parseFloat(data.format.duration) || 0);
        } catch {
          resolve(0);
        }
      }
    );
  });
}

function deleteFile(relativePath) {
  if (!relativePath) return;
  const full = path.join(__dirname, '..', relativePath.replace(/^\//, ''));
  fs.unlink(full, () => { });
}

// Generate a thumbnail from video file at a given timestamp (in seconds)
async function generateThumbnail(videoPath, outputPath, timestamp = 2) {
  return new Promise((resolve, reject) => {
    ffmpeg(videoPath)
      .screenshots({
        timestamps: [timestamp],
        filename: path.basename(outputPath),
        folder: path.dirname(outputPath),
        size: '1280x720'  // optional: set thumbnail size
      })
      .on('end', () => resolve(outputPath))
      .on('error', (err) => reject(err));
  });
}

// ── POST /api/video/upload ────────────────────────────────────
router.post(
  '/upload',
  auth,
  upload.fields([{ name: 'video', maxCount: 1 }, { name: 'thumbnail', maxCount: 1 }]),
  async (req, res) => {
    try {
      const user = await User.findById(req.userId);
      if (!user) return res.status(404).json({ message: 'User not found.' });
      if (!user.hasChannel) return res.status(400).json({ message: 'You need a channel to upload videos.' });

      const videoFile = req.files?.video?.[0];
      if (!videoFile) return res.status(400).json({ message: 'Video file is required.' });

      const { title, description, tags, category, visibility, isShort } = req.body;
      if (!title?.trim()) return res.status(400).json({ message: 'Title is required.' });

      const duration = await getVideoDuration(videoFile.path);

      // After duration is obtained
      let thumbnailUrl = '';
      if (req.files?.thumbnail?.[0]) {
        thumbnailUrl = `/uploads/thumbnails/${req.files.thumbnail[0].filename}`;
      } else {
        try {
          const thumbFilename = `${req.userId}-auto-${Date.now()}.jpg`;
          const thumbOutputPath = path.join(__dirname, '../uploads/thumbnails', thumbFilename);
          const timestamp = Math.min(2, Math.floor(duration * 0.1) || 2);
          await generateThumbnail(videoFile.path, thumbOutputPath, timestamp);
          thumbnailUrl = `/uploads/thumbnails/${thumbFilename}`;
        } catch (err) {
          console.error('Auto thumbnail failed:', err);
          // leave empty
        }
      }

      const video = await Video.create({
        title: title.trim(),
        description: (description || '').trim(),
        videoUrl: `/uploads/videos/${videoFile.filename}`,
        thumbnailUrl: thumbnailUrl,
        duration:duration,
        owner: user._id,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        category: category || 'Other',
        visibility: visibility || 'public',
        isShort: isShort === 'true' || isShort === true
      });

      user.videos.push(video._id);
      await user.save();

      res.status(201).json({
        message: 'Video uploaded successfully.',
        video: {
          _id: video._id,
          title: video.title,
          videoUrl: video.videoUrl,
          thumbnailUrl: video.thumbnailUrl,
          duration: video.duration,
          visibility: video.visibility,
          isShort: video.isShort,
          uploadDate: video.uploadDate
        }
      });
    } catch (err) {
      console.error('Upload error:', err);
      if (req.files?.video?.[0]) deleteFile(`/uploads/videos/${req.files.video[0].filename}`);
      if (req.files?.thumbnail?.[0]) deleteFile(`/uploads/thumbnails/${req.files.thumbnail[0].filename}`);
      res.status(500).json({ message: err.message || 'Server error during upload.' });
    }
  }
);

// ── GET /api/video/random ─────────────────────────────────────
router.get('/random', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    // Use aggregation to get random public videos
    const videos = await Video.aggregate([
      { $match: { visibility: 'public' } },
      { $sample: { size: limit } },
      {
        $lookup: {
          from: 'users',
          localField: 'owner',
          foreignField: '_id',
          as: 'owner'
        }
      },
      { $unwind: '$owner' },
      {
        $project: {
          _id: 1,
          title: 1,
          description: 1,
          videoUrl: 1,
          thumbnailUrl: 1,
          duration: 1,
          views: 1,
          likes: 1,
          dislikes: 1,
          tags: 1,
          category: 1,
          visibility: 1,
          isShort: 1,
          uploadDate: 1,
          'owner._id': 1,
          'owner.username': 1,
          'owner.channelName': 1,
          'owner.channelAvatar': 1,
          'owner.subscribers': 1
        }
      }
    ]);
    res.json({ videos });
  } catch (err) {
    console.error('Random feed error:', err);
    res.status(500).json({ message: 'Failed to load random feed.' });
  }
});

// ── GET /api/video/search ─────────────────────────────────────
router.get('/search', async (req, res) => {
  try {
    const q = req.query.q?.trim();
    if (!q) return res.json({ videos: [] });

    const regex = new RegExp(q, 'i');
    const videos = await Video.find({
      visibility: 'public',
      $or: [
        { title: regex },
        { description: regex },
        { tags: { $in: [regex] } }
      ]
    })
      .populate('owner', 'username channelName channelAvatar subscribers')
      .sort({ views: -1, uploadDate: -1 })
      .limit(30);

    res.json({ videos });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ message: 'Search failed.' });
  }
});

// ── GET /api/video/channel/:userId ────────────────────────────
router.get('/channel/:userId', async (req, res) => {
  try {
    const videos = await Video.find({ owner: req.params.userId })
      .populate('owner', 'username channelName channelAvatar subscribers')
      .sort({ uploadDate: -1 });

    const token = req.headers.authorization?.split(' ')[1];
    let isOwner = false;
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        isOwner = (decoded.userId === req.params.userId);
      } catch (_) { }
    }

    const filtered = isOwner ? videos : videos.filter(v => v.visibility === 'public');
    res.json({ videos: filtered });
  } catch (err) {
    console.error('Video channel fetch error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── GET /api/video/:videoId ───────────────────────────────────
router.get('/:videoId', async (req, res) => {
  try {
    const video = await Video.findById(req.params.videoId)
      .populate('owner', 'username channelName channelAvatar subscribers');
    if (!video) return res.status(404).json({ message: 'Video not found.' });

    // Increment view count
    video.views += 1;
    await video.save();

    // ── Record watch history (if user is authenticated) ──
    const authHeader = req.headers.authorization;
    if (authHeader) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const viewer = await User.findById(decoded.userId);
        if (viewer) {
          // Remove previous entry of same video (if any)
          viewer.watchHistory = viewer.watchHistory.filter(
            entry => entry.video.toString() !== video._id.toString()
          );
          // Add new entry at the beginning
          viewer.watchHistory.unshift({ video: video._id, watchedAt: new Date() });
          // Keep only last 50 entries
          if (viewer.watchHistory.length > 50) viewer.watchHistory.pop();
          await viewer.save();
        }
      } catch (_) { /* ignore token errors for history */ }
    }

    res.json({ video });
  } catch (err) {
    console.error('Video fetch error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── GET /api/video/:videoId/interaction ───────────────────────
router.get('/:videoId/interaction', auth, async (req, res) => {
  try {
    const interaction = await UserVideoInteraction.findOne({
      user: req.userId,
      video: req.params.videoId
    });
    res.json({ interaction: interaction ? interaction.type : null });
  } catch (err) {
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── POST /api/video/:videoId/like ─────────────────────────────
router.post('/:videoId/like', auth, async (req, res) => {
  try {
    const video = await Video.findById(req.params.videoId);
    if (!video) return res.status(404).json({ message: 'Video not found.' });

    const existing = await UserVideoInteraction.findOne({
      user: req.userId,
      video: req.params.videoId
    });

    let likesChange = 0;
    let dislikesChange = 0;

    if (!existing) {
      // No interaction yet → add like
      await UserVideoInteraction.create({
        user: req.userId,
        video: req.params.videoId,
        type: 'like'
      });
      likesChange = 1;
    } else if (existing.type === 'like') {
      // Already liked → remove like (toggle off)
      await existing.deleteOne();
      likesChange = -1;
    } else if (existing.type === 'dislike') {
      // Was disliked → change to like
      existing.type = 'like';
      existing.updatedAt = new Date();
      await existing.save();
      likesChange = 1;
      dislikesChange = -1;
    }

    video.likes += likesChange;
    video.dislikes += dislikesChange;
    await video.save();

    res.json({
      likes: video.likes,
      dislikes: video.dislikes,
      userInteraction: likesChange === 1 ? 'like' : (likesChange === -1 ? 'none' : 'like')
    });
  } catch (err) {
    console.error('Like error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── POST /api/video/:videoId/dislike ──────────────────────────
router.post('/:videoId/dislike', auth, async (req, res) => {
  try {
    const video = await Video.findById(req.params.videoId);
    if (!video) return res.status(404).json({ message: 'Video not found.' });

    const existing = await UserVideoInteraction.findOne({
      user: req.userId,
      video: req.params.videoId
    });

    let likesChange = 0;
    let dislikesChange = 0;

    if (!existing) {
      await UserVideoInteraction.create({
        user: req.userId,
        video: req.params.videoId,
        type: 'dislike'
      });
      dislikesChange = 1;
    } else if (existing.type === 'dislike') {
      await existing.deleteOne();
      dislikesChange = -1;
    } else if (existing.type === 'like') {
      existing.type = 'dislike';
      existing.updatedAt = new Date();
      await existing.save();
      likesChange = -1;
      dislikesChange = 1;
    }

    video.likes += likesChange;
    video.dislikes += dislikesChange;
    await video.save();

    res.json({
      likes: video.likes,
      dislikes: video.dislikes,
      userInteraction: dislikesChange === 1 ? 'dislike' : (dislikesChange === -1 ? 'none' : 'dislike')
    });
  } catch (err) {
    console.error('Dislike error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── DELETE /api/video/:videoId ────────────────────────────────
router.delete('/:videoId', auth, async (req, res) => {
  try {
    const video = await Video.findById(req.params.videoId);
    if (!video) return res.status(404).json({ message: 'Video not found.' });
    if (video.owner.toString() !== req.userId) {
      return res.status(403).json({ message: 'Not your video.' });
    }

    // Remove files from disk
    deleteFile(video.videoUrl);
    deleteFile(video.thumbnailUrl);

    // Remove video ID from user's videos array
    await User.findByIdAndUpdate(req.userId, { $pull: { videos: video._id } });

    // Delete the video document
    await video.deleteOne();

    res.json({ message: 'Video deleted successfully.' });
  } catch (err) {
    console.error('Delete error:', err);
    res.status(500).json({ message: 'Server error during deletion.' });
  }
});

// ── PUT /api/video/:videoId ───────────────────────────────────
router.put('/:videoId', auth, upload.single('thumbnail'), async (req, res) => {
  try {
    const video = await Video.findById(req.params.videoId);
    if (!video) return res.status(404).json({ message: 'Video not found.' });
    if (video.owner.toString() !== req.userId) {
      return res.status(403).json({ message: 'Not your video.' });
    }

    const { title, description, visibility, category, tags } = req.body;
    if (title !== undefined && title.trim()) video.title = title.trim();
    if (description !== undefined) video.description = description.trim();
    if (visibility && ['public', 'unlisted', 'private'].includes(visibility)) video.visibility = visibility;
    if (category) video.category = category;
    if (tags !== undefined) video.tags = tags.split(',').map(t => t.trim()).filter(Boolean);

    if (req.file) {
      // delete old thumbnail
      if (video.thumbnailUrl) deleteFile(video.thumbnailUrl);
      video.thumbnailUrl = `/uploads/thumbnails/${req.file.filename}`;
    }

    await video.save();
    res.json({ message: 'Video updated successfully', video });
  } catch (err) {
    console.error('Update video error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ============================================================
// COMMENTS
// ============================================================

// ── GET /api/video/:videoId/comments ─────────────────────────
// Returns all comments for a video, newest first.
router.get('/:videoId/comments', async (req, res) => {
  try {
    const comments = await Comment.find({ video: req.params.videoId })
      .populate('author', 'username channelName channelAvatar')
      .sort({ createdAt: -1 });
    res.json({ comments });
  } catch (err) {
    console.error('Comments fetch error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── POST /api/video/:videoId/comments ────────────────────────
// Post a new comment. Auth required.
router.post('/:videoId/comments', auth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) {
      return res.status(400).json({ message: 'Comment text is required.' });
    }

    const video = await Video.findById(req.params.videoId);
    if (!video) return res.status(404).json({ message: 'Video not found.' });

    const comment = await Comment.create({
      text: text.trim(),
      author: req.userId,
      video: req.params.videoId
    });

    // Push comment ID into video.comments array
    video.comments.push(comment._id);
    await video.save();

    // Populate author before returning
    await comment.populate('author', 'username channelName channelAvatar');

    res.status(201).json({ comment });
  } catch (err) {
    console.error('Comment post error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── DELETE /api/video/:videoId/comments/:commentId ───────────
// Delete a comment. Only the comment author can delete.
router.delete('/:videoId/comments/:commentId', auth, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found.' });

    if (comment.author.toString() !== req.userId) {
      return res.status(403).json({ message: 'Not authorised to delete this comment.' });
    }

    await comment.deleteOne();

    // Remove from video.comments array
    await Video.findByIdAndUpdate(req.params.videoId, {
      $pull: { comments: comment._id }
    });

    res.json({ message: 'Comment deleted.' });
  } catch (err) {
    console.error('Comment delete error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
});

module.exports = router;
