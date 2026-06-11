/* ============================================================
   channel.js  –  ViewTube  Channel creation, Channel page,
                   Video upload, Page navigation, Watch page
                   + Subscribe + Delete video
   ============================================================ */

"use strict";

const API_CHANNEL = "http://localhost:5000/api/channel";
const API_VIDEO = "http://localhost:5000/api/video";
const UPLOADS = "http://localhost:5000";

// ============================================================
// PAGE ROUTER
// ============================================================
const PAGES = {
  home: document.getElementById("homePage"),
  channelCreation: document.getElementById("channelCreationPage"),
  channel: document.getElementById("channelPage"),
  upload: document.getElementById("uploadPage"),
  watch: document.getElementById("watchPage"),
  liked: document.getElementById("likedPage"),
  subscriptions: document.getElementById("subscriptionsPage"),
  settings: document.getElementById("settingsPage"),
  history: document.getElementById("historyPage")
};

function showPage(name) {
  Object.values(PAGES).forEach(p => p && p.classList.remove("active"));
  if (PAGES[name]) PAGES[name].classList.add("active");

  document.querySelectorAll(".nav-item").forEach(li => li.classList.remove("nav-item--active"));
  const map = { home: "navHome", channel: "navChannel", channelCreation: "navChannel", upload: "navChannel", watch: "navHome", history: "navHistory", liked: "navLiked", subscriptions: "navSubs", settings: "navChannel" };
  const navId = map[name];
  if (navId) document.getElementById(navId)?.classList.add("nav-item--active");
}

// ============================================================
// WATCH HISTORY PAGE
// ============================================================

async function loadWatchHistory() {
  const grid = document.getElementById("historyGrid");
  const emptyDiv = document.getElementById("historyEmpty");
  if (!grid) return;

  showSkeletonCards(grid, 6);
  emptyDiv.style.display = "none";

  try {
    const res = await apiFetch('http://localhost:5000/api/user/history');
    if (!res.ok) throw new Error("Failed to load history");
    const data = await res.json();
    const history = data.history || [];

    if (history.length === 0) {
      grid.innerHTML = "";
      emptyDiv.style.display = "block";
      return;
    }

    emptyDiv.style.display = "none";
    grid.innerHTML = "";

    history.forEach((video, idx) => {
      // Ensure video has owner info (should be populated)
      if (!video.owner) video.owner = { channelName: "Deleted channel", username: "unknown" };
      const card = createRealVideoCard(video);
      // Optional: add a small "watched X days ago" badge
      const timeAgoText = timeAgo(video.watchedAt);
      const badge = document.createElement("div");
      badge.className = "history-watched-badge";
      badge.innerHTML = `<i class="fa-regular fa-eye"></i> Watched ${timeAgoText}`;
      card.style.position = "relative";
      card.appendChild(badge);
      grid.appendChild(card);
    });
  } catch (err) {
    console.error(err);
    grid.innerHTML = '<div class="no-results"><i class="fa-solid fa-circle-exclamation"></i><p>Could not load watch history.</p></div>';
  }
}

async function loadLikedVideos() {
  const grid = document.getElementById("likedGrid");
  const emptyDiv = document.getElementById("likedEmpty");
  if (!grid) return;

  showSkeletonCards(grid, 6);
  emptyDiv.style.display = "none";

  try {
    const res = await apiFetch(`${'http://localhost:5000/api'}/user/liked`);
    if (!res.ok) throw new Error("Failed to load liked videos");
    const data = await res.json();
    const liked = data.likedVideos || [];

    if (liked.length === 0) {
      grid.innerHTML = "";
      emptyDiv.style.display = "block";
      return;
    }

    emptyDiv.style.display = "none";
    grid.innerHTML = "";

    liked.forEach(video => {
      if (!video.owner) video.owner = { channelName: "Deleted channel", username: "unknown" };
      const card = createRealVideoCard(video);
      grid.appendChild(card);
    });
  } catch (err) {
    console.error(err);
    grid.innerHTML = '<div class="no-results"><i class="fa-solid fa-circle-exclamation"></i><p>Could not load liked videos.</p></div>';
  }
}

async function loadSubscriptionsFeed() {
  const grid = document.getElementById("subscriptionsGrid");
  const emptyDiv = document.getElementById("subscriptionsEmpty");
  if (!grid) return;

  showSkeletonCards(grid, 6);
  emptyDiv.style.display = "none";

  try {
    const res = await apiFetch('http://localhost:5000/api/user/subscriptions/feed');
    if (!res.ok) throw new Error("Failed to load feed");
    const data = await res.json();
    const videos = data.videos || [];

    if (videos.length === 0) {
      grid.innerHTML = "";
      emptyDiv.style.display = "block";
      return;
    }

    emptyDiv.style.display = "none";
    grid.innerHTML = "";

    videos.forEach(video => {
      if (!video.owner) video.owner = { channelName: "Deleted channel", username: "unknown" };
      const card = createRealVideoCard(video);
      grid.appendChild(card);
    });
  } catch (err) {
    console.error(err);
    grid.innerHTML = '<div class="no-results"><i class="fa-solid fa-circle-exclamation"></i><p>Could not load subscriptions feed.</p></div>';
  }
}

// ============================================================
// USER SETTINGS
// ============================================================
async function loadSettings() {
  try {
    const res = await apiFetch('http://localhost:5000/api/user/settings');
    if (!res.ok) throw new Error('Failed to load settings');
    const data = await res.json();

    document.getElementById('settingsChannelName').value = data.channelName || '';
    document.getElementById('settingsChannelDesc').value = data.channelDescription || '';

    // preview avatar
    const avatarPreview = document.getElementById('settingsAvatarPreview');
    if (data.channelAvatar) {
      avatarPreview.innerHTML = `<img src="${UPLOADS}${data.channelAvatar}" alt="avatar">`;
    } else {
      avatarPreview.innerHTML = '<i class="fa-solid fa-user"></i>';
    }
    // preview cover
    const coverPreview = document.getElementById('settingsCoverPreview');
    if (data.channelCover) {
      coverPreview.innerHTML = `<img src="${UPLOADS}${data.channelCover}" alt="cover">`;
    } else {
      coverPreview.innerHTML = '<span class="cover-preview__placeholder"><i class="fa-solid fa-image"></i> Cover photo</span>';
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Profile form submit
function initSettingsForms() {
  const profileForm = document.getElementById('profileForm');
  const passwordForm = document.getElementById('passwordForm');
  const avatarInput = document.getElementById('settingsAvatarInput');
  const coverInput = document.getElementById('settingsCoverInput');

  avatarInput?.addEventListener('change', e => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = ev => {
        const preview = document.getElementById('settingsAvatarPreview');
        preview.innerHTML = `<img src="${ev.target.result}" alt="preview">`;
      };
      reader.readAsDataURL(file);
    }
  });

  coverInput?.addEventListener('change', e => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = ev => {
        const preview = document.getElementById('settingsCoverPreview');
        preview.innerHTML = `<img src="${ev.target.result}" alt="preview">`;
      };
      reader.readAsDataURL(file);
    }
  });

  profileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('channelName', document.getElementById('settingsChannelName').value.trim());
    formData.append('channelDescription', document.getElementById('settingsChannelDesc').value.trim());
    if (avatarInput.files[0]) formData.append('avatar', avatarInput.files[0]);
    if (coverInput.files[0]) formData.append('cover', coverInput.files[0]);

    try {
      const res = await apiFetch('http://localhost:5000/api/user/settings/profile', {
        method: 'PUT',
        body: formData,
        noJson: true
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      showToast('Profile updated successfully');
      // optionally refresh channel header if on channel page
      if (window.location.href.includes('channel')) showChannelPage(Auth.getUser().id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  passwordForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const current = document.getElementById('currentPassword').value;
    const newPass = document.getElementById('newPassword').value;
    const confirm = document.getElementById('confirmPassword').value;
    if (newPass !== confirm) {
      showToast('New passwords do not match', 'error');
      return;
    }
    if (newPass.length < 6) {
      showToast('Password must be at least 6 characters', 'error');
      return;
    }
    try {
      const res = await apiFetch('http://localhost:5000/api/user/settings/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword: current, newPassword: newPass })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      showToast('Password changed successfully');
      passwordForm.reset();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

// Tab switching
function initSettingsTabs() {
  const tabs = document.querySelectorAll('.settings-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('profileTab').style.display = target === 'profile' ? 'block' : 'none';
      document.getElementById('passwordTab').style.display = target === 'password' ? 'block' : 'none';
    });
  });
}

let currentEditVideoId = null;

async function openEditVideoModal(videoId) {
  currentEditVideoId = videoId;
  try {
    const res = await fetch(`${API_VIDEO}/${videoId}`);
    const data = await res.json();
    const video = data.video;
    document.getElementById('editTitle').value = video.title;
    document.getElementById('editDescription').value = video.description || '';
    document.getElementById('editCategory').value = video.category || 'Other';
    document.querySelector(`input[name="visibility"][value="${video.visibility}"]`).checked = true;
    document.getElementById('editTags').value = (video.tags || []).join(', ');
    const thumbPreview = document.getElementById('currentThumbPreview');
    if (video.thumbnailUrl) {
      thumbPreview.innerHTML = `<img src="${UPLOADS}${video.thumbnailUrl}" style="width:120px; border-radius:4px;">`;
    } else {
      thumbPreview.innerHTML = '<span class="text-muted">No thumbnail</span>';
    }
    document.getElementById('editVideoModal').style.display = 'flex';
  } catch (err) {
    showToast('Failed to load video details', 'error');
  }
}

function closeEditModal() {
  document.getElementById('editVideoModal').style.display = 'none';
  document.getElementById('editVideoForm').reset();
  currentEditVideoId = null;
}

async function saveVideoEdit(e) {
  e.preventDefault();
  const formData = new FormData();
  formData.append('title', document.getElementById('editTitle').value.trim());
  formData.append('description', document.getElementById('editDescription').value.trim());
  formData.append('category', document.getElementById('editCategory').value);
  const visibility = document.querySelector('input[name="visibility"]:checked')?.value;
  if (visibility) formData.append('visibility', visibility);
  formData.append('tags', document.getElementById('editTags').value.trim());
  const thumbnailFile = document.getElementById('editThumbnail').files[0];
  if (thumbnailFile) formData.append('thumbnail', thumbnailFile);

  try {
    const res = await apiFetch(`${API_VIDEO}/${currentEditVideoId}`, {
      method: 'PUT',
      body: formData,
      noJson: true
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    showToast('Video updated');
    closeEditModal();
    // refresh current page if it's channel page or watch page
    if (PAGES.channel.classList.contains('active')) {
      showChannelPage(_currentChannelUserId);
    } else if (PAGES.watch.classList.contains('active')) {
      window.loadWatchPage(currentEditVideoId);
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}
// ============================================================
// AUTH-AWARE SIDEBAR UPDATE
// ============================================================
window.onAuthStateChange = function (isLoggedIn) {
  const navChannel = document.getElementById("navChannel");
  if (isLoggedIn) {
    navChannel?.classList.add("visible");
  } else {
    navChannel?.classList.remove("visible");
    showPage("home");
  }
};

// ============================================================
// NAVIGATION — sidebar + logo + bottom nav
// ============================================================
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("logoLink")?.addEventListener("click", e => {
    e.preventDefault();
    showPage("home");
    window.showEmptyState?.();
  });

  document.querySelectorAll(".nav-link[data-page]").forEach(link => {
    link.addEventListener("click", e => {
      e.preventDefault();
      const page = link.dataset.page;
      handleNavClick(page);
    });
  });

  document.querySelectorAll(".bottom-nav__item[data-page]").forEach(item => {
    item.addEventListener("click", e => {
      e.preventDefault();
      handleNavClick(item.dataset.page);
    });
  });

  document.getElementById("bottomUploadBtn")?.addEventListener("click", e => {
    e.preventDefault();
    handleNavClick("upload-trigger");
  });

  document.getElementById("cancelUploadBtn")?.addEventListener("click", () => {
    const user = Auth.getUser();
    if (user) showChannelPage(user.id);
    else showPage("home");
  });

  document.querySelectorAll(".channel-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".channel-tab").forEach(t => t.classList.remove("channel-tab--active"));
      tab.classList.add("channel-tab--active");
      filterChannelGrid(tab.dataset.tab);
    });
  });

  document.getElementById("historyHomeBtn")?.addEventListener("click", () => {
    showPage("home");
    window.showEmptyState?.();
  });

  document.getElementById("subscriptionsHomeBtn")?.addEventListener("click", () => {
    showPage("home");
    window.showEmptyState?.();
  });

  document.getElementById('editVideoForm')?.addEventListener('submit', saveVideoEdit);
  document.getElementById('closeEditModal')?.addEventListener('click', closeEditModal);
  document.getElementById('cancelEditBtn')?.addEventListener('click', closeEditModal);

  initChannelCreationForm();
  initUploadForm();
  initSettingsForms();
  initSettingsTabs();
});

function handleNavClick(page) {
  if (page === "home") {
    showPage("home");
    window.showEmptyState?.();
    return;
  }
  if (page === "my-channel") {
    const user = Auth.getUser();
    if (!user) { openAuthModal("signin"); return; }
    goToMyChannel();
    return;
  }
  if (page === "upload-trigger") {
    const user = Auth.getUser();
    if (!user) { openAuthModal("signin"); return; }
    goToMyChannel();
    return;
  }

  if (page === "history") {
    const user = Auth.getUser();
    if (!user) {
      openAuthModal("signin");
      return;
    }
    showPage("history");
    loadWatchHistory();
    return;
  }

  if (page === "liked") {
    const user = Auth.getUser();
    if (!user) { openAuthModal("signin"); return; }
    showPage("liked");
    loadLikedVideos();
    return;
  }

  if (page === "subscriptions") {
    const user = Auth.getUser();
    if (!user) {
      openAuthModal("signin");
      return;
    }
    showPage("subscriptions");
    loadSubscriptionsFeed();
    return;
  }

  if (page === "settings") {
    const user = Auth.getUser();
    if (!user) { openAuthModal("signin"); return; }
    showPage("settings");
    loadSettings();
    return;
  }

  showPage("home");
  if (typeof showToast === "function") showToast("This section is coming soon.", "info");
}

// ============================================================
// MY CHANNEL FLOW
// ============================================================
async function goToMyChannel() {
  const user = Auth.getUser();
  if (!user) { openAuthModal("signin"); return; }

  try {
    const res = await apiFetch(`${API_CHANNEL}/my`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    if (data.hasChannel) {
      showChannelPage(user.id);
    } else {
      showChannelCreation();
    }
  } catch (err) {
    showToast(err.message || "Could not load channel info.", "error");
  }
}

// ============================================================
// CHANNEL CREATION PAGE
// ============================================================
function showChannelCreation() {
  showPage("channelCreation");
  clearFormMessage("channelCreateMsg");
}

function initChannelCreationForm() {
  document.getElementById("channelAvatarInput")?.addEventListener("change", function () {
    previewImage(this, "avatarPreview", "round");
  });
  document.getElementById("channelCoverInput")?.addEventListener("change", function () {
    previewImage(this, "coverPreview", "cover");
  });

  document.getElementById("channelCreateForm")?.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearFormMessage("channelCreateMsg");

    const channelName = document.getElementById("channelNameInput").value.trim();
    if (!channelName) {
      setFormMessage("channelCreateMsg", "Channel name is required.", "error");
      return;
    }

    const formData = new FormData();
    formData.append("channelName", channelName);
    formData.append("channelDescription", document.getElementById("channelDescInput").value.trim());

    const avatarFile = document.getElementById("channelAvatarInput").files[0];
    const coverFile = document.getElementById("channelCoverInput").files[0];
    if (avatarFile) formData.append("avatar", avatarFile);
    if (coverFile) formData.append("cover", coverFile);

    setBtnLoading("channelCreateSubmit", true);
    try {
      const res = await apiFetch(`${API_CHANNEL}/create`, { method: "POST", body: formData, noJson: true });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      showToast("Channel created! 🎉");
      const user = Auth.getUser();
      showChannelPage(user.id);
    } catch (err) {
      setFormMessage("channelCreateMsg", err.message || "Failed to create channel.", "error");
    } finally {
      setBtnLoading("channelCreateSubmit", false);
    }
  });
}

// ============================================================
// SUBSCRIBE HELPER (real API)
// ============================================================
async function toggleSubscribe(channelId, buttonElement, onUpdate) {
  if (!Auth.getUser()) { openAuthModal("signin"); return false; }
  try {
    const res = await apiFetch(`${API_CHANNEL}/subscribe/${channelId}`, { method: "POST", noJson: false });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    // Update button UI
    const isSubscribed = data.subscribed;
    buttonElement.textContent = isSubscribed ? "Subscribed" : "Subscribe";
    buttonElement.classList.toggle("subscribed", isSubscribed);
    if (onUpdate) onUpdate(data.subscribers);
    return isSubscribed;
  } catch (err) {
    showToast(err.message || "Subscription failed.", "error");
    return false;
  }
}

async function getSubscriptionStatus(channelId) {
  if (!Auth.getUser()) return false;
  try {
    const res = await apiFetch(`${API_CHANNEL}/is-subscribed/${channelId}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    return data.subscribed;
  } catch (err) {
    console.warn("Could not check subscription:", err);
    return false;
  }
}

// ============================================================
// CHANNEL PAGE
// ============================================================
let _currentChannelUserId = null;
let _channelAllVideos = [];

async function showChannelPage(userId) {
  _currentChannelUserId = userId;
  showPage("channel");

  document.getElementById("channelVideoGrid").innerHTML = "";
  document.getElementById("channelEmpty").style.display = "none";
  document.getElementById("channelActionsEl").innerHTML = "";

  try {
    const res = await apiFetch(`${API_CHANNEL}/${userId}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    renderChannelHeader(data.channel);

    const vRes = await apiFetch(`${API_VIDEO}/channel/${userId}`);
    const vData = await vRes.json();
    if (!vRes.ok) throw new Error(vData.message);
    _channelAllVideos = vData.videos || [];
    renderChannelVideos(_channelAllVideos, "videos");

    const me = Auth.getUser();
    const actionsEl = document.getElementById("channelActionsEl");
    if (me && me.id === userId) {
      // Owner: Upload button
      const uploadBtn = document.createElement("button");
      uploadBtn.className = "upload-video-btn";
      uploadBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Upload';
      uploadBtn.addEventListener("click", () => showUploadPage());
      actionsEl.appendChild(uploadBtn);
    } else {
      // Visitor: Subscribe button (real)
      const subBtn = document.createElement("button");
      subBtn.className = "subscribe-btn";
      subBtn.textContent = "Subscribe";
      // Check initial subscription status
      const isSub = await getSubscriptionStatus(userId);
      if (isSub) {
        subBtn.textContent = "Subscribed";
        subBtn.classList.add("subscribed");
      }
      subBtn.addEventListener("click", async () => {
        await toggleSubscribe(userId, subBtn, (newSubCount) => {
          // Update subscriber count in header
          const statsEl = document.getElementById("channelStatsEl");
          const currentText = statsEl.textContent;
          const match = currentText.match(/^([\d.KMB]+)\s+subscribers/);
          if (match) {
            statsEl.textContent = `${fmtNum(newSubCount)} subscribers · ${_channelAllVideos.length} video${_channelAllVideos.length !== 1 ? "s" : ""}`;
          }
        });
      });
      actionsEl.appendChild(subBtn);
    }
  } catch (err) {
    showToast(err.message || "Could not load channel.", "error");
    showPage("home");
  }
}

function renderChannelHeader(channel) {
  const coverEl = document.getElementById("channelCoverEl");
  if (channel.channelCover) {
    coverEl.style.backgroundImage = `url(${UPLOADS}${channel.channelCover})`;
    coverEl.style.backgroundSize = "cover";
    coverEl.style.backgroundPosition = "center";
  }

  const avatarEl = document.getElementById("channelAvatarEl");
  if (channel.channelAvatar) {
    avatarEl.innerHTML = `<img src="${UPLOADS}${channel.channelAvatar}" alt="avatar" />`;
  } else {
    avatarEl.style.background = avatarBgColor(channel.channelName || channel.username);
    avatarEl.textContent = getInitials2(channel.channelName || channel.username);
  }

  document.getElementById("channelNameEl").textContent = channel.channelName || channel.username;
  document.getElementById("channelDescEl").textContent = channel.channelDescription || "";
  document.getElementById("channelStatsEl").textContent =
    `${fmtNum(channel.subscribers)} subscribers · ${channel.videoCount} video${channel.videoCount !== 1 ? "s" : ""}`;
}

function renderChannelVideos(videos, tab) {
  const grid = document.getElementById("channelVideoGrid");
  const empty = document.getElementById("channelEmpty");
  grid.innerHTML = "";

  const filtered = tab === "shorts"
    ? videos.filter(v => v.isShort)
    : videos.filter(v => !v.isShort);

  if (!filtered.length) {
    empty.style.display = "block";
    return;
  }
  empty.style.display = "none";

  const me = Auth.getUser();
  const isOwner = me && me.id === _currentChannelUserId;

  filtered.forEach((v, i) => {
    const card = createRealVideoCard(v);
    if (isOwner) {
      // Add delete button overlay on the card
      const deleteBtn = document.createElement("button");
      deleteBtn.className = "video-card__delete-btn";
      deleteBtn.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
      deleteBtn.title = "Delete video";
      deleteBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (confirm(`Delete "${v.title}"? This cannot be undone.`)) {
          await deleteVideo(v._id);
          // Refresh channel videos
          const vRes = await apiFetch(`${API_VIDEO}/channel/${_currentChannelUserId}`);
          const vData = await vRes.json();
          if (vRes.ok) {
            _channelAllVideos = vData.videos || [];
            renderChannelVideos(_channelAllVideos, tab);
          }
        }

      });

      const editBtn = document.createElement("button");
      editBtn.className = "video-card__edit-btn";
      editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
      editBtn.title = "Edit video";
      editBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await openEditVideoModal(v._id);
      });

      card.style.position = "relative";
      card.appendChild(editBtn);
      card.style.position = "relative";
      card.appendChild(deleteBtn);
    }
    card.style.opacity = "0";
    card.style.transform = "translateY(10px)";
    card.style.transition = `opacity 180ms ease ${i * 35}ms, transform 180ms ease ${i * 35}ms`;
    grid.appendChild(card);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      card.style.opacity = "1";
      card.style.transform = "translateY(0)";
    }));
  });
}

function filterChannelGrid(tab) {
  renderChannelVideos(_channelAllVideos, tab);
}

// ============================================================
// DELETE VIDEO
// ============================================================
async function deleteVideo(videoId) {
  try {
    const res = await apiFetch(`${API_VIDEO}/${videoId}`, { method: "DELETE", noJson: false });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    showToast("Video deleted.");
  } catch (err) {
    showToast(err.message || "Failed to delete video.", "error");
  }
}

// ============================================================
// VIDEO CARD (with play navigation)
// ============================================================
function createRealVideoCard(video) {
  const card = document.createElement("article");
  card.className = "video-card";
  card.setAttribute("role", "button");
  card.setAttribute("tabindex", "0");

  const thumbSrc = video.thumbnailUrl
    ? `${UPLOADS}${video.thumbnailUrl}`
    : null;

  const ownerName = video.owner?.channelName || video.owner?.username || "Unknown";
  const duration = formatDuration(video.duration);
  const views = fmtNum(video.views);

  card.innerHTML = `
    <div class="video-card__thumb">
      ${thumbSrc
      ? `<img src="${thumbSrc}" alt="${escapeHTML(video.title)}" style="width:100%;height:100%;object-fit:cover;" />`
      : `<div class="video-card__thumb-bg" style="background:${avatarBgColor(video.title)}"><i class="fa-solid fa-play"></i></div>`
    }
      <span class="video-card__duration">${duration}</span>
      ${video.isShort ? '<span class="video-card__short-badge">SHORT</span>' : ''}
    </div>
    <div class="video-card__info">
      <div class="video-card__avatar" style="background:${avatarBgColor(ownerName)}">${getInitials2(ownerName)}</div>
      <div class="video-card__meta">
        <p class="video-card__title">${escapeHTML(video.title)}</p>
        <p class="video-card__channel">${escapeHTML(ownerName)}</p>
        <p class="video-card__stats">${views} views &bull; ${timeAgo(video.uploadDate)}</p>
      </div>
    </div>
  `;

  const play = () => {
    console.log("play() called with video._id:", video._id);
    window.loadWatchPage(video._id);
  };
  card.addEventListener("click", play);
  card.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(); } });
  return card;
}

// ============================================================
// WATCH PAGE (with real subscribe)
// ============================================================
let currentVideoId = null;

window.loadWatchPage = async function (videoId) {
  console.log("loadWatchPage called with videoId:", videoId);

  // Pause any currently playing video before loading new one
  const existingPlayer = document.getElementById("watchVideoPlayer");
  if (existingPlayer) {
    existingPlayer.pause();
    existingPlayer.src = "";
  }

  currentVideoId = videoId;
  showPage("watch");

  // Helper to safely set text content
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
    else console.warn(`Element #${id} not found`);
  };
  const setHTML = (id, html) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
    else console.warn(`Element #${id} not found`);
  };

  setText("watchTitle", "Loading...");
  setText("watchViews", "");
  setText("watchLikes", "0");
  setText("watchDislikes", "0");
  setHTML("watchDescription", "");
  setHTML("watchChannelBar", "");
  setHTML("watchRecommendations", '<div class="empty-state__sub">Loading recommendations...</div>');

  try {
    const res = await fetch(`${API_VIDEO}/${videoId}`);
    if (!res.ok) throw new Error("Video not found");
    const data = await res.json();
    const video = data.video;

    const player = document.getElementById("watchVideoPlayer");
    if (player) {
      player.pause();
      player.src = `${UPLOADS}${video.videoUrl}`;
      player.load();
      player.play().catch(() => console.log("Autoplay prevented"));
    } else {
      console.error("Player element not found");
      return;
    }

    setText("watchTitle", video.title);
    setText("watchViews", `${fmtNum(video.views)} views`);
    setText("watchLikes", fmtNum(video.likes));
    setText("watchDislikes", fmtNum(video.dislikes));

    const descEl = document.getElementById("watchDescription");
    if (descEl) {
      const descText = escapeHTML(video.description || "No description provided.").replace(/\n/g, '<br>');
      const descWrap = descEl.closest(".watch-description-wrap") || descEl.parentElement;
      descEl.innerHTML = descText;
      // Add Show more toggle if not exists
      let toggleBtn = document.getElementById("watchDescToggle");
      if (!toggleBtn && descWrap) {
        toggleBtn = document.createElement("button");
        toggleBtn.id = "watchDescToggle";
        toggleBtn.className = "watch-desc-toggle";
        toggleBtn.textContent = "Show more";
        descWrap.appendChild(toggleBtn);
        toggleBtn.addEventListener("click", () => {
          const expanded = descEl.classList.toggle("expanded");
          toggleBtn.textContent = expanded ? "Show less" : "Show more";
        });
      } else if (toggleBtn) {
        descEl.classList.remove("expanded");
        toggleBtn.textContent = "Show more";
      }
    }

    const owner = video.owner;
    const channelBar = document.getElementById("watchChannelBar");
    if (channelBar) {
      const avatarBg = avatarBgColor(owner.channelName || owner.username);
      const avatarInitials = getInitials2(owner.channelName || owner.username);
      channelBar.innerHTML = `
        <div class="watch-channel-info">
          <div class="watch-channel-avatar" style="background:${avatarBg}; background-image:url('${owner.channelAvatar ? UPLOADS + owner.channelAvatar : ''}'); background-size:cover;">
            ${!owner.channelAvatar ? avatarInitials : ''}
          </div>
          <div>
            <div class="watch-channel-name">${escapeHTML(owner.channelName || owner.username)}</div>
            <div class="watch-subscriber-count">${fmtNum(owner.subscribers)} subscribers</div>
          </div>
        </div>
        <button class="subscribe-btn" id="watchSubscribeBtn">Subscribe</button>
      `;
      const subBtn = document.getElementById("watchSubscribeBtn");
      if (subBtn) {
        const isSubscribed = await getSubscriptionStatus(owner._id);
        if (isSubscribed) {
          subBtn.textContent = "Subscribed";
          subBtn.classList.add("subscribed");
        }
        subBtn.addEventListener("click", async () => {
          await toggleSubscribe(owner._id, subBtn, (newSubCount) => {
            const subCountSpan = document.querySelector(".watch-subscriber-count");
            if (subCountSpan) subCountSpan.textContent = fmtNum(newSubCount);
            if (_currentChannelUserId === owner._id) {
              const statsEl = document.getElementById("channelStatsEl");
              if (statsEl) {
                const match = statsEl.textContent.match(/^([\d.KMB]+)\s+subscribers/);
                if (match) {
                  statsEl.textContent = `${fmtNum(newSubCount)} subscribers · ${_channelAllVideos.length} video${_channelAllVideos.length !== 1 ? "s" : ""}`;
                }
              }
            }
          });
        });
      }
    }

    loadRecommendations(owner._id, videoId);

    const likeBtn = document.getElementById("watchLikeBtn");
    const dislikeBtn = document.getElementById("watchDislikeBtn");
    const likeSpan = document.getElementById("watchLikes");
    const dislikeSpan = document.getElementById("watchDislikes");

    const updateLikeDislikeUI = (likes, dislikes) => {
      if (likeSpan) likeSpan.textContent = fmtNum(likes);
      if (dislikeSpan) dislikeSpan.textContent = fmtNum(dislikes);
    };

    if (Auth.getUser()) {
      try {
        const intRes = await apiFetch(`${API_VIDEO}/${videoId}/interaction`);
        const intData = await intRes.json();
        if (intData.interaction === 'like' && likeBtn) likeBtn.classList.add('active');
        else if (intData.interaction === 'dislike' && dislikeBtn) dislikeBtn.classList.add('active');
      } catch (e) { console.warn(e); }
    }

    if (likeBtn) {
      likeBtn.onclick = async () => {
        if (!Auth.getUser()) { openAuthModal("signin"); return; }
        try {
          const res = await apiFetch(`${API_VIDEO}/${videoId}/like`, { method: "POST", noJson: false });
          const data = await res.json();
          if (res.ok) {
            if (likeSpan) likeSpan.textContent = fmtNum(data.likes);
            if (dislikeSpan) dislikeSpan.textContent = fmtNum(data.dislikes);
            if (data.userInteraction === 'like') {
              likeBtn.classList.add('active');
              if (dislikeBtn) dislikeBtn.classList.remove('active');
            } else if (data.userInteraction === 'none') {
              likeBtn.classList.remove('active');
              if (dislikeBtn) dislikeBtn.classList.remove('active');
            }
          }
        } catch (err) { showToast("Error liking video", "error"); }
      };
    }

    if (dislikeBtn) {
      dislikeBtn.onclick = async () => {
        if (!Auth.getUser()) { openAuthModal("signin"); return; }
        try {
          const res = await apiFetch(`${API_VIDEO}/${videoId}/dislike`, { method: "POST", noJson: false });
          const data = await res.json();
          if (res.ok) {
            if (likeSpan) likeSpan.textContent = fmtNum(data.likes);
            if (dislikeSpan) dislikeSpan.textContent = fmtNum(data.dislikes);
            if (data.userInteraction === 'dislike') {
              dislikeBtn.classList.add('active');
              if (likeBtn) likeBtn.classList.remove('active');
            } else if (data.userInteraction === 'none') {
              dislikeBtn.classList.remove('active');
              if (likeBtn) likeBtn.classList.remove('active');
            }
          }
        } catch (err) { showToast("Error disliking video", "error"); }
      };
    }

    if (window.initComments) await window.initComments(videoId);
    if (window.initWatchActions) window.initWatchActions(videoId);

  } catch (err) {
    console.error(err);
    showToast(err.message || "Could not load video", "error");
    showPage("home");
  }
};

async function loadRecommendations(channelId, excludeVideoId) {
  const recContainer = document.getElementById("watchRecommendations");
  try {
    const res = await fetch(`${API_VIDEO}/channel/${channelId}`);
    const data = await res.json();
    let videos = data.videos || [];
    videos = videos.filter(v => v._id !== excludeVideoId && v.visibility === 'public').slice(0, 10);
    if (videos.length === 0) {
      recContainer.innerHTML = '<div class="empty-state__sub">No other videos from this channel.</div>';
      return;
    }
    recContainer.innerHTML = '';
    videos.forEach(v => {
      const card = document.createElement('div');
      card.className = 'recommend-card';
      card.onclick = () => window.loadWatchPage(v._id);
      card.innerHTML = `
        <div class="recommend-thumb">
          <img src="${v.thumbnailUrl ? UPLOADS + v.thumbnailUrl : 'https://via.placeholder.com/168x94?text=No+thumb'}" alt="thumbnail">
        </div>
        <div class="recommend-info">
          <div class="recommend-title">${escapeHTML(v.title)}</div>
          <div class="recommend-channel">${escapeHTML(v.owner?.channelName || v.owner?.username || 'Unknown')}</div>
          <div class="recommend-stats">${fmtNum(v.views)} views</div>
        </div>
      `;
      recContainer.appendChild(card);
    });
  } catch (err) {
    recContainer.innerHTML = '<div class="empty-state__sub">Failed to load recommendations.</div>';
  }
}

// ============================================================
// UPLOAD PAGE (unchanged)
// ============================================================
function showUploadPage() {
  const user = Auth.getUser();
  if (!user) { openAuthModal("signin"); return; }
  showPage("upload");
  clearFormMessage("uploadMsg");
  document.getElementById("uploadForm")?.reset();
  document.getElementById("videoFilename").textContent = "";
  document.getElementById("thumbPreview").innerHTML = '<i class="fa-solid fa-image"></i><span>No thumbnail</span>';
  document.getElementById("uploadProgress").style.display = "none";
  document.getElementById("uploadProgressBar").style.width = "0%";
}

function initUploadForm() {
  document.getElementById("videoFileInput")?.addEventListener("change", function () {
    const f = this.files[0];
    document.getElementById("videoFilename").textContent = f ? f.name : "";
  });

  document.getElementById("thumbnailFileInput")?.addEventListener("change", function () {
    previewImage(this, "thumbPreview", "thumb");
  });

  const dz = document.getElementById("videoDropzone");
  if (dz) {
    dz.addEventListener("dragover", e => { e.preventDefault(); dz.classList.add("drag-over"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("drag-over"));
    dz.addEventListener("drop", e => {
      e.preventDefault();
      dz.classList.remove("drag-over");
      const file = e.dataTransfer.files[0];
      if (file) {
        const input = document.getElementById("videoFileInput");
        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
        document.getElementById("videoFilename").textContent = file.name;
      }
    });
  }

  document.getElementById("uploadForm")?.addEventListener("submit", handleUploadSubmit);
}

async function handleUploadSubmit(e) {
  e.preventDefault();
  clearFormMessage("uploadMsg");

  const videoFile = document.getElementById("videoFileInput").files[0];
  if (!videoFile) {
    setFormMessage("uploadMsg", "Please select a video file.", "error");
    return;
  }
  const title = document.getElementById("uploadTitle").value.trim();
  if (!title) {
    setFormMessage("uploadMsg", "Title is required.", "error");
    return;
  }

  const formData = new FormData();
  formData.append("video", videoFile);
  formData.append("title", title);
  formData.append("description", document.getElementById("uploadDesc").value.trim());
  formData.append("tags", document.getElementById("uploadTags").value.trim());
  formData.append("category", document.getElementById("uploadCategory").value);
  formData.append("visibility", document.querySelector("input[name='visibility']:checked")?.value || "public");
  formData.append("isShort", document.getElementById("isShortToggle").checked ? "true" : "false");

  const thumbFile = document.getElementById("thumbnailFileInput").files[0];
  if (thumbFile) formData.append("thumbnail", thumbFile);

  const progressWrap = document.getElementById("uploadProgress");
  const progressBar = document.getElementById("uploadProgressBar");
  const progressLbl = document.getElementById("uploadProgressLabel");
  progressWrap.style.display = "block";
  progressBar.style.width = "0%";

  setBtnLoading("uploadSubmit", true);

  try {
    const result = await uploadWithProgress(
      `${API_VIDEO}/upload`,
      formData,
      Auth.getToken(),
      (pct) => {
        progressBar.style.width = `${pct}%`;
        progressLbl.textContent = `${pct}%`;
      }
    );

    if (!result.ok) throw new Error(result.data.message || "Upload failed.");

    progressBar.style.width = "100%";
    progressLbl.textContent = "100%";
    showToast("Video uploaded! 🎬");

    setTimeout(() => {
      const user = Auth.getUser();
      if (user) showChannelPage(user.id);
    }, 800);

  } catch (err) {
    setFormMessage("uploadMsg", err.message || "Upload failed.", "error");
    progressWrap.style.display = "none";
  } finally {
    setBtnLoading("uploadSubmit", false);
  }
}

function uploadWithProgress(url, formData, token, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.addEventListener("progress", e => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    });

    xhr.addEventListener("load", () => {
      try {
        const data = JSON.parse(xhr.responseText);
        resolve({ ok: xhr.status < 400, data });
      } catch {
        reject(new Error("Invalid server response."));
      }
    });

    xhr.addEventListener("error", () => reject(new Error("Network error during upload.")));
    xhr.addEventListener("timeout", () => reject(new Error("Upload timed out.")));
    xhr.timeout = 10 * 60 * 1000;
    xhr.send(formData);
  });
}

// ============================================================
// UTILITIES (unchanged)
// ============================================================
function apiFetch(url, opts = {}) {
  const token = Auth.getToken();
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (!opts.noJson) headers["Content-Type"] = "application/json";
  if (opts.body instanceof FormData) delete headers["Content-Type"];

  return fetch(url, {
    ...opts,
    headers: { ...headers, ...(opts.headers || {}) }
  });
}

function previewImage(inputEl, previewId, style) {
  const file = inputEl.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const el = document.getElementById(previewId);
    if (!el) return;
    if (style === "round" || style === "cover" || style === "thumb") {
      el.innerHTML = `<img src="${ev.target.result}" alt="preview" />`;
    }
  };
  reader.readAsDataURL(file);
}

function setFormMessage(id, text, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = `form-message ${type}`;
}

function clearFormMessage(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = "";
  el.className = "form-message";
}

function setBtnLoading(id, loading) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.disabled = loading;
  btn.classList.toggle("loading", loading);
}

function formatDuration(secs) {
  if (!secs || secs <= 0) return "0:00";
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function fmtNum(n) {
  if (!n) return "0";
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
}

function timeAgo(dateStr) {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  const months = Math.floor(days / 30);
  const years = Math.floor(days / 365);
  if (years > 0) return `${years} year${years > 1 ? "s" : ""} ago`;
  if (months > 0) return `${months} month${months > 1 ? "s" : ""} ago`;
  if (days > 0) return `${days} day${days > 1 ? "s" : ""} ago`;
  if (hours > 0) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  if (mins > 0) return `${mins} minute${mins > 1 ? "s" : ""} ago`;
  return "just now";
}

function showSkeletonCards(container, count = 6) {
  if (!container) return;
  container.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const skeleton = document.createElement('div');
    skeleton.className = 'video-card skeleton-card';
    skeleton.innerHTML = '<div class="video-card__thumb skeleton-thumb"></div><div class="skeleton-text"></div><div class="skeleton-text" style="width:70%"></div>';
    container.appendChild(skeleton);
  }
}

function getInitials2(name = "") {
  return name.split(/[\s_]+/).map(w => w[0]).join("").slice(0, 2).toUpperCase() || "?";
}

const _BG_PALETTE = ["#e53935", "#8e24aa", "#1e88e5", "#00897b", "#f4511e", "#6d4c41", "#546e7a", "#2e7d32", "#1565c0", "#ad1457"];
function avatarBgColor(name = "") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return _BG_PALETTE[Math.abs(h) % _BG_PALETTE.length];
}


window.createRealVideoCard = createRealVideoCard;
window.goToMyChannel = goToMyChannel;
window.showChannelPage = showChannelPage;
window.showUploadPage = showUploadPage;


// ============================================================
// SHORT CARD (portrait card for the home feed shorts row)
// ============================================================
function createShortCard(video, index, allShorts) {
  const card = document.createElement("article");
  card.className = "short-card";
  card.setAttribute("role", "button");
  card.setAttribute("tabindex", "0");
  card.setAttribute("aria-label", `Short: ${video.title}`);

  const thumbSrc = video.thumbnailUrl ? `${UPLOADS}${video.thumbnailUrl}` : null;
  const ownerName = video.owner?.channelName || video.owner?.username || "Unknown";
  const duration = formatDuration(video.duration);

  card.innerHTML = `
    <div class="short-card__thumb">
      ${thumbSrc
      ? `<img src="${thumbSrc}" alt="${escapeHTML(video.title)}" loading="lazy" />`
      : `<div class="short-card__thumb-bg" style="background:${avatarBgColor(video.title)}"><i class="fa-solid fa-play"></i></div>`
    }
      <span class="short-card__duration">${duration}</span>
    </div>
    <div class="short-card__info">
      <p class="short-card__title">${escapeHTML(video.title)}</p>
      <p class="short-card__channel">${escapeHTML(ownerName)}</p>
      <p class="short-card__views">${fmtNum(video.views)} views</p>
    </div>
  `;

  const open = () => openShortsPlayer(allShorts, index);
  card.addEventListener("click", open);
  card.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
  });

  return card;
}

// ============================================================
// SHORTS PLAYER (full-screen portrait overlay)
// ============================================================
let _shortsQueue = [];   // current list of shorts being played
let _shortsIndex = 0;    // index of currently playing short
let _shortsTimer = null; // progress bar animation frame

function openShortsPlayer(shorts, startIndex = 0) {
  _shortsQueue = shorts;
  _shortsIndex = startIndex;

  const overlay = document.getElementById("shortsOverlay");
  overlay.classList.add("active");
  document.body.style.overflow = "hidden";

  _loadShort(_shortsIndex);
}

function closeShortsPlayer() {
  const overlay = document.getElementById("shortsOverlay");
  const videoEl = document.getElementById("shortsVideoPlayer");

  overlay.classList.remove("active");
  document.body.style.overflow = "";

  // Stop video + clear progress animation
  videoEl.pause();
  videoEl.src = "";
  cancelAnimationFrame(_shortsTimer);
  document.getElementById("shortsProgressBar").style.width = "0%";
}

async function _loadShort(index) {
  if (index < 0 || index >= _shortsQueue.length) return;

  const video = _shortsQueue[index];
  const videoEl = document.getElementById("shortsVideoPlayer");
  const loading = document.getElementById("shortsLoading");

  // Show loading state
  loading.style.display = "flex";
  cancelAnimationFrame(_shortsTimer);
  document.getElementById("shortsProgressBar").style.width = "0%";

  // Nav buttons
  document.getElementById("shortsPrevBtn").disabled = (index === 0);
  document.getElementById("shortsNextBtn").disabled = (index === _shortsQueue.length - 1);

  // Counter
  document.getElementById("shortsCounter").textContent =
    `${index + 1} / ${_shortsQueue.length}`;

  // Title
  document.getElementById("shortsTitle").textContent = video.title;

  // Like / dislike counts
  document.getElementById("shortsLikeCount").textContent = fmtNum(video.likes || 0);
  document.getElementById("shortsDislikeCount").textContent = fmtNum(video.dislikes || 0);

  // Channel info
  const owner = video.owner || {};
  const ownerName = owner.channelName || owner.username || "Unknown";
  const avatarEl = document.getElementById("shortsChannelAvatar");
  const nameEl = document.getElementById("shortsChannelName");

  nameEl.textContent = ownerName;

  if (owner.channelAvatar) {
    avatarEl.style.backgroundImage = `url(${UPLOADS}${owner.channelAvatar})`;
    avatarEl.textContent = "";
  } else {
    avatarEl.style.backgroundImage = "";
    avatarEl.style.background = avatarBgColor(ownerName);
    avatarEl.textContent = getInitials2(ownerName);
  }

  // Subscribe button state
  const subBtn = document.getElementById("shortsSubscribeBtn");
  subBtn.textContent = "Subscribe";
  subBtn.classList.remove("subscribed");
  if (Auth.getUser() && owner._id) {
    getSubscriptionStatus(owner._id).then(isSub => {
      if (isSub) {
        subBtn.textContent = "Subscribed";
        subBtn.classList.add("subscribed");
      }
    });
  }

  // Wire up subscribe button (replace old listener by cloning)
  const newSubBtn = subBtn.cloneNode(true);
  subBtn.parentNode.replaceChild(newSubBtn, subBtn);
  newSubBtn.id = "shortsSubscribeBtn";
  newSubBtn.addEventListener("click", async () => {
    if (!Auth.getUser()) { openAuthModal("signin"); return; }
    await toggleSubscribe(owner._id, newSubBtn, () => { });
  });

  // Wire up like / dislike (clone to remove old listeners)
  _rewireShortActionBtn("shortsLikeBtn", video._id, "like", "shortsLikeCount");
  _rewireShortActionBtn("shortsDislikeBtn", video._id, "dislike", "shortsDislikeCount");

  // Load video
  videoEl.src = `${UPLOADS}${video.videoUrl}`;
  videoEl.load();

  videoEl.oncanplay = () => {
    loading.style.display = "none";
    videoEl.play().catch(() => { });
    _startProgressBar(videoEl);
  };

  videoEl.onerror = () => {
    loading.style.display = "none";
    if (typeof showToast === "function") showToast("Could not load this short.", "error");
  };

  // Auto-advance when video ends
  videoEl.onended = () => {
    if (_shortsIndex < _shortsQueue.length - 1) {
      _shortsIndex++;
      _loadShort(_shortsIndex);
    } else {
      // Last short — loop back to start of progress bar
      document.getElementById("shortsProgressBar").style.width = "0%";
    }
  };
}

function _rewireShortActionBtn(btnId, videoId, action, countSpanId) {
  const old = document.getElementById(btnId);
  const btn = old.cloneNode(true);
  old.parentNode.replaceChild(btn, old);
  btn.id = btnId;

  btn.addEventListener("click", async () => {
    if (!Auth.getUser()) { openAuthModal("signin"); return; }
    try {
      const res = await apiFetch(`${API_VIDEO}/${videoId}/${action}`, { method: "POST", noJson: false });
      const data = await res.json();
      if (res.ok) {
        document.getElementById("shortsLikeCount").textContent = fmtNum(data.likes);
        document.getElementById("shortsDislikeCount").textContent = fmtNum(data.dislikes);
        // Update button active states for shorts (optional styling)
        const likeBtn = document.getElementById("shortsLikeBtn");
        const dislikeBtn = document.getElementById("shortsDislikeBtn");
        if (action === 'like') {
          if (data.userInteraction === 'like') {
            likeBtn.classList.add('active');
            dislikeBtn.classList.remove('active');
          } else if (data.userInteraction === 'none') {
            likeBtn.classList.remove('active');
            dislikeBtn.classList.remove('active');
          }
        } else {
          if (data.userInteraction === 'dislike') {
            dislikeBtn.classList.add('active');
            likeBtn.classList.remove('active');
          } else if (data.userInteraction === 'none') {
            dislikeBtn.classList.remove('active');
            likeBtn.classList.remove('active');
          }
        }
      }
    } catch { /* silent */ }
  });
}

function _startProgressBar(videoEl) {
  const bar = document.getElementById("shortsProgressBar");
  cancelAnimationFrame(_shortsTimer);

  function tick() {
    if (!videoEl.duration) { _shortsTimer = requestAnimationFrame(tick); return; }
    const pct = (videoEl.currentTime / videoEl.duration) * 100;
    bar.style.width = `${pct}%`;
    if (!videoEl.paused && !videoEl.ended) {
      _shortsTimer = requestAnimationFrame(tick);
    }
  }
  _shortsTimer = requestAnimationFrame(tick);
}

// ── Bind static overlay buttons on DOMContentLoaded ──────────
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("shortsCloseBtn")
    ?.addEventListener("click", closeShortsPlayer);

  document.getElementById("shortsPrevBtn")
    ?.addEventListener("click", () => {
      if (_shortsIndex > 0) { _shortsIndex--; _loadShort(_shortsIndex); }
    });

  document.getElementById("shortsNextBtn")
    ?.addEventListener("click", () => {
      if (_shortsIndex < _shortsQueue.length - 1) { _shortsIndex++; _loadShort(_shortsIndex); }
    });

  document.getElementById("likedHomeBtn")?.addEventListener("click", () => {
    showPage("home");
    window.showEmptyState?.();
  });

  // Keyboard: Escape = close, ArrowUp = prev, ArrowDown = next
  document.addEventListener("keydown", e => {
    const overlay = document.getElementById("shortsOverlay");
    if (!overlay?.classList.contains("active")) return;
    if (e.key === "Escape") closeShortsPlayer();
    if (e.key === "ArrowUp" && _shortsIndex > 0) { _shortsIndex--; _loadShort(_shortsIndex); }
    if (e.key === "ArrowDown" && _shortsIndex < _shortsQueue.length - 1) { _shortsIndex++; _loadShort(_shortsIndex); }
  });

  // Swipe support (touch)
  let _touchStartY = 0;
  const overlay = document.getElementById("shortsOverlay");
  overlay?.addEventListener("touchstart", e => { _touchStartY = e.touches[0].clientY; }, { passive: true });
  overlay?.addEventListener("touchend", e => {
    const dy = _touchStartY - e.changedTouches[0].clientY;
    if (Math.abs(dy) < 50) return;           // ignore tiny swipes
    if (dy > 0 && _shortsIndex < _shortsQueue.length - 1) { _shortsIndex++; _loadShort(_shortsIndex); }
    if (dy < 0 && _shortsIndex > 0) { _shortsIndex--; _loadShort(_shortsIndex); }
  }, { passive: true });
});

// Expose for script.js
window.createShortCard = createShortCard;
window.openShortsPlayer = openShortsPlayer;

// ============================================================
// COMMENTS SYSTEM
// ============================================================

let _currentCommentVideoId = null;

// ── Called from loadWatchPage after video loads ───────────────
async function initComments(videoId) {
  _currentCommentVideoId = videoId;

  const section = document.getElementById("commentsSection");
  const postRow = document.getElementById("commentPostRow");
  const signInPrm = document.getElementById("commentSignInPrompt");
  if (!section) return;

  section.style.display = "block";

  // Show correct input vs sign-in prompt
  const user = Auth.getUser();
  if (user) {
    postRow.style.display = "flex";
    signInPrm.style.display = "none";

    // Set avatar for logged-in user
    const postAvatar = document.getElementById("commentPostAvatar");
    postAvatar.style.background = avatarBgColor(user.username);
    postAvatar.style.backgroundImage = "";
    postAvatar.textContent = getInitials2(user.username);
  } else {
    postRow.style.display = "none";
    signInPrm.style.display = "flex";
  }

  // Wire sign-in link
  const signInLink = document.getElementById("commentSignInLink");
  if (signInLink) {
    signInLink.onclick = () => openAuthModal("signin");
  }

  // Wire comment input expand/collapse
  _initCommentInput(videoId);

  // Load existing comments
  await loadComments(videoId);
}

// ── Load and render comments list ────────────────────────────
async function loadComments(videoId) {
  const list = document.getElementById("commentsList");
  const countEl = document.getElementById("commentCount");
  if (!list) return;

  list.innerHTML = '<div class="comments-loading"><div class="loading-spinner"></div></div>';

  try {
    const res = await fetch(`${API_VIDEO}/${videoId}/comments`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);

    const comments = data.comments || [];
    if (countEl) countEl.textContent = comments.length;

    if (comments.length === 0) {
      list.innerHTML = `
        <div class="comments-empty">
          <i class="fa-regular fa-comment"></i>
          <p>No comments yet. Be the first to comment!</p>
        </div>`;
      return;
    }

    list.innerHTML = "";
    const me = Auth.getUser();
    comments.forEach(c => {
      const el = _buildCommentEl(c, me, videoId);
      list.appendChild(el);
    });
  } catch (err) {
    list.innerHTML = `<div class="comments-empty"><i class="fa-solid fa-circle-exclamation"></i><p>Failed to load comments.</p></div>`;
  }
}

// ── Build a single comment DOM element ───────────────────────
function _buildCommentEl(comment, me, videoId) {
  const item = document.createElement("div");
  item.className = "comment-item";
  item.dataset.commentId = comment._id;

  const author = comment.author || {};
  const name = author.channelName || author.username || "Unknown";
  const avatarBg = avatarBgColor(name);
  const initials = getInitials2(name);
  const avatarImg = author.channelAvatar
    ? `style="background-image:url('${UPLOADS}${author.channelAvatar}');background-color:transparent;"`
    : `style="background:${avatarBg};"`;

  const isOwner = me && (me.id === author._id || me.id === author.id);

  item.innerHTML = `
    <div class="comment-avatar" ${avatarImg} title="${escapeHTML(name)}">
      ${author.channelAvatar ? '' : initials}
    </div>
    <div class="comment-body">
      <div class="comment-meta">
        <span class="comment-author">${escapeHTML(name)}</span>
        <span class="comment-time">${timeAgo(comment.createdAt)}</span>
      </div>
      <p class="comment-text">${escapeHTML(comment.text)}</p>
    </div>
    ${isOwner
      ? `<button class="comment-delete-btn" title="Delete comment"><i class="fa-solid fa-trash-can"></i></button>`
      : ''}
  `;

  // Delete handler
  if (isOwner) {
    item.querySelector(".comment-delete-btn").addEventListener("click", async () => {
      if (!confirm("Delete this comment?")) return;
      await _deleteComment(videoId, comment._id, item);
    });
  }

  return item;
}

// ── Delete a comment ─────────────────────────────────────────
async function _deleteComment(videoId, commentId, itemEl) {
  try {
    const res = await apiFetch(`${API_VIDEO}/${videoId}/comments/${commentId}`, { method: "DELETE", noJson: false });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);

    // Animate out then remove
    itemEl.style.transition = "opacity 200ms, transform 200ms";
    itemEl.style.opacity = "0";
    itemEl.style.transform = "translateX(-10px)";
    setTimeout(() => {
      itemEl.remove();
      // Update count
      const countEl = document.getElementById("commentCount");
      const listEl = document.getElementById("commentsList");
      const remaining = listEl?.querySelectorAll(".comment-item").length || 0;
      if (countEl) countEl.textContent = remaining;
      if (remaining === 0) {
        listEl.innerHTML = `<div class="comments-empty"><i class="fa-regular fa-comment"></i><p>No comments yet. Be the first to comment!</p></div>`;
      }
    }, 200);
    showToast("Comment deleted.");
  } catch (err) {
    showToast(err.message || "Failed to delete comment.", "error");
  }
}

// ── Comment input: expand on focus, auto-resize ──────────────
function _initCommentInput(videoId) {
  const input = document.getElementById("commentInput");
  const actions = document.getElementById("commentInputActions");
  const cancelBtn = document.getElementById("commentCancelBtn");
  const submitBtn = document.getElementById("commentSubmitBtn");
  const charCount = document.getElementById("commentCharCount");

  if (!input) return;

  // Clone to remove any old listeners from previous video
  const newInput = input.cloneNode(true);
  input.parentNode.replaceChild(newInput, input);

  function autoResize() {
    newInput.style.height = "auto";
    newInput.style.height = newInput.scrollHeight + "px";
  }

  newInput.addEventListener("focus", () => {
    actions.style.display = "flex";
  });

  newInput.addEventListener("input", () => {
    autoResize();
    const len = newInput.value.length;
    charCount.textContent = `${len} / 1000`;
    submitBtn.disabled = len === 0;
  });

  cancelBtn.onclick = () => {
    newInput.value = "";
    newInput.style.height = "";
    actions.style.display = "none";
    submitBtn.disabled = true;
    charCount.textContent = "0 / 1000";
    newInput.blur();
  };

  submitBtn.onclick = async () => {
    const text = newInput.value.trim();
    if (!text) return;

    submitBtn.disabled = true;
    submitBtn.textContent = "Posting...";

    try {
      const res = await apiFetch(`${API_VIDEO}/${videoId}/comments`, {
        method: "POST",
        noJson: false,
        body: JSON.stringify({ text })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      // Prepend new comment to list
      const list = document.getElementById("commentsList");
      const empty = list.querySelector(".comments-empty");
      if (empty) empty.remove();

      const me = Auth.getUser();
      const el = _buildCommentEl(data.comment, me, videoId);

      // Animate in
      el.style.opacity = "0";
      el.style.transform = "translateY(-8px)";
      el.style.transition = "opacity 200ms ease, transform 200ms ease";
      list.prepend(el);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.opacity = "1";
        el.style.transform = "translateY(0)";
      }));

      // Update count
      const countEl = document.getElementById("commentCount");
      if (countEl) countEl.textContent = (parseInt(countEl.textContent) || 0) + 1;

      // Reset input
      newInput.value = "";
      newInput.style.height = "";
      actions.style.display = "none";
      charCount.textContent = "0 / 1000";
      submitBtn.disabled = true;

      showToast("Comment posted!");
    } catch (err) {
      showToast(err.message || "Failed to post comment.", "error");
      submitBtn.disabled = false;
    } finally {
      submitBtn.textContent = "Comment";
    }
  };
}

// Expose so loadWatchPage can call it
window.initComments = initComments;
// ============================================================
// 1. CATEGORY CHIPS — filter home feed
// ============================================================
(function initCategoryChips() {
  document.addEventListener("DOMContentLoaded", () => {
    const chips = document.querySelectorAll(".chip");
    if (!chips.length) return;

    chips.forEach(chip => {
      chip.addEventListener("click", () => {
        // Toggle active state
        chips.forEach(c => c.classList.remove("chip--active"));
        chip.classList.add("chip--active");

        const cat = chip.dataset.cat;
        filterFeedByCategory(cat);
      });
    });
  });
})();

function filterFeedByCategory(cat) {
  // Filter regular video cards in #videoGrid
  const grid = document.getElementById("videoGrid");
  if (!grid) return;

  const cards = grid.querySelectorAll(".video-card");
  cards.forEach(card => {
    if (cat === "all") {
      card.style.display = "";
    } else {
      const cardCat = (card.dataset.category || "").toLowerCase();
      const catLower = cat.toLowerCase();
      card.style.display = (cardCat === catLower) ? "" : "none";
    }
  });

  // Show/hide no-results if all filtered out
  const visible = [...cards].filter(c => c.style.display !== "none");
  let noRes = grid.querySelector(".no-results--filter");
  if (visible.length === 0 && cat !== "all") {
    if (!noRes) {
      noRes = document.createElement("div");
      noRes.className = "no-results no-results--filter";
      noRes.style.gridColumn = "1/-1";
      noRes.innerHTML = `<i class="fa-solid fa-filter-circle-xmark"></i><p>No videos in this category yet.</p>`;
      grid.appendChild(noRes);
    }
    noRes.style.display = "";
  } else if (noRes) {
    noRes.style.display = "none";
  }
}

// Patch createRealVideoCard to store category on the DOM element
const _origCreateCard = window.createRealVideoCard;
window.createRealVideoCard = function (video) {
  const card = _origCreateCard(video);
  if (card && video.category) card.dataset.category = video.category;
  return card;
};

// ============================================================
// 2. NOTIFICATION BELL — show when logged in
// ============================================================
window.onAuthStateChange = (function (_orig) {
  return function (isLoggedIn) {
    if (_orig) _orig(isLoggedIn);
    const bell = document.getElementById("notifBtn");
    if (bell) bell.style.display = isLoggedIn ? "grid" : "none";
  };
})(window.onAuthStateChange);

// ============================================================
// 3. SIDEBAR SUBSCRIPTIONS LIST
// ============================================================
async function loadSidebarSubscriptions() {
  const section = document.getElementById("sidebarSubsSection");
  const list = document.getElementById("sidebarSubsList");
  if (!section || !list) return;

  const user = Auth.getUser();
  if (!user) { section.style.display = "none"; return; }

  try {
    const res = await apiFetch(`${API_CHANNEL}/my`);
    const data = await res.json();
    if (!res.ok || !data.channel) { section.style.display = "none"; return; }

    // Fetch the user doc to get subscribedTo IDs
    const meRes = await apiFetch(`http://localhost:5000/api/auth/me`);
    const meData = await meRes.json();
    const subIds = meData.subscribedTo || [];

    if (!subIds.length) { section.style.display = "none"; return; }

    section.style.display = "block";
    list.innerHTML = "";

    // Fetch each subscribed channel (max 8 in sidebar)
    const toShow = subIds.slice(0, 8);
    for (const id of toShow) {
      try {
        const cRes = await fetch(`${API_CHANNEL}/${id}`);
        const cData = await cRes.json();
        if (!cRes.ok) continue;
        const ch = cData.channel;
        const li = document.createElement("li");
        li.className = "nav-item";

        const avatarBg = avatarBgColor(ch.channelName || ch.username);
        const initials = getInitials2(ch.channelName || ch.username);
        const avatarImg = ch.channelAvatar
          ? `<img src="${UPLOADS}${ch.channelAvatar}" alt="${escapeHTML(ch.channelName)}" />`
          : initials;

        li.innerHTML = `
          <div class="sidebar-sub-item" data-uid="${ch.userId}">
            <div class="sidebar-sub-avatar" style="background:${avatarBg}">${avatarImg}</div>
            <span class="sidebar-sub-name">${escapeHTML(ch.channelName || ch.username)}</span>
          </div>`;

        li.querySelector(".sidebar-sub-item").addEventListener("click", () => {
          showChannelPage(ch.userId);
        });
        list.appendChild(li);
      } catch { /* skip failed channel */ }
    }
  } catch { section.style.display = "none"; }
}

// Reload sidebar subs on auth state change
const _origAuthChange = window.onAuthStateChange;
window.onAuthStateChange = function (isLoggedIn) {
  if (_origAuthChange) _origAuthChange(isLoggedIn);
  if (isLoggedIn) {
    loadSidebarSubscriptions();
  } else {
    const section = document.getElementById("sidebarSubsSection");
    if (section) section.style.display = "none";
  }
};

// Also load on page init if already logged in
document.addEventListener("DOMContentLoaded", () => {
  if (Auth.isLoggedIn()) loadSidebarSubscriptions();
});

// Re-expose so subscribe actions can refresh sidebar
window.loadSidebarSubscriptions = loadSidebarSubscriptions;

// ============================================================
// 4. WATCH PAGE — SHARE & SAVE BUTTONS
// ============================================================
let _currentWatchVideoId = null;
let _savedVideoIds = new Set(
  JSON.parse(localStorage.getItem("ov_saved") || "[]")
);

function initWatchActions(videoId, videoUrl) {
  _currentWatchVideoId = videoId;

  // ── Share button ──────────────────────────────────────────
  const shareBtn = document.getElementById("watchShareBtn");
  if (shareBtn) {
    // Remove old listener by cloning
    const newShare = shareBtn.cloneNode(true);
    shareBtn.parentNode.replaceChild(newShare, shareBtn);
    newShare.addEventListener("click", () => openShareToast(videoId));
  }

  // ── Save / Bookmark button ────────────────────────────────
  const saveBtn = document.getElementById("watchSaveBtn");
  if (saveBtn) {
    const newSave = saveBtn.cloneNode(true);
    saveBtn.parentNode.replaceChild(newSave, saveBtn);

    const isSaved = _savedVideoIds.has(videoId);
    _updateSaveBtn(newSave, isSaved);

    newSave.addEventListener("click", () => {
      const nowSaved = _savedVideoIds.has(videoId);
      if (nowSaved) {
        _savedVideoIds.delete(videoId);
        _updateSaveBtn(newSave, false);
        if (typeof showToast === "function") showToast("Removed from saved videos.");
      } else {
        _savedVideoIds.add(videoId);
        _updateSaveBtn(newSave, true);
        if (typeof showToast === "function") showToast("Saved to your library.");
      }
      localStorage.setItem("ov_saved", JSON.stringify([..._savedVideoIds]));
    });
  }
}

function _updateSaveBtn(btn, saved) {
  btn.classList.toggle("saved", saved);
  btn.innerHTML = saved
    ? `<i class="fa-solid fa-bookmark"></i> Saved`
    : `<i class="fa-regular fa-bookmark"></i> Save`;
}

function openShareToast(videoId) {
  // Remove existing
  document.getElementById("shareToastEl")?.remove();

  const shareUrl = `${window.location.origin}${window.location.pathname}#watch:${videoId}`;

  const toast = document.createElement("div");
  toast.id = "shareToastEl";
  toast.className = "share-toast";
  toast.innerHTML = `
    <span style="font-weight:600;flex-shrink:0">Share</span>
    <input type="text" readonly value="${shareUrl}" id="shareUrlInput" />
    <button class="share-toast-copy" id="shareToastCopy">Copy</button>
    <button class="share-toast-close" id="shareToastClose"><i class="fa-solid fa-xmark"></i></button>
  `;
  document.body.appendChild(toast);

  // Auto-select URL
  const input = document.getElementById("shareUrlInput");
  input.select();

  // Copy button
  document.getElementById("shareToastCopy").addEventListener("click", () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      const btn = document.getElementById("shareToastCopy");
      if (btn) { btn.textContent = "Copied!"; setTimeout(() => { if (btn) btn.textContent = "Copy"; }, 2000); }
    }).catch(() => {
      document.execCommand("copy");
    });
  });

  // Close
  document.getElementById("shareToastClose").addEventListener("click", () => toast.remove());

  // Auto-close after 8s
  setTimeout(() => toast.remove(), 8000);
}

// Expose for channel.js internal use
window.initWatchActions = initWatchActions;
