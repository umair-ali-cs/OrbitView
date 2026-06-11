// server.js
// Run with:  node server.js   OR   npx nodemon server.js

const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');
const path     = require('path');
require('dotenv').config();

const authRoutes    = require('./routes/auth');
const channelRoutes = require('./routes/channel');
const videoRoutes = require('./routes/video');
const userRoutes = require('./routes/user');

const app = express();

// ── Middleware ────────────────────────────────────────────────
// Allow requests from the frontend (file:// or localhost dev server)
app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:5500',   // VS Code Live Server default
    'http://127.0.0.1:5500',
    'null'                     // file:// origin reported by browsers
  ],
  credentials: true
}));

app.use(express.json());

// ── MongoDB connection ────────────────────────────────────────
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Connected to local MongoDB'))
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

// ── Static file serving (avatars, covers) ────────────────────
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Routes ────────────────────────────────────────────────────
app.use('/api/auth',    authRoutes);
app.use('/api/channel', channelRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/user', userRoutes);

// Health-check
app.get('/', (req, res) => res.send('ViewTube backend is running ▶'));

// ── Start ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server → http://localhost:${PORT}`);
});
