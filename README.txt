================================================================================
                     ORBITVIEW - VIDEO SHARING PLATFORM
         A full-stack YouTube-style video sharing web application built
              with Node.js, Express, MongoDB, and vanilla JavaScript.
================================================================================

TABLE OF CONTENTS
-----------------
  1. Overview
  2. Features
  3. Tech Stack
  4. Project Structure
  5. Getting Started
  6. Environment Variables
  7. API Routes
  8. Contributors
  9. License

================================================================================
1. OVERVIEW
================================================================================

OrbitView is a lightweight, customisable video sharing platform that demonstrates
full-stack engineering with a NoSQL database. Users can create channels, upload
videos and Shorts, interact through likes/dislikes and comments, subscribe to
channels, and manage their watch history — all wrapped in a responsive dark-theme UI.

  Course      :  Advanced Database Management Systems
  Institute   :  Sukkur IBA University
  Instructor  :  Sir Khursheed
  Section     :  D

================================================================================
2. FEATURES
================================================================================

  * User Authentication
    Sign up, login, logout with JWT-based session management and bcrypt
    password hashing.

  * Channel Management
    Create and customise a channel with avatar, cover photo, name, and
    description.

  * Video Upload
    Upload regular videos or Shorts (<= 60 sec) with full metadata: title,
    description, tags, category, and visibility (public / unlisted / private).

  * Auto-Thumbnail Generation
    If no thumbnail is provided, ffmpeg automatically extracts a frame at
    2 seconds (or 10% of video duration).

  * Watch Page
    Embedded player with like/dislike toggling, share (copy URL), save to
    local list, subscribe, collapsible description, and comments (post/delete).

  * Shorts Player
    Full-screen portrait overlay with vertical swipe navigation, auto-advance,
    like/dislike, subscribe, and a progress bar.

  * Personalised Feeds
    Watch history, liked videos page, and subscriptions feed (latest videos
    from channels you follow).

  * Content Management
    Channel owners can edit video metadata and delete their videos.

  * User Settings
    Update channel name, description, avatar, cover photo, and password.

  * Category Filter
    Home page chips to filter videos by category without a page reload.

  * Dark Theme
    Consistent dark colour scheme with a responsive layout for desktop
    and mobile.

================================================================================
3. TECH STACK
================================================================================

  Layer                Technologies
  -------------------  --------------------------------------------------
  Frontend             HTML5, CSS3, Vanilla JavaScript
  Backend              Node.js, Express.js
  Database             MongoDB with Mongoose ODM
  Authentication       JWT (jsonwebtoken), bcrypt
  File Upload          Multer
  Video Processing     fluent-ffmpeg, ffmpeg-static
  Icons                Font Awesome 6
  Font                 Google Fonts — Roboto

================================================================================
4. PROJECT STRUCTURE
================================================================================

  OrbitView/
  |
  +-- backend/
  |   +-- models/
  |   |   +-- User.js
  |   |   +-- Video.js
  |   |   +-- Comment.js
  |   |   +-- UserVideoInteraction.js
  |   |
  |   +-- routes/
  |   |   +-- auth.js
  |   |   +-- channel.js
  |   |   +-- video.js
  |   |   +-- user.js
  |   |
  |   +-- middleware/
  |   |   +-- auth.js
  |   |
  |   +-- uploads/                  (auto-created at runtime)
  |   |   +-- videos/
  |   |   +-- thumbnails/
  |   |   +-- avatars/
  |   |   +-- covers/
  |   |
  |   +-- server.js
  |   +-- package.json
  |   +-- .env                      (NOT committed to git)
  |
  +-- frontend/
  |   +-- index.html
  |   +-- styles.css
  |   +-- pages.css
  |   +-- auth-modal.css
  |   +-- script.js
  |   +-- auth.js
  |   +-- channel.js
  |   +-- logo.png
  |   +-- default-thumbnail.jpg
  |
  +-- README.md
  +-- .gitignore

================================================================================
5. GETTING STARTED
================================================================================

PREREQUISITES
-------------
  - Node.js v18 or higher       https://nodejs.org/
  - MongoDB (local or Atlas)    https://www.mongodb.com/
  - Git (optional)              https://git-scm.com/

INSTALLATION
------------

  Step 1 — Clone the repository

    git clone https://github.com/your-username/OrbitView.git
    cd OrbitView

  Step 2 — Install backend dependencies

    cd backend
    npm install

  Step 3 — Set up environment variables

    Create a .env file inside the backend/ folder.
    (See Section 6: Environment Variables for required keys.)

  Step 4 — Start MongoDB

    - Local  : Make sure mongod is running.
    - Atlas  : Paste your connection string into MONGODB_URI in .env.

  Step 5 — Run the backend server

    node server.js
    (or for development with auto-reload: npx nodemon server.js)

    Expected output:
      Connected to local MongoDB
      Server running at http://localhost:5000

  Step 6 — Open the frontend

    Open frontend/index.html in a modern browser (Chrome, Firefox, or Edge).
    For best results, use a local web server such as VS Code Live Server
    to avoid file:// CORS issues.

================================================================================
6. ENVIRONMENT VARIABLES
================================================================================

  Create backend/.env with the following keys:

    PORT=5000
    MONGODB_URI=mongodb://localhost:27017/orbitview
    JWT_SECRET=your_secret_key_here

  Variable        Description
  --------------  -------------------------------------------------------
  PORT            Port the Express server listens on
  MONGODB_URI     MongoDB connection string (local or Atlas)
  JWT_SECRET      Secret key used to sign and verify JWT tokens

  NOTE: Never commit .env to version control. It is already in .gitignore.

================================================================================
7. API ROUTES
================================================================================

  Method  Endpoint                      Description                Auth
  ------  ----------------------------  -------------------------  ----
  POST    /api/auth/signup              Register a new user        No
  POST    /api/auth/login               Login and receive JWT      No
  GET     /api/auth/me                  Get current user profile   Yes
  POST    /api/channel/create           Create a channel           Yes
  GET     /api/channel/:id              Get channel details        No
  PUT     /api/channel/update           Update channel info        Yes
  POST    /api/channel/:id/subscribe    Subscribe / unsubscribe    Yes
  POST    /api/video/upload             Upload a video             Yes
  GET     /api/video/feed               Get random video feed      No
  GET     /api/video/search             Search videos by query     No
  PUT     /api/video/:id                Edit video metadata        Yes
  DELETE  /api/video/:id                Delete a video             Yes
  POST    /api/video/:id/like           Like / toggle like         Yes
  POST    /api/video/:id/dislike        Dislike / toggle dislike   Yes
  GET     /api/user/history             Get watch history          Yes
  GET     /api/user/liked               Get liked videos           Yes
  GET     /api/user/subscriptions       Get subscriptions feed     Yes
  PUT     /api/user/settings            Update profile settings    Yes

================================================================================
8. CONTRIBUTORS
================================================================================

  Name                    CMS-ID
  ----------------------  -------------
  Umair Ali               023-24-0106
  Muhammad Haziq Waseem   023-24-0098

================================================================================
9. LICENSE
================================================================================

  This project is released under the MIT License.
  Feel free to use, modify, and distribute it with attribution.

  https://opensource.org/licenses/MIT

================================================================================
  For questions or issues, open a GitHub issue or contact the contributors.
================================================================================
