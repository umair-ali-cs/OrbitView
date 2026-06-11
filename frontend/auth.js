/* ============================================================
   auth.js  –  ViewTube Frontend Authentication
   Connects to Express/MongoDB backend at http://localhost:5000
   ============================================================ */

"use strict";

// ============================================================
// CONFIG
// ============================================================
const API_BASE = "http://localhost:5000/api/auth";

// ============================================================
// STATE  (kept in memory + localStorage for persistence)
// ============================================================
const Auth = {
  /** Returns the stored JWT token or null */
  getToken() {
    return localStorage.getItem("vt_token");
  },

  /** Returns the stored user object or null */
  getUser() {
    const raw = localStorage.getItem("vt_user");
    try { return raw ? JSON.parse(raw) : null; } catch { return null; }
  },

  /** Persist auth data after successful login / signup */
  save(token, user) {
    localStorage.setItem("vt_token", token);
    localStorage.setItem("vt_user", JSON.stringify(user));
  },

  /** Clear all auth data on logout */
  clear() {
    localStorage.removeItem("vt_token");
    localStorage.removeItem("vt_user");
  },

  isLoggedIn() {
    return !!this.getToken();
  }
};

// ============================================================
// MODAL MARKUP  (injected into <body> once on load)
// ============================================================
function injectModalHTML() {
  if (document.getElementById("authOverlay")) return; // already injected

  const html = `
  <div class="auth-overlay" id="authOverlay" role="dialog" aria-modal="true" aria-labelledby="authModalTitle">
    <div class="auth-modal" id="authModal">

      <!-- Header -->
      <div class="auth-modal__header">
        <div class="auth-modal__logo">
          <i class="fa-brands fa-youtube"></i>
          <span>ViewTube</span>
        </div>
        <button class="auth-modal__close" id="authModalClose" aria-label="Close">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <!-- Tabs -->
      <div class="auth-modal__tabs" role="tablist">
        <button class="auth-tab active" id="tabSignIn" role="tab" aria-selected="true"  aria-controls="formSignIn">Sign in</button>
        <button class="auth-tab"        id="tabSignUp" role="tab" aria-selected="false" aria-controls="formSignUp">Create account</button>
      </div>

      <!-- Body -->
      <div class="auth-modal__body">

        <!-- ===== SIGN IN FORM ===== -->
        <form class="auth-form active" id="formSignIn" novalidate>
          <h2 class="auth-form__title" id="authModalTitle">Welcome back</h2>
          <p class="auth-form__subtitle">Sign in to your ViewTube account</p>

          <div id="signInMessage" class="auth-message"></div>

          <div class="auth-field">
            <label for="signInEmail">Email address</label>
            <div class="auth-input-wrap">
              <input type="email" class="auth-input" id="signInEmail" placeholder="you@example.com" autocomplete="email" required />
              <i class="fa-regular fa-envelope"></i>
            </div>
          </div>

          <div class="auth-field">
            <label for="signInPassword">Password</label>
            <div class="auth-input-wrap">
              <input type="password" class="auth-input auth-input--password" id="signInPassword" placeholder="Your password" autocomplete="current-password" required />
              <i class="fa-solid fa-lock"></i>
              <button type="button" class="toggle-pw" aria-label="Toggle password visibility" data-target="signInPassword">
                <i class="fa-regular fa-eye"></i>
              </button>
            </div>
          </div>

          <button type="submit" class="auth-submit" id="signInSubmit">
            <span class="spinner"></span>
            <span class="btn-text"><i class="fa-solid fa-right-to-bracket"></i> &nbsp;Sign in</span>
          </button>

          <div class="auth-divider">or</div>

          <p class="auth-switch">
            Don't have an account? <a id="switchToSignUp">Create one</a>
          </p>
        </form>

        <!-- ===== SIGN UP FORM ===== -->
        <form class="auth-form" id="formSignUp" novalidate>
          <h2 class="auth-form__title">Join ViewTube</h2>
          <p class="auth-form__subtitle">Create your free account</p>

          <div id="signUpMessage" class="auth-message"></div>

          <div class="auth-field">
            <label for="signUpUsername">Username</label>
            <div class="auth-input-wrap">
              <input type="text" class="auth-input" id="signUpUsername" placeholder="coolcreator123" autocomplete="username" minlength="3" required />
              <i class="fa-solid fa-at"></i>
            </div>
          </div>

          <div class="auth-field">
            <label for="signUpEmail">Email address</label>
            <div class="auth-input-wrap">
              <input type="email" class="auth-input" id="signUpEmail" placeholder="you@example.com" autocomplete="email" required />
              <i class="fa-regular fa-envelope"></i>
            </div>
          </div>

          <div class="auth-field">
            <label for="signUpPassword">Password</label>
            <div class="auth-input-wrap">
              <input type="password" class="auth-input auth-input--password" id="signUpPassword" placeholder="At least 6 characters" autocomplete="new-password" minlength="6" required />
              <i class="fa-solid fa-lock"></i>
              <button type="button" class="toggle-pw" aria-label="Toggle password visibility" data-target="signUpPassword">
                <i class="fa-regular fa-eye"></i>
              </button>
            </div>
          </div>

          <div class="auth-field">
            <label for="signUpConfirm">Confirm password</label>
            <div class="auth-input-wrap">
              <input type="password" class="auth-input auth-input--password" id="signUpConfirm" placeholder="Repeat password" autocomplete="new-password" required />
              <i class="fa-solid fa-shield-halved"></i>
              <button type="button" class="toggle-pw" aria-label="Toggle password visibility" data-target="signUpConfirm">
                <i class="fa-regular fa-eye"></i>
              </button>
            </div>
          </div>

          <button type="submit" class="auth-submit" id="signUpSubmit">
            <span class="spinner"></span>
            <span class="btn-text"><i class="fa-solid fa-user-plus"></i> &nbsp;Create account</span>
          </button>

          <div class="auth-divider">or</div>

          <p class="auth-switch">
            Already have an account? <a id="switchToSignIn">Sign in</a>
          </p>
        </form>

      </div><!-- /.auth-modal__body -->
    </div><!-- /.auth-modal -->
  </div><!-- /.auth-overlay -->
  `;

  document.body.insertAdjacentHTML("beforeend", html);
}

// ============================================================
// MODAL OPEN / CLOSE
// ============================================================
function openAuthModal(tab = "signin") {
  const overlay = document.getElementById("authOverlay");
  overlay.classList.add("visible");
  document.body.style.overflow = "hidden";
  setActiveTab(tab);
  // Focus first input
  setTimeout(() => {
    const firstInput = overlay.querySelector(".auth-form.active .auth-input");
    if (firstInput) firstInput.focus();
  }, 260);
}

function closeAuthModal() {
  const overlay = document.getElementById("authOverlay");
  overlay.classList.remove("visible");
  document.body.style.overflow = "";
  clearMessages();
}

function setActiveTab(tab) {
  const isSignIn = tab === "signin";
  document.getElementById("tabSignIn").classList.toggle("active", isSignIn);
  document.getElementById("tabSignUp").classList.toggle("active", !isSignIn);
  document.getElementById("formSignIn").classList.toggle("active", isSignIn);
  document.getElementById("formSignUp").classList.toggle("active", !isSignIn);
}

// ============================================================
// MESSAGES
// ============================================================
function showMessage(elId, text, type = "error") {
  const el = document.getElementById(elId);
  el.textContent = text;
  el.className = `auth-message ${type}`;
}

function clearMessages() {
  ["signInMessage", "signUpMessage"].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.textContent = ""; el.className = "auth-message"; }
  });
}

// ============================================================
// LOADING STATE
// ============================================================
function setLoading(btnId, loading) {
  const btn = document.getElementById(btnId);
  btn.disabled = loading;
  btn.classList.toggle("loading", loading);
}

// ============================================================
// API CALLS
// ============================================================

async function apiSignIn(email, password) {
  const res = await fetch(`${API_BASE}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Login failed.");
  return data; // { token, user }
}

async function apiSignUp(username, email, password) {
  const res = await fetch(`${API_BASE}/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Signup failed.");
  return data; // { token, user }
}

// ============================================================
// TOPBAR UI UPDATE
// ============================================================

/** Returns initials from a username, e.g. "Umair Ali" → "UA", "devmaster" → "D" */
function initials(name) {
  return name.split(/[\s_]+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
}

/** Deterministic background colour based on username */
function avatarBg(name) {
  const palette = ["#e53935", "#8e24aa", "#1e88e5", "#00897b", "#f4511e", "#6d4c41", "#546e7a"];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return palette[Math.abs(h) % palette.length];
}

function updateTopbarForLoggedIn(user) {
  // Hide all sign-in buttons
  document.querySelectorAll(".signin-btn").forEach(b => b.style.display = "none");

  // Show avatar button (or create it)
  let avatarBtn = document.getElementById("topbarAvatarBtn");
  if (!avatarBtn) {
    avatarBtn = document.createElement("button");
    avatarBtn.id = "topbarAvatarBtn";
    avatarBtn.className = "user-avatar-btn";
    avatarBtn.setAttribute("aria-label", "Account menu");
    document.querySelector(".topbar__right").appendChild(avatarBtn);

    // Dropdown
    const dropdown = buildDropdown(user);
    document.querySelector(".topbar__right").appendChild(dropdown);

    // Toggle dropdown
    avatarBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      dropdown.classList.toggle("visible");
    });
    document.addEventListener("click", () => dropdown.classList.remove("visible"));
  }

  const bg = avatarBg(user.username);
  avatarBtn.style.background = bg;
  avatarBtn.textContent = initials(user.username);
  avatarBtn.style.display = "flex";
}

function buildDropdown(user) {
  const div = document.createElement("div");
  div.className = "user-dropdown";
  div.id = "userDropdown";
  div.innerHTML = `
    <div class="user-dropdown__info">
      <div class="user-dropdown__avatar" style="background:${avatarBg(user.username)}">${initials(user.username)}</div>
      <div>
        <div class="user-dropdown__name">${escapeHTML(user.username)}</div>
        <div class="user-dropdown__email">${escapeHTML(user.email)}</div>
      </div>
    </div>
    <button class="user-dropdown__item" id="ddYourChannel">
      <i class="fa-solid fa-circle-user"></i> Your channel
    </button>
    <button class="user-dropdown__item" id="ddHistory">
      <i class="fa-solid fa-clock-rotate-left"></i> Watch history
    </button>
    <button class="user-dropdown__item user-dropdown__item--danger" id="ddSignOut">
      <i class="fa-solid fa-right-from-bracket"></i> Sign out
    </button>
  `;
  return div;
}

function updateTopbarForLoggedOut() {
  // Show sign-in buttons
  document.querySelectorAll(".signin-btn").forEach(b => b.style.display = "");

  // Remove avatar btn + dropdown
  const avatarBtn = document.getElementById("topbarAvatarBtn");
  const dropdown = document.getElementById("userDropdown");
  if (avatarBtn) avatarBtn.remove();
  if (dropdown) dropdown.remove();
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

// ============================================================
// SIGN OUT
// ============================================================
function handleSignOut() {
  Auth.clear();
  updateTopbarForLoggedOut();
  window.onAuthStateChange?.(false);
  showToast("You've been signed out.");
}

// ============================================================
// TOAST NOTIFICATION
// ============================================================
function showToast(msg, type = "info") {
  let toast = document.getElementById("vtToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "vtToast";
    Object.assign(toast.style, {
      position: "fixed", bottom: "80px", left: "50%",
      transform: "translateX(-50%)",
      background: type === "error" ? "#c62828" : "#0f0f0f",
      color: "#fff", padding: "10px 20px", borderRadius: "8px",
      fontSize: "14px", fontFamily: "'Roboto',sans-serif",
      boxShadow: "0 4px 16px rgba(0,0,0,.25)",
      zIndex: "600", whiteSpace: "nowrap",
      transition: "opacity 300ms ease",
    });
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.background = type === "error" ? "#c62828" : "#0f0f0f";
  toast.style.opacity = "1";
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.style.opacity = "0"; }, 3000);
}

// ============================================================
// FORM SUBMISSION HANDLERS
// ============================================================

async function handleSignInSubmit(e) {
  e.preventDefault();
  clearMessages();

  const email = document.getElementById("signInEmail").value.trim();
  const password = document.getElementById("signInPassword").value;

  if (!email || !password) {
    showMessage("signInMessage", "Please fill in all fields.");
    return;
  }

  setLoading("signInSubmit", true);
  try {
    const { token, user } = await apiSignIn(email, password);
    Auth.save(token, user);
    closeAuthModal();
    updateTopbarForLoggedIn(user);
    window.onAuthStateChange?.(true);
    showToast(`Welcome back, ${user.username}! 👋`);
  } catch (err) {
    showMessage("signInMessage", err.message, "error");
  } finally {
    setLoading("signInSubmit", false);
  }
}

async function handleSignUpSubmit(e) {
  e.preventDefault();
  clearMessages();

  const username = document.getElementById("signUpUsername").value.trim();
  const email = document.getElementById("signUpEmail").value.trim();
  const password = document.getElementById("signUpPassword").value;
  const confirm = document.getElementById("signUpConfirm").value;

  if (!username || !email || !password || !confirm) {
    showMessage("signUpMessage", "Please fill in all fields.");
    return;
  }
  if (username.length < 3) {
    showMessage("signUpMessage", "Username must be at least 3 characters.");
    return;
  }
  if (password.length < 6) {
    showMessage("signUpMessage", "Password must be at least 6 characters.");
    return;
  }
  if (password !== confirm) {
    showMessage("signUpMessage", "Passwords do not match.");
    return;
  }

  setLoading("signUpSubmit", true);
  try {
    const { token, user } = await apiSignUp(username, email, password);
    Auth.save(token, user);
    closeAuthModal();
    updateTopbarForLoggedIn(user);
    window.onAuthStateChange?.(true);
    showToast(`Account created! Welcome to ViewTube, ${user.username} 🎉`);
  } catch (err) {
    showMessage("signUpMessage", err.message, "error");
  } finally {
    setLoading("signUpSubmit", false);
  }
}

// ============================================================
// PASSWORD TOGGLE
// ============================================================
function bindPasswordToggles() {
  document.querySelectorAll(".toggle-pw").forEach(btn => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      const icon = btn.querySelector("i");
      if (input.type === "password") {
        input.type = "text";
        icon.className = "fa-regular fa-eye-slash";
      } else {
        input.type = "password";
        icon.className = "fa-regular fa-eye";
      }
    });
  });
}

// ============================================================
// BIND ALL EVENTS
// ============================================================
function bindAuthEvents() {
  // Close overlay on backdrop click
  document.getElementById("authOverlay").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeAuthModal();
  });

  // Close button
  document.getElementById("authModalClose").addEventListener("click", closeAuthModal);

  // Escape key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAuthModal();
  });

  // Tab switching
  document.getElementById("tabSignIn").addEventListener("click", () => setActiveTab("signin"));
  document.getElementById("tabSignUp").addEventListener("click", () => setActiveTab("signup"));
  document.getElementById("switchToSignUp").addEventListener("click", () => setActiveTab("signup"));
  document.getElementById("switchToSignIn").addEventListener("click", () => setActiveTab("signin"));

  // Form submissions
  document.getElementById("formSignIn").addEventListener("submit", handleSignInSubmit);
  document.getElementById("formSignUp").addEventListener("submit", handleSignUpSubmit);

  // Password toggles
  bindPasswordToggles();

  // Sign-out (delegated — dropdown is created dynamically)
  document.addEventListener("click", (e) => {
    if (e.target.closest("#ddSignOut")) handleSignOut();
    if (e.target.closest("#ddYourChannel")) {
      document.getElementById("userDropdown")?.classList.remove("visible");
      if (typeof window.goToMyChannel === "function") {
        window.goToMyChannel();
      } else {
        console.warn("goToMyChannel not ready, retrying in 100ms");
        setTimeout(() => {
          if (typeof window.goToMyChannel === "function") window.goToMyChannel();
          else alert("Channel function not loaded. Please refresh the page.");
        }, 100);
      }
    }
  });

  // Wire ALL existing "Sign in" buttons on the page
  document.querySelectorAll(".signin-btn, #bottomSignInBtn").forEach(btn => {
    btn.addEventListener("click", () => openAuthModal("signin"));
  });
}

// ============================================================
// INIT — runs on DOMContentLoaded
// ============================================================
function initAuth() {
  injectModalHTML();
  bindAuthEvents();

  // Restore session if token exists
  if (Auth.isLoggedIn()) {
    updateTopbarForLoggedIn(Auth.getUser());
    window.onAuthStateChange?.(true);
  }
}

document.addEventListener("DOMContentLoaded", initAuth);
