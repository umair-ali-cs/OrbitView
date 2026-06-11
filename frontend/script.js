/* ============================================================
   script.js  –  ViewTube Homepage with Real Search & Random Feed
   ============================================================ */

"use strict";

// ============================================================
// DOM REFERENCES
// ============================================================
const searchForm        = document.getElementById("searchForm");
const searchInput       = document.getElementById("searchInput");
const mobileSearchForm  = document.getElementById("mobileSearchForm");
const mobileSearchInput = document.getElementById("mobileSearchInput");
const mobileSearchBtn   = document.getElementById("mobileSearchBtn");
const mobileSearchBack  = document.getElementById("mobileSearchBack");
const mobileSearchBar   = document.getElementById("mobileSearchBar");

const emptyState        = document.getElementById("emptyState");
const resultsSection    = document.getElementById("resultsSection");
const resultsLabel      = document.getElementById("resultsLabel");
const videoGrid         = document.getElementById("videoGrid");

const hamburgerBtn      = document.getElementById("hamburgerBtn");
const sidebar           = document.getElementById("sidebar");
const sidebarOverlay    = document.getElementById("sidebarOverlay");

const showMoreBtn       = document.getElementById("showMoreBtn");
const extraLinks        = document.getElementById("extraLinks");

const topSignInBtn      = document.getElementById("topSignInBtn");
const emptySignInBtn    = document.getElementById("emptySignInBtn");
const bottomSignInBtn   = document.getElementById("bottomSignInBtn");

// ============================================================
// RANDOM FEED (loads on home page)
// ============================================================
async function loadRandomFeed() {
  emptyState.style.display = "none";
  resultsSection.hidden = false;
  resultsLabel.innerHTML = "Recommended for you";
  videoGrid.innerHTML = '<div class="loading-spinner"></div>';

  try {
    const res = await fetch(`${API_VIDEO}/random?limit=30`);
    if (!res.ok) throw new Error("Failed to load feed");
    const data = await res.json();
    const videos = data.videos || [];

    if (videos.length === 0) {
      document.getElementById("shortsSection").style.display = "none";
      document.getElementById("videosSectionTitle").style.display = "none";
      videoGrid.innerHTML = `
        <div class="no-results">
          <i class="fa-solid fa-video-slash"></i>
          <p>No videos yet. Be the first to upload!</p>
        </div>
      `;
      return;
    }

    const shorts  = videos.filter(v => v.isShort);
    const regular = videos.filter(v => !v.isShort);

    const createCard  = window.createRealVideoCard;
    const createShort = window.createShortCard;
    if (!createCard) { setTimeout(loadRandomFeed, 100); return; }

    // ── Shorts section ──────────────────────────────────────
    const shortsSection = document.getElementById("shortsSection");
    const shortsGrid    = document.getElementById("shortsGrid");
    if (shorts.length > 0 && createShort) {
      shortsSection.style.display = "block";
      shortsGrid.innerHTML = "";
      shorts.forEach((s, i) => {
        const card = createShort(s, i, shorts);
        card.style.opacity = "0";
        card.style.transform = "translateY(12px)";
        card.style.transition = `opacity 200ms ease ${i * 30}ms, transform 200ms ease ${i * 30}ms`;
        shortsGrid.appendChild(card);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          card.style.opacity = "1";
          card.style.transform = "translateY(0)";
        }));
      });
    } else {
      shortsSection.style.display = "none";
    }

    // ── Regular videos ───────────────────────────────────────
    const titleEl = document.getElementById("videosSectionTitle");
    titleEl.style.display = shorts.length > 0 && regular.length > 0 ? "flex" : "none";
    videoGrid.innerHTML = "";

    if (regular.length === 0) {
      videoGrid.innerHTML = `<div class="no-results" style="grid-column:1/-1"><i class="fa-solid fa-video-slash"></i><p>No regular videos yet.</p></div>`;
      return;
    }

    regular.forEach((video, i) => {
      const card = createCard(video);
      card.style.opacity = "0";
      card.style.transform = "translateY(12px)";
      card.style.transition = `opacity 200ms ease ${i * 40}ms, transform 200ms ease ${i * 40}ms`;
      videoGrid.appendChild(card);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        card.style.opacity = "1";
        card.style.transform = "translateY(0)";
      }));
    });
  } catch (err) {
    console.error("Random feed error:", err);
    videoGrid.innerHTML = `
      <div class="no-results">
        <i class="fa-solid fa-circle-exclamation"></i>
        <p>Failed to load feed. Please refresh the page.</p>
      </div>
    `;
  }
}

// ============================================================
// SEARCH FUNCTION (calls backend)
// ============================================================
async function searchVideos(query) {
  const q = query.trim();
  if (!q) return [];

  try {
    const url = `${API_VIDEO}/search?q=${encodeURIComponent(q)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Search failed");
    const data = await res.json();
    return data.videos || [];
  } catch (err) {
    console.error("Search error:", err);
    if (typeof showToast === "function") showToast("Search failed. Please try again.", "error");
    return [];
  }
}

// ============================================================
// RENDER RESULTS (uses the same card function as channel page)
// ============================================================
async function renderResults(query) {
  resultsSection.hidden = false;
  emptyState.style.display = "none";
  videoGrid.innerHTML = '<div class="loading-spinner">Searching...</div>';
  resultsLabel.innerHTML = `Searching for "<strong>${escapeHTML(query.trim())}</strong>"...`;

  const videos = await searchVideos(query);

  if (videos.length === 0) {
    resultsLabel.innerHTML = `No results found for "<strong>${escapeHTML(query.trim())}</strong>"`;
    videoGrid.innerHTML = `
      <div class="no-results">
        <i class="fa-solid fa-circle-xmark"></i>
        <p>Try different keywords or check your spelling.</p>
      </div>
    `;
    return;
  }

  resultsLabel.innerHTML = `Showing <strong>${videos.length}</strong> result${videos.length !== 1 ? "s" : ""} for "<strong>${escapeHTML(query.trim())}</strong>"`;
  videoGrid.innerHTML = "";

  const createCard = window.createRealVideoCard;
  if (!createCard) {
    console.error("createRealVideoCard not found – make sure channel.js is loaded and exposes it.");
    videoGrid.innerHTML = '<div class="no-results"><p>Error: Video card function missing.</p></div>';
    return;
  }

  videos.forEach((video, i) => {
    const card = createCard(video);
    card.style.opacity = "0";
    card.style.transform = "translateY(12px)";
    card.style.transition = `opacity 200ms ease ${i * 40}ms, transform 200ms ease ${i * 40}ms`;
    videoGrid.appendChild(card);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        card.style.opacity = "1";
        card.style.transform = "translateY(0)";
      });
    });
  });
}

// ============================================================
// CLEAR RESULTS (show random feed instead of empty state)
// ============================================================
function showEmptyState() {
  loadRandomFeed();
}

// ============================================================
// SEARCH HANDLER
// ============================================================
async function handleSearch(inputEl) {
  const query = inputEl.value;
  if (query.trim() === "") {
    showEmptyState();
  } else {
    await renderResults(query);
  }
}

// ============================================================
// EVENT LISTENERS
// ============================================================
searchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  await handleSearch(searchInput);
  mobileSearchInput.value = searchInput.value;
});

searchInput.addEventListener("input", () => {
  if (searchInput.value.trim() === "") showEmptyState();
});

mobileSearchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  await handleSearch(mobileSearchInput);
  searchInput.value = mobileSearchInput.value;
  closeMobileSearch();
});

function openMobileSearch() {
  mobileSearchBar.classList.add("visible");
  mobileSearchInput.focus();
}
function closeMobileSearch() {
  mobileSearchBar.classList.remove("visible");
}
mobileSearchBtn.addEventListener("click", openMobileSearch);
mobileSearchBack.addEventListener("click", closeMobileSearch);

// Sidebar
function openSidebar() {
  sidebar.classList.add("open");
  sidebarOverlay.classList.add("visible");
  document.body.style.overflow = "hidden";
}
function closeSidebar() {
  sidebar.classList.remove("open");
  sidebarOverlay.classList.remove("visible");
  document.body.style.overflow = "";
}
hamburgerBtn.addEventListener("click", () => {
  sidebar.classList.contains("open") ? closeSidebar() : openSidebar();
});
sidebarOverlay.addEventListener("click", closeSidebar);
sidebar.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", () => {
    if (window.innerWidth <= 768) closeSidebar();
  });
});

// Show more / less in sidebar
showMoreBtn.addEventListener("click", (e) => {
  e.preventDefault();
  const expanded = extraLinks.classList.toggle("visible");
  const icon = showMoreBtn.querySelector("i");
  const text = showMoreBtn.querySelector("span");
  icon.className = expanded ? "fa-solid fa-chevron-up" : "fa-solid fa-chevron-down";
  text.textContent = expanded ? "Show less" : "Show more";
});

// Escape key closes overlays
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeSidebar();
    closeMobileSearch();
  }
});

// Wait for all scripts (especially channel.js) to load before loading the random feed
function initHome() {
  if (window.createRealVideoCard) {
    loadRandomFeed();
  } else {
    setTimeout(initHome, 50);
  }
}
initHome();

window.showEmptyState = showEmptyState;