/* =========================================================
   BACK2U v4 - Real User Auth & Real-time Firestore Database
   + Automatic LocalStorage Fallback (Zero-config preview)
   + Super Admin & Admin Dashboard
   ========================================================= */

(function () {
  const STORAGE_KEYS = {
    ITEMS: "back2u_v4_items",
    CLAIMS: "back2u_v4_claims",
    NOTIFS: "back2u_v4_notifs",
    USERS: "back2u_v4_users",
    CURRENT_USER: "back2u_v4_current_user",
    FEEDBACKS: "back2u_v4_feedbacks",
    WORKSHOPS: "back2u_v4_workshops",
    CHATS: "back2u_v4_chats"
  };

  let useFirebase = false;
  let auth = null;
  let db = null;
  let unsubscribeChats = null;
  let authReady = false;
  let pendingHashView = null;

  const VALID_VIEWS = [
    "home",
    "about",
    "find",
    "map",
    "report",
    "how-it-works",
    "feedback",
    "chat",
    "profile",
    "admin"
  ];

  const VIEW_TITLES = {
    home: "BACK2U – Nền tảng Lost & Found cho cộng đồng ULIS",
    about: "Về dự án – ULIS BACK2U",
    find: "Tra cứu tin – ULIS BACK2U",
    map: "Bản đồ khuôn viên – ULIS BACK2U",
    report: "Đăng tin Lost / Found – ULIS BACK2U",
    "how-it-works": "Cách hoạt động – ULIS BACK2U",
    feedback: "Đánh giá & Góp ý – ULIS BACK2U",
    chat: "Tin nhắn kín 1-1 – ULIS BACK2U",
    profile: "Tài khoản & Xác minh – ULIS BACK2U",
    admin: "Trang Quản trị – ULIS BACK2U"
  };

  const SUPER_ADMIN_EMAILS = [
    "nttn221@gmail.com",
    "25041156@vnu.edu.vn"
  ];

  let adminState = {
    tab: "items",
    users: [],
    reports: []
  };

  let state = {
    currentView: "home",
    currentUser: null, // { id, name, shortName, initials, faculty, email, isAdmin }
    items: [],
    claims: [],
    notifications: [],
    feedbacks: [],
    workshops: [],
    chats: [],
    activeChatId: null,
    mapFilterType: "ALL",
    mapFilterCategory: "ALL",
    selectedMapAreaId: null,
    profileTab: "posts",
    uploadedImageData: "",
    uploadedFeedbackImage: "",
    feedbackCarouselIndex: 0
  };

  /* ========================
     Helpers
     ======================== */
  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatItemTime(item) {
    if (!item) return "";
    const now = Date.now();
    let ts = null;

    if (typeof item.createdAt === "number" && item.createdAt > 0) {
      ts = item.createdAt;
    } else if (item.createdAt && typeof item.createdAt.toMillis === "function") {
      ts = item.createdAt.toMillis();
    } else if (item.date) {
      const parsed = Date.parse(item.date + "T00:00:00");
      if (!isNaN(parsed)) ts = parsed;
    }

    if (!ts) return item.timeText || item.date || "";

    const diffMs = now - ts;
    if (diffMs < 60 * 1000) return "Vừa xong";
    const diffMins = Math.floor(diffMs / (60 * 1000));
    if (diffMins < 60) return `${diffMins} phút trước`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} giờ trước`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Hôm qua";
    if (diffDays < 7) return `${diffDays} ngày trước`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} tuần trước`;

    const d = new Date(ts);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return `${dd}/${mm}/${d.getFullYear()}`;
  }

  function getInitials(name) {
    const parts = (name || "U").trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getShortName(name) {
    const parts = (name || "Người dùng").trim().split(/\s+/);
    return parts.length >= 2 ? parts.slice(-2).join(" ") : parts[0];
  }

  function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "all 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3600);
  }

  // Compress uploaded image on client side (< 90KB JPEG) so it fits Firestore free tier (no Storage/Blaze needed!)
  function compressImage(file, maxWidth = 640, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /* ========================
     Firebase / Local Data Layer
     ======================== */
  function initBackend() {
    const badge = document.getElementById("systemModeBadge");
    const text = document.getElementById("systemModeText");

    if (typeof isFirebaseConfigured === "function" && isFirebaseConfigured()) {
      try {
        firebase.initializeApp(FIREBASE_CONFIG);
        auth = firebase.auth();
        db = firebase.firestore();
        useFirebase = true;

        badge.className = "mode-pill live";
        badge.textContent = "● Đang hoạt động";
        text.innerHTML = "Tin đăng Lost & Found tại ULIS được cập nhật trực tuyến theo thời gian thực.";

        // Listen to Auth state
        auth.onAuthStateChanged(async (fbUser) => {
          if (fbUser) {
            let profile = {
              id: fbUser.uid,
              name: fbUser.displayName || fbUser.email.split("@")[0],
              userType: "Sinh viên ULIS",
              faculty: "",
              email: fbUser.email,
              isAdmin: SUPER_ADMIN_EMAILS.includes((fbUser.email || "").toLowerCase())
            };
            try {
              const doc = await db.collection("users").doc(fbUser.uid).get();
              if (doc.exists) {
                const d = doc.data();
                profile.name = d.name || profile.name;
                profile.userType = d.userType || profile.userType;
                profile.faculty = d.faculty || "";
                if (d.role === "admin") profile.isAdmin = true;
              }
            } catch (err) {
              console.warn("Read user profile error:", err);
            }
            profile.shortName = getShortName(profile.name);
            profile.initials = getInitials(profile.name);
            state.currentUser = profile;

            // Subscribe ONLY to private chats where this user is a participant
            if (unsubscribeChats) {
              unsubscribeChats();
              unsubscribeChats = null;
            }
            unsubscribeChats = db
              .collection("chats")
              .where("participants", "array-contains", fbUser.uid)
              .onSnapshot(
                (snap) => {
                  state.chats = snap.docs
                    .map((doc) => ({ id: doc.id, ...doc.data() }))
                    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
                  renderUserUI();
                  if (state.currentView === "chat") renderChatView();
                },
                (err) => {
                  console.warn("Read private chats error:", err);
                }
              );
          } else {
            state.currentUser = null;
            state.chats = [];
            state.activeChatId = null;
            if (unsubscribeChats) {
              unsubscribeChats();
              unsubscribeChats = null;
            }
          }
          authReady = true;
          if (pendingHashView) {
            const target = pendingHashView;
            pendingHashView = null;
            switchView(target, { skipHashUpdate: true });
          }
          renderAll();
        });

        // Real-time Firestore listeners
        db.collection("items").orderBy("createdAt", "desc").onSnapshot((snap) => {
          state.items = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
          renderAll();
        }, (err) => {
          console.error("Firestore items error:", err);
          showToast("Chưa bật Firestore hoặc Rules chưa mở. Xem README.md để kiểm tra!", "warn");
        });

        db.collection("claims").orderBy("createdAt", "desc").onSnapshot((snap) => {
          state.claims = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
          renderAll();
        });

        db.collection("notifications").orderBy("createdAt", "desc").onSnapshot((snap) => {
          state.notifications = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
          renderAll();
        });

        db.collection("feedbacks").orderBy("createdAt", "desc").limit(50).onSnapshot((snap) => {
          state.feedbacks = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
          renderFeedbackList();
        });

        return;
      } catch (e) {
        console.error("Firebase init failed, falling back to Local mode:", e);
      }
    }

    // LocalStorage Fallback Mode
    useFirebase = false;
    badge.className = "mode-pill local";
    badge.textContent = "● Chế độ Local (Chưa gắn Firebase)";
    text.innerHTML = "Bạn vẫn có thể tạo tài khoản & đăng tin thử trên máy này. Dán <code>firebase-config.js</code> để chạy thật nhiều máy!";
    loadLocalState();
    renderAll();
  }

  function loadLocalState() {
    const savedItems = localStorage.getItem(STORAGE_KEYS.ITEMS);
    const savedClaims = localStorage.getItem(STORAGE_KEYS.CLAIMS);
    const savedNotifs = localStorage.getItem(STORAGE_KEYS.NOTIFS);
    const savedUser = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    const savedFeedbacks = localStorage.getItem(STORAGE_KEYS.FEEDBACKS);
    const savedChats = localStorage.getItem(STORAGE_KEYS.CHATS);

    state.items = savedItems ? JSON.parse(savedItems) : JSON.parse(JSON.stringify(INITIAL_ITEMS));
    state.claims = savedClaims ? JSON.parse(savedClaims) : JSON.parse(JSON.stringify(INITIAL_CLAIMS));
    state.notifications = savedNotifs ? JSON.parse(savedNotifs) : JSON.parse(JSON.stringify(INITIAL_NOTIFICATIONS));
    state.currentUser = savedUser ? JSON.parse(savedUser) : null;
    state.feedbacks = savedFeedbacks ? JSON.parse(savedFeedbacks) : [];
    state.chats = savedChats ? JSON.parse(savedChats) : [];
  }

  function saveLocalState() {
    if (useFirebase) return;
    localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(state.items));
    localStorage.setItem(STORAGE_KEYS.CLAIMS, JSON.stringify(state.claims));
    localStorage.setItem(STORAGE_KEYS.NOTIFS, JSON.stringify(state.notifications));
    localStorage.setItem(STORAGE_KEYS.FEEDBACKS, JSON.stringify(state.feedbacks));
    localStorage.setItem(STORAGE_KEYS.CHATS, JSON.stringify(state.chats));
    if (state.currentUser) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(state.currentUser));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  }

  async function seedSampleData() {
    if (useFirebase) {
      if (!state.currentUser) {
        showToast("Hãy đăng nhập trước để nạp 10 tin mẫu ULIS lên Firebase!", "warn");
        openAuthModal("login");
        return;
      }
      const batch = db.batch();
      INITIAL_ITEMS.forEach((item) => {
        const ref = db.collection("items").doc(item.id);
        batch.set(ref, { ...item, createdAt: item.createdAt || Date.now() }, { merge: true });
      });
      await batch.commit();
      showToast("Đã nạp 10 tin mẫu ULIS lên Firestore thành công!", "success");
    } else {
      localStorage.removeItem(STORAGE_KEYS.ITEMS);
      localStorage.removeItem(STORAGE_KEYS.CLAIMS);
      localStorage.removeItem(STORAGE_KEYS.NOTIFS);
      loadLocalState();
      saveLocalState();
      renderAll();
      showToast("Đã nạp lại 10 tin mẫu ULIS (Local)!", "info");
    }
  }

  /* ========================
     Authentication Modal (Register / Login)
     ======================== */
  function openAuthModal(defaultTab = "login", noticeText = "") {
    const bodyHTML = `
      ${noticeText ? `<div class="privacy-callout" style="margin-top:0; margin-bottom:16px;"><span>ℹ️</span><div>${escapeHtml(noticeText)}</div></div>` : ""}
      <div class="auth-tabs">
        <button type="button" class="auth-tab-btn ${defaultTab === "login" ? "active" : ""}" id="tabLoginBtn">Đăng nhập</button>
        <button type="button" class="auth-tab-btn ${defaultTab === "register" ? "active" : ""}" id="tabRegisterBtn">Tạo tài khoản mới</button>
      </div>

      <div id="authErrorBox" class="auth-error hidden"></div>

      <!-- LOGIN FORM -->
      <form id="loginForm" class="${defaultTab === "login" ? "" : "hidden"}">
        <div class="form-field">
          <label for="loginEmail">Email *</label>
          <input type="email" id="loginEmail" class="form-control" required placeholder="VD: ban@vnu.edu.vn" />
        </div>
        <div class="form-field">
          <label for="loginPassword">Mật khẩu *</label>
          <input type="password" id="loginPassword" class="form-control" required minlength="6" placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;" id="loginSubmitBtn">Đăng nhập vào BACK2U</button>
      </form>

      <!-- REGISTER FORM -->
      <form id="registerForm" class="${defaultTab === "register" ? "" : "hidden"}">
        <div class="form-row">
          <div class="form-field">
            <label for="regName">Họ và tên *</label>
            <input type="text" id="regName" class="form-control" required placeholder="VD: Nguyễn Minh Anh" />
          </div>
          <div class="form-field">
            <label for="regUserType">Vai trò *</label>
            <select id="regUserType" class="form-control" required>
              <option value="Sinh viên ULIS">Sinh viên ULIS</option>
              <option value="Giảng viên ULIS">Giảng viên ULIS</option>
              <option value="Sinh viên trường ngoài">Sinh viên trường ngoài</option>
              <option value="Giảng viên trường ngoài">Giảng viên trường ngoài</option>
              <option value="Khách / Người ngoài trường">Khách / Người ngoài trường</option>
            </select>
          </div>
        </div>
        <div class="form-field">
          <label for="regFaculty">Khoa / Trường / Đơn vị (không bắt buộc)</label>
          <input type="text" id="regFaculty" class="form-control" placeholder="VD: Khoa Tiếng Anh ULIS, ĐH SPHN, ĐH Kinh tế..." />
        </div>
        <div class="form-field">
          <label for="regEmail">Email *</label>
          <input type="email" id="regEmail" class="form-control" required placeholder="VD: minhanh@vnu.edu.vn" />
        </div>
        <div class="form-field">
          <label for="regPassword">Mật khẩu *</label>
          <input type="password" id="regPassword" class="form-control" required minlength="6" placeholder="Tối thiểu 6 ký tự" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;" id="regSubmitBtn">Tạo tài khoản &amp; Bắt đầu</button>
      </form>
    `;

    openModal("Tài khoản BACK2U", bodyHTML);

    const tabLogin = document.getElementById("tabLoginBtn");
    const tabReg = document.getElementById("tabRegisterBtn");
    const loginForm = document.getElementById("loginForm");
    const regForm = document.getElementById("registerForm");
    const errBox = document.getElementById("authErrorBox");

    function showAuthErr(msg) {
      errBox.textContent = msg;
      errBox.classList.remove("hidden");
    }

    tabLogin.addEventListener("click", () => {
      tabLogin.classList.add("active");
      tabReg.classList.remove("active");
      loginForm.classList.remove("hidden");
      regForm.classList.add("hidden");
      errBox.classList.add("hidden");
    });

    tabReg.addEventListener("click", () => {
      tabReg.classList.add("active");
      tabLogin.classList.remove("active");
      regForm.classList.remove("hidden");
      loginForm.classList.add("hidden");
      errBox.classList.add("hidden");
    });

    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      errBox.classList.add("hidden");
      const email = document.getElementById("loginEmail").value.trim().toLowerCase();
      const password = document.getElementById("loginPassword").value;

      if (useFirebase) {
        const btn = document.getElementById("loginSubmitBtn");
        btn.disabled = true;
        btn.textContent = "Đang đăng nhập...";
        try {
          await auth.signInWithEmailAndPassword(email, password);
          closeModal();
          showToast("Đăng nhập thành công!", "success");
        } catch (err) {
          showAuthErr("Email hoặc mật khẩu không đúng (hoặc tài khoản chưa được đăng ký).");
          btn.disabled = false;
          btn.textContent = "Đăng nhập vào BACK2U";
        }
      } else {
        const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || "[]");
        const found = users.find((u) => u.email === email && u.password === password);
        if (!found) {
          showAuthErr("Không tìm thấy tài khoản khớp email/mật khẩu này. Hãy chuyển sang tab 'Tạo tài khoản mới'!");
          return;
        }
        state.currentUser = {
          id: found.id,
          name: found.name,
          shortName: getShortName(found.name),
          initials: getInitials(found.name),
          userType: found.userType || "Sinh viên ULIS",
          faculty: found.faculty || "",
          email: found.email,
          isAdmin: SUPER_ADMIN_EMAILS.includes(found.email.toLowerCase())
        };
        saveLocalState();
        renderAll();
        closeModal();
        showToast(`Chào mừng trở lại, ${found.name}!`, "success");
      }
    });

    regForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      errBox.classList.add("hidden");
      const name = document.getElementById("regName").value.trim();
      const userType = document.getElementById("regUserType").value;
      const faculty = document.getElementById("regFaculty").value.trim();
      const email = document.getElementById("regEmail").value.trim().toLowerCase();
      const password = document.getElementById("regPassword").value;

      if (useFirebase) {
        const btn = document.getElementById("regSubmitBtn");
        btn.disabled = true;
        btn.textContent = "Đang tạo tài khoản...";
        try {
          const cred = await auth.createUserWithEmailAndPassword(email, password);
          await cred.user.updateProfile({ displayName: name });
          await db.collection("users").doc(cred.user.uid).set({
            name,
            userType,
            faculty,
            email,
            role: SUPER_ADMIN_EMAILS.includes(email) ? "admin" : "user",
            createdAt: Date.now()
          });
          closeModal();
          showToast(`Tạo tài khoản thành công! Chào mừng ${name} đến với BACK2U.`, "success");
        } catch (err) {
          const msg =
            err.code === "auth/email-already-in-use"
              ? "Email này đã được đăng ký. Hãy chuyển sang tab Đăng nhập."
              : err.code === "auth/weak-password"
              ? "Mật khẩu cần ít nhất 6 ký tự."
              : "Không thể tạo tài khoản: " + err.message;
          showAuthErr(msg);
          btn.disabled = false;
          btn.textContent = "Tạo tài khoản & Bắt đầu";
        }
      } else {
        const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || "[]");
        if (users.some((u) => u.email === email)) {
          showAuthErr("Email này đã tồn tại trên trình duyệt. Hãy chuyển sang tab Đăng nhập.");
          return;
        }
        const newUser = {
          id: "u_" + Date.now(),
          name,
          userType,
          faculty,
          email,
          password
        };
        users.push(newUser);
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
        state.currentUser = {
          id: newUser.id,
          name: newUser.name,
          shortName: getShortName(newUser.name),
          initials: getInitials(newUser.name),
          userType: newUser.userType,
          faculty: newUser.faculty,
          email: newUser.email,
          isAdmin: SUPER_ADMIN_EMAILS.includes(newUser.email.toLowerCase())
        };
        saveLocalState();
        renderAll();
        closeModal();
        showToast(`Đã tạo tài khoản cho ${name}!`, "success");
      }
    });
  }

  async function handleLogout() {
    if (useFirebase && auth) {
      await auth.signOut();
    } else {
      state.currentUser = null;
      saveLocalState();
      renderAll();
    }
    switchView("home");
    showToast("Đã đăng xuất khỏi tài khoản.", "info");
  }

  /* ========================
     Category SVG Illustrations
     ======================== */
  function getCategoryIllustration(category, type) {
    const bg = type === "LOST" ? "#FEF2F2" : "#F0FDF4";
    const accent = type === "LOST" ? "#EF4444" : "#16A34A";
    const soft = type === "LOST" ? "#FECACA" : "#BBF7D0";

    const icons = {
      "Thiết bị điện tử": `<rect x="68" y="34" width="64" height="52" rx="14" fill="#fff" stroke="${accent}" stroke-width="3"/><line x1="68" y1="54" x2="132" y2="54" stroke="${soft}" stroke-width="3"/><rect x="92" y="49" width="16" height="4" rx="2" fill="${accent}"/><circle cx="100" cy="70" r="4" fill="${accent}"/>`,
      "Giấy tờ / Thẻ": `<rect x="52" y="34" width="96" height="58" rx="10" fill="#fff" stroke="${accent}" stroke-width="3"/><circle cx="76" cy="58" r="10" fill="${soft}"/><rect x="95" y="48" width="40" height="6" rx="3" fill="${accent}"/><rect x="95" y="60" width="32" height="5" rx="2.5" fill="${soft}"/><rect x="95" y="70" width="24" height="5" rx="2.5" fill="${soft}"/>`,
      "Ví / Túi": `<rect x="56" y="36" width="88" height="54" rx="12" fill="#fff" stroke="${accent}" stroke-width="3"/><path d="M116 54 H146 V72 H116 C111 72 108 68 108 63 C108 58 111 54 116 54 Z" fill="${soft}" stroke="${accent}" stroke-width="2.5"/><circle cx="120" cy="63" r="3" fill="${accent}"/>`,
      "Chìa khóa": `<circle cx="80" cy="58" r="16" fill="#fff" stroke="${accent}" stroke-width="3.5"/><circle cx="80" cy="58" r="5" fill="${soft}"/><path d="M96 58 H142 M126 58 V70 M136 58 V67" stroke="${accent}" stroke-width="3.5" stroke-linecap="round"/>`,
      "Đồ dùng học tập": `<rect x="64" y="30" width="68" height="66" rx="8" fill="#fff" stroke="${accent}" stroke-width="3"/><line x1="78" y1="30" x2="78" y2="96" stroke="${soft}" stroke-width="3"/><rect x="88" y="46" width="32" height="5" rx="2.5" fill="${accent}"/><rect x="88" y="58" width="26" height="5" rx="2.5" fill="${soft}"/><rect x="88" y="70" width="20" height="5" rx="2.5" fill="${soft}"/>`,
      "Vật dụng khác": `<rect x="78" y="32" width="44" height="64" rx="14" fill="#fff" stroke="${accent}" stroke-width="3"/><rect x="86" y="24" width="28" height="10" rx="4" fill="${soft}" stroke="${accent}" stroke-width="2.5"/><line x1="88" y1="54" x2="112" y2="54" stroke="${soft}" stroke-width="4" stroke-linecap="round"/>`
    };

    const inner = icons[category] || icons["Vật dụng khác"];
    return `
      <div class="item-thumb-svg" style="background:${bg};">
        <svg viewBox="0 0 200 120" width="100%" height="100%" aria-hidden="true">
          ${inner}
        </svg>
      </div>
    `;
  }

  /* ========================
     Navigation & View Switcher
     ======================== */
  function getViewFromHash() {
    const raw = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0].trim();
    return VALID_VIEWS.includes(raw) ? raw : "home";
  }

  function syncViewFromHash() {
    const targetView = getViewFromHash();
    const needsAuth = targetView === "profile" || targetView === "chat" || targetView === "admin";
    if (needsAuth && useFirebase && !authReady) {
      pendingHashView = targetView;
      return;
    }
    closeModal();
    switchView(targetView, { skipHashUpdate: true });
  }

  function switchView(viewName, options = {}) {
    if (!VALID_VIEWS.includes(viewName)) viewName = "home";

    if (viewName === "profile" && !state.currentUser) {
      if (options.skipHashUpdate) window.history.replaceState(null, "", "#home");
      openAuthModal("login", "Đăng nhập hoặc tạo tài khoản để xem tin đã đăng và duyệt yêu cầu xác minh.");
      return;
    }
    if (viewName === "chat" && !state.currentUser) {
      if (options.skipHashUpdate) window.history.replaceState(null, "", "#home");
      openAuthModal("login", "Đăng nhập hoặc tạo tài khoản để nhắn tin kín và theo dõi cuộc trò chuyện của bạn.");
      return;
    }
    if (viewName === "admin" && (!state.currentUser || !state.currentUser.isAdmin)) {
      if (options.skipHashUpdate) window.history.replaceState(null, "", "#home");
      showToast("Bạn không có quyền truy cập trang Quản trị!", "warn");
      return;
    }

    state.currentView = viewName;
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${viewName}`);
    });
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-nav") === viewName);
    });
    document.getElementById("mobileMenu").classList.remove("open");

    if (VIEW_TITLES[viewName]) {
      document.title = VIEW_TITLES[viewName];
    }

    if (!options.skipHashUpdate) {
      const targetHash = `#${viewName}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }

    if (viewName === "find") renderFindList();
    if (viewName === "map") renderFullMap();
    if (viewName === "profile") renderProfile();
    if (viewName === "admin") renderAdminView();
    if (viewName === "feedback") renderFeedbackList();
    if (viewName === "chat") renderChatView();
    if (viewName === "report" && options.reportType) {
      setReportType(options.reportType);
    }

    if (!options.keepScroll) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  /* ========================
     Render Header & User State
     ======================== */
  function renderUserUI() {
    const loginBtn = document.getElementById("headerLoginBtn");
    const accBtn = document.getElementById("headerAccountBtn");
    const repLabel = document.getElementById("repCurrentUserLabel");
    const adminOnlyEls = document.querySelectorAll("[data-admin-only]");

    if (!state.currentUser) {
      loginBtn.classList.remove("hidden");
      accBtn.classList.add("hidden");
      adminOnlyEls.forEach((el) => el.classList.add("hidden"));
      ["navChatBadge", "mobileChatBadge"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
      });
      if (repLabel) repLabel.textContent = "Chưa đăng nhập (bấm Đăng tin sẽ mở khung Đăng nhập)";
      return;
    }

    loginBtn.classList.add("hidden");
    accBtn.classList.remove("hidden");
    document.getElementById("headerAvatar").textContent = state.currentUser.initials;
    accBtn.title = `${state.currentUser.name} (Tài khoản)`;
    document.getElementById("headerUserName").textContent = state.currentUser.shortName;
    if (repLabel) repLabel.textContent = state.currentUser.name;

    const isAdmin = Boolean(state.currentUser && state.currentUser.isAdmin);
    adminOnlyEls.forEach((el) => el.classList.toggle("hidden", !isAdmin));

    const myNotifs = state.notifications.filter((n) => n.userId === state.currentUser.id);
    const pendingIncoming = state.claims.filter(
      (c) => c.itemOwnerId === state.currentUser.id && c.status === "PENDING"
    );
    const totalAlerts = myNotifs.length + pendingIncoming.length;

    const badge = document.getElementById("headerNotifBadge");
    if (totalAlerts > 0) {
      badge.textContent = totalAlerts;
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }

    const myChats = getMyChats();
    const unreadChats = myChats.reduce((sum, c) => sum + ((c.unreadBy && c.unreadBy[state.currentUser.id]) || 0), 0);
    ["navChatBadge", "mobileChatBadge"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (unreadChats > 0) {
        el.textContent = unreadChats;
        el.classList.remove("hidden");
      } else {
        el.classList.add("hidden");
      }
    });
  }

  /* ========================
     Item Cards & Filters
     ======================== */
  function createItemCardHTML(item) {
    const statusInfo = STATUS_META[item.status] || STATUS_META.LOST;
    const typeBadge =
      item.type === "LOST"
        ? `<span class="badge badge-lost">LOST</span>`
        : `<span class="badge badge-found">FOUND</span>`;

    const thumb = item.imageData
      ? `<img src="${item.imageData}" alt="${escapeHtml(item.title)}" />`
      : getCategoryIllustration(item.category, item.type);

    return `
      <article class="item-card" data-open-item="${item.id}">
        <div class="item-thumb">
          ${thumb}
          <div class="item-thumb-badges">
            ${typeBadge}
            <span class="badge ${statusInfo.badgeClass}">${statusInfo.label}</span>
          </div>
        </div>
        <div class="item-body">
          <div class="item-cat">${escapeHtml(item.category)}</div>
          <h3 class="item-title">${escapeHtml(item.title)}</h3>
          <p class="item-desc">${escapeHtml(item.publicDesc)}</p>
          <div class="item-meta">
            <span>📍 ${escapeHtml(item.areaName)}</span>
            <span>🕒 ${escapeHtml(formatItemTime(item))}</span>
          </div>
        </div>
      </article>
    `;
  }

  function renderHomeRecent() {
    const grid = document.getElementById("homeRecentGrid");
    const recent = [...state.items].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 6);
    if (recent.length === 0) {
      grid.innerHTML = `<p style="color:var(--text-muted); grid-column:1/-1; text-align:center; padding:24px 0;">Chưa có tin đăng nào. Hãy bấm "Đăng tin" để chia sẻ thông tin đồ thất lạc hoặc đồ nhặt được tại ULIS!</p>`;
      return;
    }
    grid.innerHTML = recent.map(createItemCardHTML).join("");
  }

  function populateSelectOptions() {
    const catSelects = ["filterCategory", "mapCategoryFilter", "repCategory"];
    catSelects.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const keepFirst = id !== "repCategory";
      const firstHTML = keepFirst ? el.options[0].outerHTML : "";
      el.innerHTML =
        firstHTML +
        CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    });

    const areaSelects = ["filterArea", "repArea"];
    areaSelects.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const keepFirst = id === "filterArea";
      const firstHTML = keepFirst ? el.options[0].outerHTML : "";
      el.innerHTML =
        firstHTML +
        ULIS_AREAS.map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join("");
    });
  }

  function renderFindList() {
    const keyword = (document.getElementById("filterKeyword").value || "").trim().toLowerCase();
    const type = document.getElementById("filterType").value;
    const category = document.getElementById("filterCategory").value;
    const areaId = document.getElementById("filterArea").value;
    const status = document.getElementById("filterStatus").value;
    const daysLimit = document.getElementById("filterTime").value;

    const now = new Date();
    const filtered = state.items
      .filter((item) => {
        if (type !== "ALL" && item.type !== type) return false;
        if (category !== "ALL" && item.category !== category) return false;
        if (areaId !== "ALL" && item.areaId !== areaId) return false;
        if (status !== "ALL" && item.status !== status) return false;
        if (daysLimit !== "ALL") {
          const itemDate = new Date(item.date);
          const diffDays = (now - itemDate) / (1000 * 60 * 60 * 24);
          if (diffDays > Number(daysLimit) + 0.5) return false;
        }
        if (keyword) {
          const haystack = `${item.title} ${item.publicDesc} ${item.category} ${item.areaName}`.toLowerCase();
          if (!haystack.includes(keyword)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    document.getElementById("findResultCount").innerHTML = `<strong>${filtered.length}</strong> tin đăng phù hợp`;
    const grid = document.getElementById("findItemsGrid");
    const empty = document.getElementById("findEmptyState");

    if (filtered.length === 0) {
      grid.innerHTML = "";
      empty.classList.remove("hidden");
    } else {
      empty.classList.add("hidden");
      grid.innerHTML = filtered.map(createItemCardHTML).join("");
    }
  }

  /* ========================
     Horizontal ULIS Campus Map
     ======================== */
  function getPinColor(item) {
    if (item.status === "RETURNED") return "#065F46";
    if (item.status === "CLAIM_REQUESTED" || item.status === "MATCHED") return "#F59E0B";
    return item.type === "LOST" ? "#EF4444" : "#16A34A";
  }

  function buildCampusMapSVG(itemsToPlot, isPreview = false) {
    const sel = (id) => (!isPreview && state.selectedMapAreaId === id ? "selected" : "");

    const countByArea = {};
    const pinsSVG = itemsToPlot
      .map((item) => {
        const area = ULIS_AREAS.find((a) => a.id === item.areaId);
        if (!area) return "";
        const idx = countByArea[area.id] || 0;
        countByArea[area.id] = idx + 1;

        const offsetX = (idx % 3 - (idx === 0 ? 0 : 0.5)) * 22;
        const offsetY = -16 - Math.floor(idx / 3) * 20;
        const cx = area.x + offsetX;
        const cy = area.y + offsetY;
        const color = getPinColor(item);

        return `
          <g class="map-pin-group" data-open-item="${item.id}">
            <title>${escapeHtml(item.type)}: ${escapeHtml(item.title)} (${escapeHtml(item.areaName)})</title>
            <circle cx="${cx}" cy="${cy}" r="11" fill="${color}" stroke="#FFFFFF" stroke-width="2.5" />
            <text x="${cx}" y="${cy + 3.8}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF">${item.type === "LOST" ? "L" : "F"}</text>
          </g>
        `;
      })
      .join("");

    return `
      <svg viewBox="0 0 1000 560" class="campus-svg" role="img" aria-label="Sơ đồ khuôn viên Đại học Ngoại ngữ ULIS (xoay ngang)">
        <defs>
          <pattern id="ulisGrid" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#E6EEF9" stroke-width="1"/>
          </pattern>
        </defs>

        <!-- Base Campus Ground -->
        <rect width="1000" height="560" fill="#F8FAFE"/>
        <rect width="1000" height="560" fill="url(#ulisGrid)"/>

        <!-- ================= THREE PERIMETER ROADS ================= -->
        <!-- Left: Đường Trần Quốc Hoàn -->
        <rect x="0" y="0" width="46" height="560" fill="#DCE6FA"/>
        <line x1="46" y1="0" x2="46" y2="516" stroke="#223C77" stroke-width="2"/>
        <text x="23" y="265" text-anchor="middle" font-size="13" font-weight="900" fill="#223C77" letter-spacing="1.2" transform="rotate(-90 23 265)">ĐƯỜNG TRẦN QUỐC HOÀN</text>

        <!-- Right: Đường Xuân Thủy -->
        <rect x="954" y="0" width="46" height="560" fill="#DCE6FA"/>
        <line x1="954" y1="0" x2="954" y2="516" stroke="#223C77" stroke-width="2"/>
        <text x="977" y="265" text-anchor="middle" font-size="13" font-weight="900" fill="#223C77" letter-spacing="1.2" transform="rotate(90 977 265)">ĐƯỜNG XUÂN THỦY</text>

        <!-- Bottom: Đường Phạm Văn Đồng -->
        <rect x="0" y="516" width="1000" height="44" fill="#DCE6FA"/>
        <line x1="46" y1="516" x2="954" y2="516" stroke="#223C77" stroke-width="2"/>
        <text x="500" y="543" text-anchor="middle" font-size="13.5" font-weight="900" fill="#223C77" letter-spacing="1.4">ĐƯỜNG PHẠM VĂN ĐỒNG</text>

        <!-- Internal Campus Walkways -->
        <rect x="52" y="194" width="746" height="24" rx="4" fill="#EDF2FB"/>
        <rect x="308" y="218" width="28" height="294" rx="4" fill="#EDF2FB"/>
        <rect x="774" y="24" width="22" height="488" rx="4" fill="#EDF2FB"/>

        <!-- Campus Outer Enclosure Lines -->
        <path d="M 60 508 L 288 508 M 356 508 L 946 508" stroke="#64759B" stroke-width="1.8" fill="none"/>
        <path d="M 60 192 L 306 192 L 306 508" stroke="#64759B" stroke-width="1.5" fill="none"/>
        <path d="M 338 508 L 338 224 L 610 224 L 656 266 L 656 508" stroke="#64759B" stroke-width="1.5" fill="none"/>

        <!-- GATES -->
        <rect x="54" y="184" width="58" height="36" rx="6" fill="#FFFFFF" stroke="#223C77" stroke-width="1.5" stroke-dasharray="4 3"/>
        <text x="83" y="200" text-anchor="middle" font-size="9" font-weight="800" fill="#223C77">Khu</text>
        <text x="83" y="212" text-anchor="middle" font-size="9" font-weight="800" fill="#223C77">cổng sắt</text>

        <rect x="292" y="492" width="60" height="22" rx="6" fill="#223C77"/>
        <text x="322" y="506" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF">CỔNG PVĐ</text>

        <rect x="900" y="316" width="50" height="28" rx="6" fill="#223C77"/>
        <text x="925" y="333" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF">CỔNG</text>

        <!-- ================= TOP-LEFT ZONE: NHÀ ĂN SV, THPT CNN, A5, A1 ================= -->
        <g class="map-zone ${sel("thpt-cnn")}" data-map-area="thpt-cnn">
          <rect x="116" y="24" width="32" height="156" rx="6" fill="#FFFFFF" stroke="#223C77" stroke-width="1.6"/>
          <text x="132" y="102" text-anchor="middle" font-size="10.5" font-weight="800" fill="#223C77" transform="rotate(-90 132 102)">Nhà ăn SV</text>
          <rect x="154" y="24" width="56" height="156" rx="8" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="182" y="102" text-anchor="middle" font-size="12" font-weight="900" fill="#FFFFFF" transform="rotate(-90 182 102)">THPT CNN</text>
        </g>

        <g class="map-zone ${sel("nha-a5")}" data-map-area="nha-a5">
          <rect x="220" y="68" width="32" height="106" rx="6" fill="#FFFFFF" stroke="#223C77" stroke-width="1.6"/>
          <text x="236" y="125" text-anchor="middle" font-size="11.5" font-weight="800" fill="#223C77">A5</text>
        </g>

        <g class="map-zone ${sel("nha-a1")}" data-map-area="nha-a1">
          <rect x="222" y="24" width="76" height="36" rx="7" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="260" y="47" text-anchor="middle" font-size="13" font-weight="900" fill="#FFFFFF">A1</text>
        </g>

        <!-- ================= TOP-MIDDLE ZONE: A2, A3, ĐH SPHN ================= -->
        <g class="map-zone ${sel("nha-a2")}" data-map-area="nha-a2">
          <polygon points="314,24 388,24 388,128 362,128 362,62 314,62" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="352" y="47" text-anchor="middle" font-size="12.5" font-weight="900" fill="#FFFFFF">A2</text>
          <text x="375" y="100" text-anchor="middle" font-size="11" font-weight="900" fill="#FFFFFF">A2</text>
        </g>

        <g class="map-zone ${sel("nha-a3")}" data-map-area="nha-a3">
          <rect x="394" y="134" width="66" height="38" rx="7" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="427" y="158" text-anchor="middle" font-size="13" font-weight="900" fill="#FFFFFF">A3</text>
          <rect x="468" y="134" width="32" height="38" rx="6" fill="#FFFFFF" stroke="#64759B" stroke-width="1.3"/>
          <text x="484" y="158" text-anchor="middle" font-size="13">🍴</text>
        </g>

        <!-- ĐH SPHN (Neighbor landmark) -->
        <g>
          <rect x="404" y="24" width="166" height="94" rx="10" fill="#EEF3FC" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="5 3"/>
          <text x="487" y="68" text-anchor="middle" font-size="14" font-weight="900" fill="#475569">ĐH SPHN</text>
          <text x="487" y="86" text-anchor="middle" font-size="9.5" fill="#64759B">(Khu vực lân cận)</text>
        </g>

        <!-- ================= BOTTOM-LEFT ZONE: KTX, NHÀ THỂ CHẤT, SÂN BÓNG ================= -->
        <g class="map-zone ${sel("ktx")}" data-map-area="ktx">
          <rect x="118" y="232" width="56" height="174" rx="8" fill="#FFFFFF" stroke="#223C77" stroke-width="1.8"/>
          <text x="146" y="320" text-anchor="middle" font-size="12" font-weight="800" fill="#223C77" transform="rotate(-90 146 320)">Ký túc xá</text>
        </g>

        <rect x="118" y="416" width="56" height="72" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2"/>

        <g class="map-zone ${sel("nha-the-chat")}" data-map-area="nha-the-chat">
          <rect x="184" y="416" width="96" height="72" rx="8" fill="#FFFFFF" stroke="#223C77" stroke-width="1.8"/>
          <text x="232" y="448" text-anchor="middle" font-size="11.5" font-weight="800" fill="#223C77">Nhà thể</text>
          <text x="232" y="464" text-anchor="middle" font-size="11.5" font-weight="800" fill="#223C77">chất</text>

          <rect x="184" y="232" width="96" height="82" rx="6" fill="#4ADE80" fill-opacity="0.35" stroke="#16A34A" stroke-width="1.5"/>
          <line x1="232" y1="232" x2="232" y2="314" stroke="#16A34A" stroke-width="1"/>
          <circle cx="232" cy="273" r="11" fill="none" stroke="#16A34A" stroke-width="1"/>

          <rect x="184" y="322" width="96" height="82" rx="6" fill="#4ADE80" fill-opacity="0.35" stroke="#16A34A" stroke-width="1.5"/>
          <line x1="232" y1="322" x2="232" y2="404" stroke="#16A34A" stroke-width="1"/>
          <circle cx="232" cy="363" r="11" fill="none" stroke="#16A34A" stroke-width="1"/>
          <text x="232" y="320" text-anchor="middle" font-size="9.5" font-weight="800" fill="#15803D">Sân bóng</text>
        </g>

        <!-- ================= MIDDLE-BOTTOM ZONE: A6, KHU C (C1-C5), HT VĐL, B3 ================= -->
        <g class="map-zone ${sel("nha-a6")}" data-map-area="nha-a6">
          <rect x="366" y="378" width="24" height="106" rx="5" fill="#FFFFFF" stroke="#223C77" stroke-width="1.5"/>
          <text x="378" y="435" text-anchor="middle" font-size="10.5" font-weight="800" fill="#223C77">A6</text>
        </g>

        <g class="map-zone ${sel("khu-c")}" data-map-area="khu-c">
          <rect x="400" y="392" width="28" height="96" rx="5" fill="#FFFFFF" stroke="#223C77" stroke-width="1.6"/>
          <text x="414" y="444" text-anchor="middle" font-size="11" font-weight="800" fill="#223C77">C1</text>

          <rect x="400" y="316" width="32" height="46" rx="5" fill="#FFFFFF" stroke="#223C77" stroke-width="1.6"/>
          <text x="416" y="343" text-anchor="middle" font-size="11" font-weight="800" fill="#223C77">C5</text>

          <rect x="444" y="356" width="90" height="48" rx="7" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="489" y="385" text-anchor="middle" font-size="13.5" font-weight="900" fill="#FFFFFF">C3</text>

          <rect x="544" y="422" width="30" height="66" rx="5" fill="#FFFFFF" stroke="#223C77" stroke-width="1.6"/>
          <text x="559" y="459" text-anchor="middle" font-size="11" font-weight="800" fill="#223C77">C2</text>

          <rect x="544" y="316" width="32" height="46" rx="5" fill="#FFFFFF" stroke="#223C77" stroke-width="1.6"/>
          <text x="560" y="343" text-anchor="middle" font-size="11" font-weight="800" fill="#223C77">C4</text>
        </g>

        <g class="map-zone ${sel("ht-vdl")}" data-map-area="ht-vdl">
          <rect x="444" y="448" width="84" height="42" rx="7" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="486" y="473" text-anchor="middle" font-size="11.5" font-weight="900" fill="#FFFFFF">HT VĐL</text>
        </g>

        <g class="map-zone ${sel("nha-b3")}" data-map-area="nha-b3">
          <rect x="602" y="300" width="30" height="126" rx="6" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="617" y="366" text-anchor="middle" font-size="12" font-weight="900" fill="#FFFFFF">B3</text>
        </g>
        <rect x="602" y="434" width="30" height="58" rx="4" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2"/>

        <!-- ================= LOWER-RIGHT / CENTER ZONE: CĂNG TIN & KHU MỞ RỘNG ================= -->
        <g class="map-zone ${sel("cang-tin")}" data-map-area="cang-tin">
          <rect x="668" y="286" width="68" height="156" rx="10" fill="#FFFFFF" stroke="#223C77" stroke-width="1.8"/>
          <text x="702" y="352" text-anchor="middle" font-size="22">🍽️</text>
          <text x="702" y="378" text-anchor="middle" font-size="10.5" font-weight="800" fill="#223C77">Căng tin</text>
          <text x="702" y="392" text-anchor="middle" font-size="9.5" font-weight="700" fill="#64759B">trung tâm</text>
        </g>

        <polygon points="632,24 756,24 756,204 662,204 632,174" fill="#FEF3C7" stroke="#D97706" stroke-width="1.4"/>
        <rect x="688" y="204" width="16" height="82" fill="#223C77" fill-opacity="0.25"/>
        <rect x="646" y="452" width="34" height="44" rx="4" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2"/>
        <rect x="688" y="452" width="54" height="44" rx="4" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2"/>

        <!-- ================= RIGHT ZONE (NEAR XUÂN THỦY): B2, SUNWAH, VNU, HT NVĐ ================= -->
        <g class="map-zone ${sel("nha-b2")}" data-map-area="nha-b2">
          <polygon points="806,24 850,24 850,180 912,180 912,216 850,216 850,298 806,298" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="828" y="155" text-anchor="middle" font-size="14" font-weight="900" fill="#FFFFFF">B2</text>
          <text x="880" y="203" text-anchor="middle" font-size="12" font-weight="900" fill="#FFFFFF">B2</text>
        </g>

        <g class="map-zone ${sel("sunwah")}" data-map-area="sunwah">
          <rect x="858" y="232" width="54" height="72" rx="8" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="885" y="264" text-anchor="middle" font-size="11.5" font-weight="900" fill="#FFFFFF">Sun</text>
          <text x="885" y="280" text-anchor="middle" font-size="11.5" font-weight="900" fill="#FFFFFF">wah</text>
        </g>

        <g class="map-zone ${sel("ht-nvd")}" data-map-area="ht-nvd">
          <rect x="752" y="446" width="44" height="52" rx="6" fill="#FFFFFF" stroke="#223C77" stroke-width="1.6"/>
          <text x="774" y="476" text-anchor="middle" font-size="11" font-weight="900" fill="#223C77">VNU</text>
          <rect x="802" y="446" width="110" height="52" rx="8" fill="#0D9488" stroke="#0F766E" stroke-width="1.6"/>
          <text x="857" y="476" text-anchor="middle" font-size="12.5" font-weight="900" fill="#FFFFFF">HT NVĐ</text>
        </g>

        <!-- Decorative Campus Trees -->
        <g opacity="0.72">
          <circle cx="332" cy="116" r="14" fill="#86EFAC" stroke="#22C55E" stroke-width="1.2"/>
          <circle cx="430" cy="264" r="16" fill="#86EFAC" stroke="#22C55E" stroke-width="1.2"/>
          <circle cx="566" cy="274" r="14" fill="#86EFAC" stroke="#22C55E" stroke-width="1.2"/>
          <circle cx="888" cy="124" r="14" fill="#86EFAC" stroke="#22C55E" stroke-width="1.2"/>
          <circle cx="888" cy="60" r="14" fill="#86EFAC" stroke="#22C55E" stroke-width="1.2"/>
          <circle cx="880" cy="396" r="15" fill="#86EFAC" stroke="#22C55E" stroke-width="1.2"/>
        </g>

        <!-- Campus Label Badge -->
        <rect x="58" y="20" width="52" height="24" rx="12" fill="#223C77"/>
        <text x="84" y="36" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF">ULIS</text>

        <!-- Dynamic Lost / Found Pins -->
        ${pinsSVG}
      </svg>
    `;
  }

  function renderHomeMapPreview() {
    const container = document.getElementById("homeMapPreview");
    container.innerHTML = buildCampusMapSVG(state.items, true);
  }

  function renderFullMap() {
    const filtered = state.items.filter((item) => {
      if (state.mapFilterType !== "ALL" && item.type !== state.mapFilterType) return false;
      if (state.mapFilterCategory !== "ALL" && item.category !== state.mapFilterCategory) return false;
      return true;
    });

    document.getElementById("fullMapContainer").innerHTML = buildCampusMapSVG(filtered, false);

    const sidebarList = document.getElementById("mapSidebarList");
    const sidebarTitle = document.getElementById("mapSidebarTitle");
    const sidebarSub = document.getElementById("mapSidebarSub");
    const clearBtn = document.getElementById("clearMapAreaBtn");

    let areaItems = filtered;
    if (state.selectedMapAreaId) {
      const area = ULIS_AREAS.find((a) => a.id === state.selectedMapAreaId);
      sidebarTitle.textContent = area ? area.name : "Khu vực đã chọn";
      sidebarSub.textContent = area ? area.desc : "";
      clearBtn.classList.remove("hidden");
      areaItems = filtered.filter((i) => i.areaId === state.selectedMapAreaId);
    } else {
      sidebarTitle.textContent = `Tất cả khu vực ULIS (${filtered.length} tin)`;
      sidebarSub.textContent = "Bấm vào bất kỳ tòa nhà hoặc marker nào để lọc tin tại khu vực đó.";
      clearBtn.classList.add("hidden");
    }

    if (areaItems.length === 0) {
      sidebarList.innerHTML = `<p style="font-size:0.86rem; color:var(--text-muted); padding:14px 0;">Chưa có tin đăng nào ở khu vực này khớp bộ lọc.</p>`;
    } else {
      sidebarList.innerHTML = areaItems
        .map((item) => {
          const st = STATUS_META[item.status] || STATUS_META.LOST;
          return `
            <div class="map-mini-item" data-open-item="${item.id}">
              <div style="display:flex; justify-content:space-between; gap:6px; margin-bottom:5px;">
                <span class="badge ${item.type === "LOST" ? "badge-lost" : "badge-found"}">${item.type}</span>
                <span class="badge ${st.badgeClass}">${st.label}</span>
              </div>
              <div style="font-weight:700; font-size:0.9rem; margin-bottom:3px;">${escapeHtml(item.title)}</div>
              <div style="font-size:0.79rem; color:var(--text-muted);">📍 ${escapeHtml(item.areaName)} · 🕒 ${escapeHtml(formatItemTime(item))}</div>
            </div>
          `;
        })
        .join("");
    }
  }

  /* ========================
     Potential Match Engine
     ======================== */
  function findPotentialMatches(targetItem) {
    const oppositeType = targetItem.type === "LOST" ? "FOUND" : "LOST";
    const targetWords = targetItem.title
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);

    return state.items
      .filter((item) => item.id !== targetItem.id && item.type === oppositeType && item.status !== "RETURNED")
      .map((item) => {
        let score = 0;
        const reasons = [];

        if (item.category === targetItem.category) {
          score += 3;
          reasons.push("Cùng danh mục");
        }
        if (item.areaId === targetItem.areaId) {
          score += 3;
          reasons.push("Cùng khu vực " + item.areaName.split("(")[0].trim());
        }
        const hay = `${item.title} ${item.publicDesc}`.toLowerCase();
        const sharedKeyword = targetWords.find((w) => hay.includes(w));
        if (sharedKeyword) {
          score += 2;
          reasons.push(`Từ khóa gần giống (“${sharedKeyword}”)`);
        }
        const diffDays = Math.abs(new Date(item.date) - new Date(targetItem.date)) / (1000 * 60 * 60 * 24);
        if (diffDays <= 3) {
          score += 1;
          reasons.push("Thời gian gần nhau");
        }

        return { item, score, reasons };
      })
      .filter((m) => m.score >= 4)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }

  /* ========================
     Report Form (Requires Auth)
     ======================== */
  function setReportType(type) {
    document.getElementById("reportType").value = type;
    const lostCard = document.getElementById("chooseLostCard");
    const foundCard = document.getElementById("chooseFoundCard");
    const dateLabel = document.getElementById("repDateLabel");
    const handoverLabel = document.getElementById("repHandoverLabel");
    const submitBtn = document.getElementById("repSubmitBtn");

    if (type === "LOST") {
      lostCard.classList.add("active-lost");
      foundCard.classList.remove("active-found");
      dateLabel.textContent = "Ngày làm mất *";
      handoverLabel.textContent = "Phương thức liên hệ / Nhận đồ mong muốn *";
      submitBtn.textContent = "Đăng tin tìm đồ";
      submitBtn.className = "btn btn-lost";
    } else {
      foundCard.classList.add("active-found");
      lostCard.classList.remove("active-lost");
      dateLabel.textContent = "Ngày nhặt được *";
      handoverLabel.textContent = "Nơi giữ đồ / Cách bàn giao an toàn *";
      submitBtn.textContent = "Thông báo nhặt được";
      submitBtn.className = "btn btn-found";
    }
  }

  async function handleReportSubmit(e) {
    e.preventDefault();
    if (!state.currentUser) {
      openAuthModal("register", "Vui lòng đăng nhập hoặc tạo tài khoản (chỉ mất 10 giây) để đăng tin Lost/Found!");
      return;
    }

    const user = state.currentUser;
    const type = document.getElementById("reportType").value;
    const title = document.getElementById("repTitle").value.trim();
    const category = document.getElementById("repCategory").value;
    const areaId = document.getElementById("repArea").value;
    const areaObj = ULIS_AREAS.find((a) => a.id === areaId);
    const date = document.getElementById("repDate").value;
    const publicDesc = document.getElementById("repPublicDesc").value.trim();
    const secretDetail = document.getElementById("repSecretDetail").value.trim();
    const handoverNote = document.getElementById("repHandover").value.trim();

    const submitBtn = document.getElementById("repSubmitBtn");
    submitBtn.disabled = true;

    // Đảm bảo ảnh đã được nén xong trước khi lưu (tránh bấm Đăng tin quá nhanh)
    const repImgInput = document.getElementById("repImage");
    if (!state.uploadedImageData && repImgInput && repImgInput.files && repImgInput.files[0]) {
      try {
        state.uploadedImageData = await compressImage(repImgInput.files[0], 640, 0.72);
      } catch (imgErr) {
        console.warn("Compress on submit failed:", imgErr);
      }
    }

    const newItem = {
      type,
      title,
      category,
      areaId,
      areaName: areaObj ? areaObj.name : "Khuôn viên ULIS",
      date,
      timeText: "Vừa đăng hôm nay",
      publicDesc,
      secretDetail,
      handoverNote,
      status: type,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.userType || "Sinh viên ULIS",
      imageData: state.uploadedImageData || "",
      isDemo: false,
      createdAt: Date.now()
    };

    try {
      let createdItem = { id: "item-" + Date.now(), ...newItem };
      if (useFirebase) {
        const docRef = await db.collection("items").add(newItem);
        createdItem.id = docRef.id;
      } else {
        state.items.unshift(createdItem);
        saveLocalState();
      }

      const matches = findPotentialMatches(createdItem);
      if (matches.length > 0) {
        const notifData = {
          userId: user.id,
          text: `Gợi ý khớp tin: Tìm thấy ${matches.length} tin có thể liên quan đến “${newItem.title}”.`,
          itemId: matches[0].item.id,
          time: "Vừa xong",
          createdAt: Date.now()
        };
        if (useFirebase) {
          await db.collection("notifications").add(notifData);
        } else {
          state.notifications.unshift({ id: "notif-" + Date.now(), ...notifData });
          saveLocalState();
        }
      }

      renderAll();

      const successBox = document.getElementById("reportSuccessBox");
      const matchBox = document.getElementById("reportMatchesContainer");
      successBox.classList.remove("hidden");

      if (matches.length > 0) {
        matchBox.innerHTML = `
          <div class="match-box">
            <strong>🔎 Gợi ý tin có thể trùng khớp:</strong>
            <p style="font-size:0.84rem; color:var(--text-secondary); margin-top:4px;">
              Có tin ${type === "LOST" ? "Found" : "Lost"} gần giống về danh mục, khu vực hoặc thời gian.
            </p>
            ${matches
              .map(
                (m) => `
              <div class="match-item-row">
                <div>
                  <div style="font-weight:700; font-size:0.9rem;">${escapeHtml(m.item.title)}</div>
                  <div style="font-size:0.78rem; color:var(--text-muted);">${m.reasons.join(" · ")}</div>
                </div>
                <button type="button" class="btn btn-primary btn-sm" data-open-item="${m.item.id}">Xem chi tiết</button>
              </div>
            `
              )
              .join("")}
          </div>
        `;
      } else {
        matchBox.innerHTML = `<p style="font-size:0.86rem; color:var(--text-secondary); margin-top:12px;">Tin của bạn đã được hiển thị công khai trên danh sách Tìm đồ và Bản đồ ULIS!</p>`;
      }

      document.getElementById("reportForm").reset();
      document.getElementById("repDate").value = getDaysAgoISO(0);
      state.uploadedImageData = "";
      const pvWrap = document.getElementById("repImagePreviewWrap");
      if (pvWrap) pvWrap.classList.add("hidden");
      const pvImg = document.getElementById("repImagePreview");
      if (pvImg) pvImg.src = "";
      showToast("Đã đăng tin thành công lên BACK2U!", "success");
    } catch (err) {
      console.error("Post item error:", err);
      showToast("Lỗi khi đăng tin: " + err.message, "warn");
    } finally {
      submitBtn.disabled = false;
    }
  }

  /* ========================
     Modal: Item Detail & Claim/Verify
     ======================== */
  function openModal(title, bodyHTML) {
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = bodyHTML;
    document.getElementById("appModal").classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    document.getElementById("appModal").classList.add("hidden");
    document.body.style.overflow = "";
  }

  function openItemDetail(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;

    const user = state.currentUser;
    const isOwner = Boolean(user && item.authorId === user.id);
    const isAdmin = Boolean(user && user.isAdmin);
    const canEdit = isOwner || isAdmin;
    const st = STATUS_META[item.status] || STATUS_META.LOST;
    const matches = findPotentialMatches(item);
    const thumb = item.imageData
      ? `<img src="${item.imageData}" alt="${escapeHtml(item.title)}" />`
      : getCategoryIllustration(item.category, item.type);

    const existingClaimByMe = user
      ? state.claims.find((c) => c.itemId === item.id && c.claimantId === user.id)
      : null;

    let actionHTML = "";
    if (item.status === "RETURNED") {
      actionHTML = `
        <div class="privacy-callout" style="background:#D1FAE5; border-color:#6EE7B7; color:#065F46;">
          <span>🎉</span>
          <div><strong>Món đồ này đã được xác minh và trao trả thành công!</strong></div>
        </div>
        ${
          canEdit
            ? `<div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:12px;">
                <button type="button" class="btn btn-primary btn-sm" id="modalEditItemBtn">✏️ Sửa nội dung tin</button>
                ${isAdmin ? `<button type="button" class="btn btn-lost btn-sm" id="modalAdminDeleteBtn">🗑️ Xóa tin</button>` : ""}
              </div>`
            : ""
        }
      `;
    } else if (isOwner) {
      actionHTML = `
        <div class="secret-field-box" style="margin-top:14px;">
          <strong style="font-size:0.86rem; color:#92400E;">🔒 Đặc điểm bí mật bạn đã lưu (chỉ mình bạn thấy):</strong>
          <p style="font-size:0.88rem; margin-top:4px; color:#78350F;">${escapeHtml(item.secretDetail)}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px;">
          <button type="button" class="btn btn-primary btn-sm" id="modalEditItemBtn">✏️ Sửa nội dung tin</button>
          <button type="button" class="btn btn-found btn-sm" id="modalMarkReturnedBtn">✅ Đánh dấu đã trao trả (RETURNED)</button>
          <label for="modalUpdateImageInput" class="btn btn-outline btn-sm" style="cursor:pointer; margin:0;">📷 Thêm / Đổi ảnh</label>
          <input type="file" id="modalUpdateImageInput" accept="image/*" style="display:none;" />
          <button type="button" class="btn btn-outline btn-sm" id="modalGoProfileClaimsBtn">Xem yêu cầu xác minh</button>
        </div>
      `;
    } else if (existingClaimByMe) {
      actionHTML = `
        <div class="privacy-callout" style="background:#FFFBEB; border-color:#FDE68A; color:#92400E;">
          <span>⏳</span>
          <div><strong>Bạn đã gửi yêu cầu xác minh cho tin này</strong> (Trạng thái: <em>${existingClaimByMe.status}</em>). Đang chờ <strong>${escapeHtml(item.authorName)}</strong> đối chiếu.</div>
        </div>
      `;
    } else {
      const btnLabel =
        item.type === "FOUND"
          ? "🙋 Tôi nghĩ đây là đồ của mình (Gửi xác minh)"
          : "🤝 Tôi đã nhặt được / Có thông tin về món này";
      actionHTML = `
        <div id="claimTriggerWrap" style="margin-top:16px; display:flex; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="showClaimFormBtn">${btnLabel}</button>
          <button type="button" class="btn btn-outline btn-sm" id="reportSuspiciousBtn">🚩 Báo cáo tin sai</button>
        </div>

        <form id="claimForm" class="hidden" style="margin-top:16px; background:#F8FAFC; border:1px solid var(--border); border-radius:12px; padding:16px;">
          <h4 style="margin-bottom:6px;">Bước xác minh quyền sở hữu (Claim &amp; Verify)</h4>
          <p style="font-size:0.83rem; color:var(--text-secondary); margin-bottom:12px;">
            Mô tả một vài <strong>đặc điểm riêng tư</strong> không hiển thị công khai để chủ bài đăng đối chiếu.
          </p>
          <div class="form-field">
            <label for="claimAnswer">Mô tả đặc điểm bí mật *</label>
            <textarea id="claimAnswer" class="form-control" rows="3" required placeholder="Nhập đặc điểm riêng tư của món đồ..."></textarea>
          </div>
          <div class="form-field">
            <label for="claimMeeting">Đề xuất địa điểm gặp trao trả công cộng tại ULIS *</label>
            <input type="text" id="claimMeeting" class="form-control" required placeholder="VD: Sảnh tầng 1 Nhà B2 lúc 11h30" />
          </div>
          <div style="display:flex; gap:10px;">
            <button type="submit" class="btn btn-primary btn-sm">Gửi yêu cầu xác minh</button>
            <button type="button" class="btn btn-outline btn-sm" id="cancelClaimBtn">Hủy</button>
          </div>
        </form>
      `;
    }

    const matchesHTML =
      matches.length > 0
        ? `
        <div class="match-box">
          <strong>🔎 Tin đối ứng có thể liên quan:</strong>
          ${matches
            .map(
              (m) => `
            <div class="match-item-row">
              <div>
                <span class="badge ${m.item.type === "LOST" ? "badge-lost" : "badge-found"}" style="margin-right:6px;">${m.item.type}</span>
                <strong style="font-size:0.88rem;">${escapeHtml(m.item.title)}</strong>
                <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">${m.reasons.join(" · ")}</div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" data-open-item="${m.item.id}">Mở tin</button>
            </div>
          `
            )
            .join("")}
        </div>
      `
        : "";

    const bodyHTML = `
      <div class="detail-top-grid">
        <div class="detail-visual">${thumb}</div>
        <div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
            <span class="badge ${item.type === "LOST" ? "badge-lost" : "badge-found"}">${item.type === "LOST" ? "BÁO MẤT (LOST)" : "NHẶT ĐƯỢC (FOUND)"}</span>
            <span class="badge ${st.badgeClass}">${st.label}</span>
            ${item.isDemo ? `<span class="badge badge-neutral">Tin mẫu</span>` : ""}
          </div>
          <h2 style="font-size:1.3rem; line-height:1.3;">${escapeHtml(item.title)}</h2>
          <div class="detail-meta-list">
            <div><strong>Danh mục:</strong> ${escapeHtml(item.category)}</div>
            <div><strong>Khu vực ULIS:</strong> 📍 ${escapeHtml(item.areaName)}</div>
            <div><strong>Thời gian:</strong> 🕒 ${escapeHtml(formatItemTime(item))} (${escapeHtml(item.date)})</div>
            <div><strong>Người đăng:</strong> 👤 ${escapeHtml(item.authorName)} ${item.authorRole ? `<span class="badge badge-neutral" style="margin-left:4px;">${escapeHtml(item.authorRole)}</span>` : ""}</div>
          </div>
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <h4 style="font-size:0.95rem; margin-bottom:4px;">Mô tả công khai</h4>
        <p style="color:var(--text-secondary); font-size:0.92rem;">${escapeHtml(item.publicDesc)}</p>
      </div>

      <div style="background:#F8FAFC; border:1px solid var(--border); border-radius:10px; padding:12px 14px; font-size:0.88rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          <div>
            <strong>🤝 Hướng dẫn liên hệ / Bàn giao an toàn:</strong>
            <p style="color:var(--text-secondary); margin-top:3px;">${escapeHtml(item.handoverNote)}</p>
          </div>
          ${
            !isOwner && item.status !== "RETURNED"
              ? `<button type="button" class="btn btn-primary btn-sm" id="startItemChatBtn">💬 Nhắn tin kín</button>`
              : ""
          }
        </div>
      </div>

      ${actionHTML}
      ${
        isAdmin && !isOwner && item.status !== "RETURNED"
          ? `<div style="margin-top:14px; padding:12px 14px; background:#F1F5F9; border:1px solid var(--border); border-radius:10px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
              <span style="font-size:0.84rem; font-weight:700; color:var(--brand);">Công cụ Quản trị viên:</span>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" id="modalEditItemBtn">✏️ Sửa nội dung tin</button>
                <button type="button" class="btn btn-lost btn-sm" id="modalAdminDeleteBtn">🗑️ Xóa tin</button>
              </div>
            </div>`
          : ""
      }
      ${matchesHTML}
    `;

    openModal("Chi tiết tin đăng", bodyHTML);

    const modalEditItemBtn = document.getElementById("modalEditItemBtn");
    if (modalEditItemBtn) {
      modalEditItemBtn.addEventListener("click", () => openEditItemModal(item.id));
    }

    const modalAdminDeleteBtn = document.getElementById("modalAdminDeleteBtn");
    if (modalAdminDeleteBtn) {
      modalAdminDeleteBtn.addEventListener("click", async () => {
        if (!confirm("Bạn chắc chắn muốn xóa tin này?")) return;
        if (useFirebase) {
          await db.collection("items").doc(item.id).delete();
        } else {
          state.items = state.items.filter((i) => i.id !== item.id);
          saveLocalState();
          renderAll();
        }
        closeModal();
        showToast("Đã xóa tin đăng!", "success");
      });
    }

    const startItemChatBtn = document.getElementById("startItemChatBtn");
    if (startItemChatBtn) {
      startItemChatBtn.addEventListener("click", () => {
        if (!state.currentUser) {
          openAuthModal("login", "Đăng nhập hoặc tạo tài khoản để mở đoạn chat kín với người đăng tin này!");
          return;
        }
        openOrCreateChat(item, item.authorId, item.authorName);
      });
    }

    const showClaimBtn = document.getElementById("showClaimFormBtn");
    if (showClaimBtn) {
      showClaimBtn.addEventListener("click", () => {
        if (!state.currentUser) {
          openAuthModal("login", "Hãy đăng nhập hoặc tạo tài khoản để gửi yêu cầu xác minh món đồ này!");
          return;
        }
        document.getElementById("claimForm").classList.remove("hidden");
        document.getElementById("claimTriggerWrap").classList.add("hidden");
      });
    }

    const cancelClaimBtn = document.getElementById("cancelClaimBtn");
    if (cancelClaimBtn) {
      cancelClaimBtn.addEventListener("click", () => {
        document.getElementById("claimForm").classList.add("hidden");
        document.getElementById("claimTriggerWrap").classList.remove("hidden");
      });
    }

    const reportSuspiciousBtn = document.getElementById("reportSuspiciousBtn");
    if (reportSuspiciousBtn) {
      reportSuspiciousBtn.addEventListener("click", () => {
        if (useFirebase) {
          db.collection("reports").add({
            itemId: item.id,
            itemTitle: item.title,
            reporterName: state.currentUser ? state.currentUser.name : "Khách",
            createdAt: Date.now()
          });
        }
        showToast("Đã gửi báo cáo tin sai tới quản trị viên.", "warn");
      });
    }

    const claimForm = document.getElementById("claimForm");
    if (claimForm) {
      claimForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const answer = document.getElementById("claimAnswer").value.trim();
        const meetingNote = document.getElementById("claimMeeting").value.trim();
        await submitClaim(item, answer, meetingNote);
      });
    }

    const markReturnedBtn = document.getElementById("modalMarkReturnedBtn");
    if (markReturnedBtn) {
      markReturnedBtn.addEventListener("click", async () => {
        await updateItemStatus(item.id, "RETURNED");
        closeModal();
      });
    }

    const modalUpdateImageInput = document.getElementById("modalUpdateImageInput");
    if (modalUpdateImageInput) {
      modalUpdateImageInput.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          const compressed = await compressImage(file, 640, 0.72);
          if (useFirebase) {
            await db.collection("items").doc(item.id).update({ imageData: compressed });
          } else {
            item.imageData = compressed;
            saveLocalState();
            renderAll();
          }
          showToast("Đã cập nhật ảnh món đồ thành công!", "success");
          openItemDetail(item.id);
        } catch (err) {
          showToast("Không đọc được định dạng ảnh này (nếu là ảnh iPhone .HEIC hãy chuyển sang JPG/PNG).", "warn");
        }
      });
    }

    const goProfileBtn = document.getElementById("modalGoProfileClaimsBtn");
    if (goProfileBtn) {
      goProfileBtn.addEventListener("click", () => {
        closeModal();
        state.profileTab = "incoming";
        switchView("profile");
      });
    }
  }

  function openEditItemModal(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    const user = state.currentUser;
    if (!item || !user || (item.authorId !== user.id && !user.isAdmin)) {
      showToast("Bạn không có quyền chỉnh sửa tin đăng này.", "warn");
      return;
    }

    let draftImageData = item.imageData || "";

    const catOptions = CATEGORIES.map(
      (c) => `<option value="${escapeHtml(c)}" ${item.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`
    ).join("");

    const areaOptions = ULIS_AREAS.map(
      (a) => `<option value="${a.id}" ${item.areaId === a.id ? "selected" : ""}>${escapeHtml(a.name)}</option>`
    ).join("");

    const statusOptions = [
      { value: "LOST", label: "Đang tìm (Lost)" },
      { value: "FOUND", label: "Đã nhặt được (Found)" },
      { value: "CLAIM_REQUESTED", label: "Có yêu cầu nhận" },
      { value: "MATCHED", label: "Đang kết nối" },
      { value: "RETURNED", label: "Đã trao trả (RETURNED)" }
    ]
      .map(
        (s) => `<option value="${s.value}" ${item.status === s.value ? "selected" : ""}>${s.label}</option>`
      )
      .join("");

    const bodyHTML = `
      <form id="editItemForm">
        <div class="form-row">
          <div class="form-field">
            <label for="editType">Loại tin *</label>
            <select id="editType" class="form-control" required>
              <option value="LOST" ${item.type === "LOST" ? "selected" : ""}>Báo mất đồ (LOST)</option>
              <option value="FOUND" ${item.type === "FOUND" ? "selected" : ""}>Nhặt được đồ (FOUND)</option>
            </select>
          </div>
          <div class="form-field">
            <label for="editStatus">Trạng thái *</label>
            <select id="editStatus" class="form-control" required>${statusOptions}</select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-field">
            <label for="editTitle">Tên món đồ *</label>
            <input type="text" id="editTitle" class="form-control" required value="${escapeHtml(item.title)}" />
          </div>
          <div class="form-field">
            <label for="editCategory">Danh mục *</label>
            <select id="editCategory" class="form-control" required>${catOptions}</select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-field">
            <label for="editArea">Khu vực tại ULIS *</label>
            <select id="editArea" class="form-control" required>${areaOptions}</select>
          </div>
          <div class="form-field">
            <label for="editDate">Ngày mất / nhặt *</label>
            <input type="date" id="editDate" class="form-control" required value="${escapeHtml(item.date || "")}" />
          </div>
        </div>

        <div class="form-field">
          <label for="editPublicDesc">Mô tả chung (hiển thị công khai) *</label>
          <textarea id="editPublicDesc" class="form-control" rows="3" required>${escapeHtml(item.publicDesc)}</textarea>
        </div>

        <div class="secret-field-box" style="margin-bottom:14px;">
          <label for="editSecretDetail" style="display:block; font-weight:700; font-size:0.86rem; margin-bottom:6px; color:#92400E;">
            🔒 Đặc điểm nhận dạng bí mật (Ẩn khỏi bài công khai) *
          </label>
          <textarea id="editSecretDetail" class="form-control" rows="2" required>${escapeHtml(item.secretDetail)}</textarea>
        </div>

        <div class="form-field">
          <label for="editHandover">Hướng dẫn liên hệ / Bàn giao an toàn *</label>
          <input type="text" id="editHandover" class="form-control" required value="${escapeHtml(item.handoverNote)}" />
        </div>

        <div class="form-field">
          <label>📷 Ảnh món đồ</label>
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:4px;">
            <label for="editImageInput" class="btn btn-outline btn-sm" style="cursor:pointer; margin:0;">Chọn / Đổi ảnh mới</label>
            <input type="file" id="editImageInput" accept="image/*" style="display:none;" />
            <button type="button" class="btn btn-outline btn-sm ${draftImageData ? "" : "hidden"}" id="editRemoveImgBtn">✕ Xóa ảnh</button>
          </div>
          <div id="editImgPreviewWrap" class="${draftImageData ? "" : "hidden"}" style="margin-top:10px;">
            <img id="editImgPreview" src="${draftImageData}" alt="Ảnh món đồ" style="max-height:180px; border-radius:10px; border:1px solid var(--border); display:block;" />
          </div>
        </div>

        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
          <button type="submit" class="btn btn-primary" id="saveEditItemBtn">💾 Lưu thay đổi</button>
          <button type="button" class="btn btn-outline" id="cancelEditItemBtn">Hủy</button>
        </div>
      </form>
    `;

    openModal("Chỉnh sửa nội dung tin đăng", bodyHTML);

    const imgInput = document.getElementById("editImageInput");
    const imgWrap = document.getElementById("editImgPreviewWrap");
    const imgEl = document.getElementById("editImgPreview");
    const removeBtn = document.getElementById("editRemoveImgBtn");

    imgInput.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        draftImageData = await compressImage(file, 640, 0.72);
        imgEl.src = draftImageData;
        imgWrap.classList.remove("hidden");
        removeBtn.classList.remove("hidden");
        showToast("Đã tải ảnh mới sẵn sàng lưu!", "success");
      } catch (err) {
        showToast("Không đọc được định dạng ảnh này (nếu là ảnh iPhone .HEIC hãy chọn ảnh JPG/PNG).", "warn");
      }
    });

    removeBtn.addEventListener("click", () => {
      draftImageData = "";
      imgInput.value = "";
      imgEl.src = "";
      imgWrap.classList.add("hidden");
      removeBtn.classList.add("hidden");
    });

    document.getElementById("cancelEditItemBtn").addEventListener("click", () => {
      if (state.currentView === "admin") closeModal();
      else openItemDetail(item.id);
    });

    document.getElementById("editItemForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById("saveEditItemBtn");
      saveBtn.disabled = true;
      saveBtn.textContent = "Đang lưu...";

      try {
        if (!draftImageData && imgInput.files && imgInput.files[0]) {
          draftImageData = await compressImage(imgInput.files[0], 640, 0.72);
        }
        const areaId = document.getElementById("editArea").value;
        const areaObj = ULIS_AREAS.find((a) => a.id === areaId);

        const updates = {
          type: document.getElementById("editType").value,
          status: document.getElementById("editStatus").value,
          title: document.getElementById("editTitle").value.trim(),
          category: document.getElementById("editCategory").value,
          areaId,
          areaName: areaObj ? areaObj.name : item.areaName,
          date: document.getElementById("editDate").value,
          publicDesc: document.getElementById("editPublicDesc").value.trim(),
          secretDetail: document.getElementById("editSecretDetail").value.trim(),
          handoverNote: document.getElementById("editHandover").value.trim(),
          imageData: draftImageData,
          updatedAt: Date.now()
        };

        if (useFirebase) {
          await db.collection("items").doc(item.id).update(updates);
          Object.assign(item, updates);
        } else {
          Object.assign(item, updates);
          saveLocalState();
          renderAll();
        }

        showToast("Đã lưu thay đổi nội dung tin đăng!", "success");
        if (state.currentView === "admin") {
          closeModal();
          renderAdminView();
        } else {
          openItemDetail(item.id);
        }
      } catch (err) {
        console.error("Update item error:", err);
        showToast("Lỗi khi lưu chỉnh sửa: " + err.message, "warn");
        saveBtn.disabled = false;
        saveBtn.textContent = "💾 Lưu thay đổi";
      }
    });
  }

  async function submitClaim(item, answer, meetingNote) {
    const user = state.currentUser;
    const newClaim = {
      itemId: item.id,
      itemTitle: item.title,
      itemOwnerId: item.authorId,
      claimantId: user.id,
      claimantName: user.name,
      answer,
      meetingNote,
      status: "PENDING",
      createdAt: Date.now()
    };

    const notifData = {
      userId: item.authorId,
      text: `${user.name} đã gửi yêu cầu xác minh cho tin “${item.title}”. Hãy vào Tài khoản để đối chiếu!`,
      itemId: item.id,
      time: "Vừa xong",
      createdAt: Date.now()
    };

    if (useFirebase) {
      await db.collection("claims").add(newClaim);
      await db.collection("items").doc(item.id).update({ status: "CLAIM_REQUESTED" });
      await db.collection("notifications").add(notifData);
    } else {
      state.claims.unshift({ id: "claim-" + Date.now(), ...newClaim });
      item.status = "CLAIM_REQUESTED";
      state.notifications.unshift({ id: "notif-" + Date.now(), ...notifData });
      saveLocalState();
      renderAll();
    }

    closeModal();
    showToast("Đã gửi yêu cầu xác minh thành công!", "success");
  }

  async function updateItemStatus(itemId, newStatus) {
    if (useFirebase) {
      await db.collection("items").doc(itemId).update({ status: newStatus });
    } else {
      const item = state.items.find((i) => i.id === itemId);
      if (item) item.status = newStatus;
      saveLocalState();
      renderAll();
    }
    showToast(`Đã cập nhật trạng thái tin sang: ${STATUS_META[newStatus].label}`, "success");
  }

  /* ========================
     Profile View
     ======================== */
  function renderProfile() {
    const user = state.currentUser;
    if (!user) return;

    document.getElementById("profileAvatarLg").textContent = user.initials;
    document.getElementById("profileName").textContent = user.name;
    const roleText = user.userType || "Sinh viên ULIS";
    document.getElementById("profileMeta").textContent = user.faculty ? `${roleText} · ${user.faculty}` : roleText;
    document.getElementById("profileEmail").textContent = user.email;

    const myPosts = state.items.filter((i) => i.authorId === user.id);
    const incomingClaims = state.claims.filter((c) => c.itemOwnerId === user.id);
    const sentClaims = state.claims.filter((c) => c.claimantId === user.id);
    const myNotifs = state.notifications.filter((n) => n.userId === user.id);

    document.getElementById("countMyPosts").textContent = myPosts.length;
    document.getElementById("countIncomingClaims").textContent = incomingClaims.length;
    document.getElementById("countSentClaims").textContent = sentClaims.length;
    document.getElementById("countNotifs").textContent = myNotifs.length;

    document.querySelectorAll("[data-profile-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-profile-tab") === state.profileTab);
    });

    const content = document.getElementById("profileTabContent");

    if (state.profileTab === "posts") {
      if (myPosts.length === 0) {
        content.innerHTML = `<div class="form-card" style="text-align:center;"><p>Bạn chưa đăng tin nào.</p><button type="button" class="btn btn-primary btn-sm" style="margin-top:12px;" data-nav="report">+ Đăng tin đầu tiên</button></div>`;
      } else {
        content.innerHTML = `<div class="items-grid">${myPosts.map(createItemCardHTML).join("")}</div>`;
      }
    } else if (state.profileTab === "incoming") {
      if (incomingClaims.length === 0) {
        content.innerHTML = `<div class="form-card"><p style="color:var(--text-secondary);">Chưa có yêu cầu nhận đồ nào gửi tới các tin của bạn.</p></div>`;
      } else {
        content.innerHTML = incomingClaims
          .map((c) => {
            const item = state.items.find((i) => i.id === c.itemId);
            const secret = item ? item.secretDetail : "";
            const isReturned = item && item.status === "RETURNED";
            return `
              <div class="claim-card">
                <div style="display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap;">
                  <div>
                    <strong style="font-size:1rem;">${escapeHtml(c.itemTitle)}</strong>
                    <div style="font-size:0.83rem; color:var(--text-muted);">Người yêu cầu: <strong>${escapeHtml(c.claimantName)}</strong> · Trạng thái: <strong>${c.status}</strong></div>
                  </div>
                  ${item ? `<span class="badge ${STATUS_META[item.status].badgeClass}">${STATUS_META[item.status].label}</span>` : ""}
                </div>

                <div class="claim-compare-grid">
                  <div class="compare-box secret">
                    <strong>🔒 Đặc điểm bí mật bạn đã lưu:</strong>
                    <p style="margin-top:4px;">${escapeHtml(secret)}</p>
                  </div>
                  <div class="compare-box answer">
                    <strong>💬 Câu trả lời xác minh của ${escapeHtml(c.claimantName)}:</strong>
                    <p style="margin-top:4px;">${escapeHtml(c.answer)}</p>
                    <p style="margin-top:6px; font-size:0.8rem; color:var(--text-secondary);"><em>Đề xuất gặp mặt:</em> ${escapeHtml(c.meetingNote)}</p>
                  </div>
                </div>

                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                  ${
                    c.status === "PENDING"
                      ? `
                    <button type="button" class="btn btn-primary btn-sm" data-claim-action="approve" data-claim-id="${c.id}">✅ Chấp nhận xác minh</button>
                    <button type="button" class="btn btn-outline btn-sm" data-claim-action="reject" data-claim-id="${c.id}">Từ chối</button>
                  `
                      : ""
                  }
                  ${
                    c.status === "APPROVED" && !isReturned
                      ? `<button type="button" class="btn btn-found btn-sm" data-claim-action="return" data-claim-id="${c.id}">🎉 Xác nhận đã trao trả (RETURNED)</button>`
                      : ""
                  }
                  ${isReturned ? `<span class="badge badge-returned">Đã hoàn tất trao trả an toàn</span>` : ""}
                  <button type="button" class="btn btn-outline btn-sm" data-start-chat-item="${c.itemId}" data-chat-other-id="${c.claimantId}" data-chat-other-name="${escapeHtml(c.claimantName)}">💬 Nhắn tin kín</button>
                </div>
              </div>
            `;
          })
          .join("");
      }
    } else if (state.profileTab === "sent") {
      if (sentClaims.length === 0) {
        content.innerHTML = `<div class="form-card"><p style="color:var(--text-secondary);">Bạn chưa gửi yêu cầu nhận đồ nào.</p></div>`;
      } else {
        content.innerHTML = sentClaims
          .map(
            (c) => `
          <div class="claim-card">
            <div style="display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap;">
              <strong>${escapeHtml(c.itemTitle)}</strong>
              <span class="badge ${c.status === "APPROVED" ? "badge-matched" : c.status === "REJECTED" ? "badge-lost" : "badge-claim"}">${c.status}</span>
            </div>
            <p style="font-size:0.88rem; color:var(--text-secondary); margin-top:8px;"><strong>Thông tin xác minh bạn đã gửi:</strong> ${escapeHtml(c.answer)}</p>
            <p style="font-size:0.82rem; color:var(--text-muted); margin-top:4px;">Hẹn gặp: ${escapeHtml(c.meetingNote)}</p>
            <div style="margin-top:10px;">
              <button type="button" class="btn btn-outline btn-sm" data-start-chat-item="${c.itemId}" data-chat-other-id="${c.itemOwnerId}" data-chat-other-name="${escapeHtml((state.items.find((i) => i.id === c.itemId) || {}).authorName || "Người đăng tin")}">💬 Nhắn tin với người đăng</button>
            </div>
          </div>
        `
          )
          .join("");
      }
    } else if (state.profileTab === "notifs") {
      if (myNotifs.length === 0) {
        content.innerHTML = `<div class="form-card"><p style="color:var(--text-secondary);">Chưa có thông báo mới.</p></div>`;
      } else {
        content.innerHTML = myNotifs
          .map(
            (n) => `
          <div class="claim-card" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
            <div>
              <p style="font-size:0.9rem;">🔔 ${escapeHtml(n.text)}</p>
              <span style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(n.time)}</span>
            </div>
            ${n.itemId ? `<button type="button" class="btn btn-outline btn-sm" data-open-item="${n.itemId}">Xem tin</button>` : ""}
          </div>
        `
          )
          .join("");
      }
    }
  }

  async function handleClaimAction(claimId, action) {
    const claim = state.claims.find((c) => c.id === claimId);
    if (!claim) return;
    const item = state.items.find((i) => i.id === claim.itemId);

    const newClaimStatus = action === "reject" ? "REJECTED" : "APPROVED";
    const newItemStatus = action === "approve" ? "MATCHED" : action === "return" ? "RETURNED" : (item ? item.type : "FOUND");

    if (useFirebase) {
      await db.collection("claims").doc(claimId).update({ status: newClaimStatus });
      if (item) await db.collection("items").doc(item.id).update({ status: newItemStatus });
      if (action === "approve" || action === "return") {
        await db.collection("notifications").add({
          userId: claim.claimantId,
          text:
            action === "approve"
              ? `Yêu cầu xác minh cho “${claim.itemTitle}” đã được chấp nhận! Hai bên có thể hẹn trao trả.`
              : `Chúc mừng! Tin “${claim.itemTitle}” đã được cập nhật ĐÃ TRAO TRẢ (RETURNED).`,
          itemId: claim.itemId,
          time: "Vừa xong",
          createdAt: Date.now()
        });
      }
    } else {
      claim.status = newClaimStatus;
      if (item) item.status = newItemStatus;
      saveLocalState();
      renderAll();
    }

    showToast(
      action === "approve"
        ? "Đã chấp nhận xác minh! Trạng thái chuyển sang Đang kết nối (MATCHED)."
        : action === "return"
        ? "Đã cập nhật trạng thái ĐÃ TRAO TRẢ (RETURNED)!"
        : "Đã từ chối yêu cầu xác minh.",
      action === "reject" ? "warn" : "success"
    );
  }

  /* ========================
     Feedback & Guide Modal
     ======================== */
  const STAR_LABELS = {
    1: "1/5 – Rất chưa hài lòng",
    2: "2/5 – Cần cải thiện nhiều",
    3: "3/5 – Bình thường",
    4: "4/5 – Hài lòng",
    5: "5/5 – Rất hài lòng"
  };

  function getFeedbackStars(f) {
    if (typeof f.stars === "number" && f.stars >= 1 && f.stars <= 5) return f.stars;
    const match = String(f.rating || "").match(/([1-5])\s*\/\s*5/);
    return match ? Number(match[1]) : 5;
  }

  function renderStarsHTML(count) {
    const rounded = Math.max(1, Math.min(5, Math.round(count)));
    let html = "";
    for (let i = 1; i <= 5; i++) {
      html += i <= rounded ? "★" : `<span class="star-empty">★</span>`;
    }
    return `<span class="stars-inline" aria-label="${rounded} trên 5 sao">${html}</span>`;
  }

  function formatFeedbackDate(ts) {
    if (!ts) return "";
    try {
      return new Date(ts).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch {
      return "";
    }
  }

  function createFeedbackCardHTML(f) {
    const stars = getFeedbackStars(f);
    const dateStr = formatFeedbackDate(f.createdAt);
    return `
      <div class="feedback-item-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">
          <div>
            <strong>${escapeHtml(f.name || "Người dùng")}</strong>
            ${f.userType ? `<span class="badge badge-neutral" style="margin-left:6px;">${escapeHtml(f.userType)}</span>` : ""}
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            ${renderStarsHTML(stars)}
            <span style="font-size:0.78rem; font-weight:700; color:#B45309;">${stars}/5</span>
          </div>
        </div>
        <div style="font-size:0.79rem; color:var(--brand); margin-bottom:4px;">
          Hữu ích: ${escapeHtml(f.usefulness || "Hữu ích")}${dateStr ? ` · <span style="color:var(--text-muted);">${dateStr}</span>` : ""}
        </div>
        <p style="color:var(--text-secondary);">${escapeHtml(f.comment)}</p>
      </div>
    `;
  }

  function padTwo(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function renderFeedbackCarousel() {
    const card = document.getElementById("fbCarouselCard");
    if (!card) return;

    const list = state.feedbacks || [];
    const total = list.length;

    const prevBtns = [document.getElementById("fbCarouselPrev"), document.getElementById("fbCarouselPrevMobile")].filter(Boolean);
    const nextBtns = [document.getElementById("fbCarouselNext"), document.getElementById("fbCarouselNextMobile")].filter(Boolean);
    const counters = [document.getElementById("fbCarouselCounter"), document.getElementById("fbCarouselCounterMobile")].filter(Boolean);

    if (total === 0) {
      state.feedbackCarouselIndex = 0;
      prevBtns.forEach((b) => (b.disabled = true));
      nextBtns.forEach((b) => (b.disabled = true));
      counters.forEach((c) => (c.textContent = "00 / 00"));
      card.innerHTML = `
        <div class="fb-carousel-text">
          <div class="fb-carousel-name">Chưa có phản hồi nào</div>
          <div class="fb-carousel-sub">Cộng đồng ULIS BACK2U</div>
          <p class="fb-carousel-quote">“Hãy là người đầu tiên chia sẻ trải nghiệm sử dụng BACK2U ở khung đánh giá bên dưới nhé!”</p>
        </div>
        <div class="fb-carousel-media">
          <div class="fb-carousel-fallback-avatar">★</div>
          <span style="color:#E2ECFF; font-size:0.84rem; font-weight:600;">ULIS BACK2U</span>
        </div>
      `;
      return;
    }

    if (state.feedbackCarouselIndex >= total) state.feedbackCarouselIndex = 0;
    if (state.feedbackCarouselIndex < 0) state.feedbackCarouselIndex = total - 1;

    const f = list[state.feedbackCarouselIndex];
    const stars = getFeedbackStars(f);
    const subParts = [];
    if (f.faculty) subParts.push(f.faculty);
    if (f.userType) subParts.push(f.userType);
    const subLine = subParts.join(" · ") || "Thành viên ULIS BACK2U";

    const mediaHTML = f.imageData
      ? `<img src="${f.imageData}" alt="${escapeHtml(f.name || "Người dùng")}" />`
      : `
        <div class="fb-carousel-fallback-avatar">${escapeHtml(getInitials(f.name || "U"))}</div>
        <div style="color:#FFFFFF; font-weight:700; font-size:0.9rem;">${escapeHtml(f.userType || "ULIS BACK2U")}</div>
        <div style="margin-top:4px;">${renderStarsHTML(stars)}</div>
      `;

    card.innerHTML = `
      <div class="fb-carousel-text">
        <div class="fb-carousel-name">${escapeHtml(f.name || "Người dùng BACK2U")}</div>
        <div class="fb-carousel-sub">${escapeHtml(subLine)}</div>
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
          ${renderStarsHTML(stars)}
          <span style="font-size:0.82rem; font-weight:700; color:#B45309;">${stars}/5</span>
        </div>
        <p class="fb-carousel-quote">“${escapeHtml(f.comment)}”</p>
      </div>
      <div class="fb-carousel-media">${mediaHTML}</div>
    `;

    const counterText = `${padTwo(state.feedbackCarouselIndex + 1)} / ${padTwo(total)}`;
    counters.forEach((c) => (c.textContent = counterText));
    prevBtns.forEach((b) => (b.disabled = total <= 1));
    nextBtns.forEach((b) => (b.disabled = total <= 1));
  }

  function renderFeedbackList() {
    renderFeedbackCarousel();
    const total = state.feedbacks.length;
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;

    state.feedbacks.forEach((f) => {
      const s = getFeedbackStars(f);
      counts[s] = (counts[s] || 0) + 1;
      sum += s;
    });

    const avg = total > 0 ? sum / total : 0;

    // 1. Update Summary Box on Feedback Page
    const summaryBox = document.getElementById("feedbackSummaryBox");
    if (summaryBox) {
      const barsHTML = [5, 4, 3, 2, 1]
        .map((star) => {
          const pct = total > 0 ? Math.round((counts[star] / total) * 100) : 0;
          return `
            <div class="rating-bar-row">
              <span style="width:28px; font-weight:700;">${star} ★</span>
              <div class="rating-bar-track"><div class="rating-bar-fill" style="width:${pct}%;"></div></div>
              <span style="width:28px; text-align:right; color:var(--text-muted);">${counts[star]}</span>
            </div>
          `;
        })
        .join("");

      summaryBox.innerHTML = `
        <div style="text-align:center;">
          <div class="rating-big-score">${total > 0 ? avg.toFixed(1) : "—"}</div>
          <div style="margin:4px 0;">${total > 0 ? renderStarsHTML(avg) : `<span class="stars-inline" style="opacity:0.35;">★★★★★</span>`}</div>
          <div style="font-size:0.82rem; color:var(--text-muted);">${total} lượt đánh giá</div>
        </div>
        <div>${barsHTML}</div>
      `;
    }

    // 2. Update Full List on Feedback Page
    const wrap = document.getElementById("feedbackListWrap");
    if (wrap) {
      if (total === 0) {
        wrap.innerHTML = `<p style="font-size:0.88rem; color:var(--text-muted); text-align:center; padding:18px 0;">Chưa có đánh giá nào. Hãy là người đầu tiên chấm sao cho BACK2U nhé!</p>`;
      } else {
        wrap.innerHTML = state.feedbacks.map(createFeedbackCardHTML).join("");
      }
    }

    // 3. Update Home Page Preview Card
    const homeAvg = document.getElementById("homeAvgRating");
    const homeStars = document.getElementById("homeAvgStars");
    const homeCount = document.getElementById("homeRatingCount");
    const homePrev = document.getElementById("homeFeedbackPreview");

    if (homeAvg) homeAvg.textContent = total > 0 ? avg.toFixed(1) : "—";
    if (homeStars) homeStars.innerHTML = total > 0 ? renderStarsHTML(avg) : `<span class="stars-inline" style="opacity:0.35;">★★★★★</span>`;
    if (homeCount) homeCount.textContent = total > 0 ? `Dựa trên ${total} lượt đánh giá từ cộng đồng` : "Hãy là người đầu tiên đánh giá trải nghiệm BACK2U!";
    if (homePrev) {
      if (total === 0) {
        homePrev.innerHTML = `<p style="font-size:0.86rem; color:var(--text-secondary);">Mọi đánh giá sao và góp ý thực tế của sinh viên, giảng viên và khách tới ULIS sẽ hiển thị công khai tại đây.</p>`;
      } else {
        homePrev.innerHTML = state.feedbacks.slice(0, 2).map(createFeedbackCardHTML).join("");
      }
    }
  }

  function openDemoGuideModal() {
    openModal(
      "Hướng dẫn sử dụng & Trải nghiệm BACK2U",
      `
      <ol style="padding-left:20px; display:flex; flex-direction:column; gap:10px; font-size:0.9rem; color:var(--text-main);">
        <li><strong>Tạo tài khoản:</strong> Bấm nút <em>Đăng nhập / Đăng ký</em> ở góc trên bên phải để tạo tài khoản mới bằng Email &amp; Mật khẩu.</li>
        <li><strong>Đăng tin Lost / Found:</strong> Vào mục <strong>Đăng tin</strong>, chọn loại tin, khu vực trên sơ đồ ULIS và điền <em>Đặc điểm bí mật</em> (sẽ bị ẩn khỏi bài công khai).</li>
        <li><strong>Tìm đồ &amp; Bản đồ:</strong> Tra cứu theo từ khóa hoặc bấm trực tiếp vào các tòa nhà (B2, Sunwah, Khu C, A1–A3, Căng tin...) trên bản đồ ngang ULIS.</li>
        <li><strong>Xác minh &amp; Trao trả:</strong> Người khác mở tin, bấm <em>“Tôi nghĩ đây là đồ của mình”</em> và nhập đặc điểm bí mật → Chủ bài đăng vào <strong>Tài khoản</strong> để duyệt và chuyển trạng thái sang <strong>RETURNED</strong>.</li>
      </ol>

      <div style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:10px;">
          <strong style="font-size:0.95rem; color:var(--brand);">🎬 Video hướng dẫn sử dụng chi tiết</strong>
          <a href="https://drive.google.com/file/d/1IuVEQteCr-xDv-ZqMPFVzzj4BOs4HBfs/view" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">↗ Mở trên Drive</a>
        </div>
        <div class="video-guide-frame" style="padding:0; min-height:280px;">
          <iframe
            src="https://drive.google.com/file/d/1IuVEQteCr-xDv-ZqMPFVzzj4BOs4HBfs/preview"
            title="Video hướng dẫn sử dụng ULIS BACK2U"
            allow="autoplay; fullscreen"
            allowfullscreen
            loading="lazy">
          </iframe>
        </div>
      </div>
      `
    );
  }

  /* ========================
     Admin Dashboard View
     ======================== */
  async function renderAdminView() {
    const content = document.getElementById("adminTabContent");
    if (!content) return;

    document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-admin-tab") === adminState.tab);
    });

    if (!useFirebase) {
      content.innerHTML = `<div class="form-card"><p>Chức năng quản trị cần chạy ở chế độ Firebase Live.</p></div>`;
      return;
    }

    content.innerHTML = `<div class="form-card"><p>Đang tải dữ liệu quản trị...</p></div>`;

    if (adminState.tab === "items") {
      if (state.items.length === 0) {
        content.innerHTML = `<div class="form-card"><p>Chưa có tin đăng nào.</p></div>`;
        return;
      }
      content.innerHTML = state.items.map((item) => `
        <div class="claim-card" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <div>
            <span class="badge ${item.type === "LOST" ? "badge-lost" : "badge-found"}">${item.type}</span>
            <strong style="margin-left:6px;">${escapeHtml(item.title)}</strong>
            <div style="font-size:0.82rem; color:var(--text-muted); margin-top:4px;">
              Người đăng: ${escapeHtml(item.authorName)} · 📍 ${escapeHtml(item.areaName)}
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-open-item="${item.id}">Xem</button>
            <button type="button" class="btn btn-primary btn-sm" data-edit-item="${item.id}">✏️ Sửa tin</button>
            <button type="button" class="btn btn-lost btn-sm" data-admin-delete-item="${item.id}">🗑️ Xóa tin</button>
          </div>
        </div>
      `).join("");
    } else if (adminState.tab === "reports") {
      const snap = await db.collection("reports").orderBy("createdAt", "desc").get();
      const reports = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (reports.length === 0) {
        content.innerHTML = `<div class="form-card"><p>Chưa có báo cáo vi phạm nào.</p></div>`;
        return;
      }
      content.innerHTML = reports.map((r) => `
        <div class="claim-card" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <div>
            <strong>🚩 Tin bị báo cáo: ${escapeHtml(r.itemTitle)}</strong>
            <div style="font-size:0.82rem; color:var(--text-muted); margin-top:4px;">
              Người báo cáo: ${escapeHtml(r.reporterName || "Ẩn danh")}
            </div>
          </div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-outline btn-sm" data-open-item="${r.itemId}">Mở tin</button>
            <button type="button" class="btn btn-lost btn-sm" data-admin-delete-item="${r.itemId}">Xóa tin</button>
            <button type="button" class="btn btn-outline btn-sm" data-admin-dismiss-report="${r.id}">Đã xử lý</button>
          </div>
        </div>
      `).join("");
    } else if (adminState.tab === "feedbacks") {
      const snap = await db.collection("feedbacks").orderBy("createdAt", "desc").get();
      const feedbacks = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (feedbacks.length === 0) {
        content.innerHTML = `<div class="form-card"><p>Chưa có góp ý nào từ người dùng.</p></div>`;
        return;
      }
      content.innerHTML = feedbacks.map((f) => `
        <div class="claim-card" style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
          <div style="flex:1; min-width:220px;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">
              <strong>${escapeHtml(f.name || "Ẩn danh")}</strong>
              ${f.userType ? `<span class="badge badge-neutral">${escapeHtml(f.userType)}</span>` : ""}
              ${renderStarsHTML(getFeedbackStars(f))}
              <span class="badge badge-matched">${getFeedbackStars(f)}/5</span>
            </div>
            <div style="font-size:0.8rem; color:var(--brand); margin-bottom:4px;">Mức độ hữu ích: ${escapeHtml(f.usefulness || "")}</div>
            <p style="font-size:0.9rem; color:var(--text-secondary);">${escapeHtml(f.comment)}</p>
          </div>
          <div>
            <button type="button" class="btn btn-outline btn-sm" data-admin-delete-feedback="${f.id}">🗑️ Xóa góp ý</button>
          </div>
        </div>
      `).join("");
    } else if (adminState.tab === "users") {
      const snap = await db.collection("users").get();
      const users = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      content.innerHTML = users.map((u) => {
        const isSuper = SUPER_ADMIN_EMAILS.includes((u.email || "").toLowerCase());
        const isAdmin = isSuper || u.role === "admin";
        const uType = u.userType || "Sinh viên ULIS";
        return `
          <div class="claim-card" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
            <div>
              <strong>${escapeHtml(u.name || "Chưa đặt tên")}</strong>
              <span class="badge badge-neutral" style="margin-left:6px;">${escapeHtml(uType)}</span>
              ${isAdmin ? `<span class="badge badge-found" style="margin-left:4px;">ADMIN</span>` : ""}
              <div style="font-size:0.82rem; color:var(--text-muted); margin-top:4px;">
                ${escapeHtml(u.email)}${u.faculty ? " · " + escapeHtml(u.faculty) : ""}
              </div>
            </div>
            <div>
              ${isSuper
                ? `<span style="font-size:0.8rem; color:var(--text-muted);">Super Admin</span>`
                : `<button type="button" class="btn ${isAdmin ? "btn-outline" : "btn-primary"} btn-sm" data-admin-toggle-role="${u.id}" data-next-role="${isAdmin ? "user" : "admin"}">
                    ${isAdmin ? "Gỡ quyền Admin" : "Cấp quyền Admin"}
                  </button>`
              }
            </div>
          </div>
        `;
      }).join("");
    }
  }

  /* ========================
     Private 1-on-1 Chat Module
     ======================== */
  function getMyChats() {
    if (!state.currentUser) return [];
    return state.chats
      .filter((c) => Array.isArray(c.participants) && c.participants.includes(state.currentUser.id))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function buildChatId(itemId, uidA, uidB) {
    const cleanItem = String(itemId || "general").replace(/[^a-zA-Z0-9_-]/g, "");
    const pair = [String(uidA), String(uidB)].sort().join("_").replace(/[^a-zA-Z0-9_-]/g, "");
    return `chat_${cleanItem}_${pair}`;
  }

  function getOtherParticipant(chat) {
    const me = state.currentUser ? state.currentUser.id : "";
    const otherId = (chat.participants || []).find((id) => id !== me) || me;
    const otherName = (chat.participantNames && chat.participantNames[otherId]) || "Người dùng BACK2U";
    return { id: otherId, name: otherName };
  }

  function formatChatTime(ts) {
    if (!ts) return "";
    try {
      const d = new Date(ts);
      const now = new Date();
      const sameDay = d.toDateString() === now.toDateString();
      if (sameDay) {
        return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
      }
      return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }

  async function openOrCreateChat(item, otherId, otherName) {
    const user = state.currentUser;
    if (!user) {
      openAuthModal("login", "Đăng nhập hoặc tạo tài khoản để nhắn tin kín trên BACK2U.");
      return;
    }
    if (!otherId || otherId === user.id) {
      showToast("Đây là tin đăng của chính bạn.", "info");
      return;
    }

    const itemId = item ? item.id : "general";
    const itemTitle = item ? item.title : "Trao đổi trên BACK2U";
    const itemType = item ? item.type : "FOUND";
    const chatId = buildChatId(itemId, user.id, otherId);

    const existing = state.chats.find((c) => c.id === chatId);
    if (!existing) {
      const newChat = {
        id: chatId,
        itemId,
        itemTitle,
        itemType,
        participants: [user.id, otherId],
        participantNames: {
          [user.id]: user.name,
          [otherId]: otherName || "Người dùng BACK2U"
        },
        messages: [],
        lastMessage: "",
        lastSenderId: "",
        unreadBy: {
          [user.id]: 0,
          [otherId]: 0
        },
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      if (useFirebase) {
        try {
          const ref = db.collection("chats").doc(chatId);
          const snap = await ref.get();
          if (!snap.exists) {
            await ref.set(newChat);
          }
          if (!state.chats.some((c) => c.id === chatId)) {
            state.chats.unshift(snap.exists ? { id: snap.id, ...snap.data() } : newChat);
          }
        } catch (err) {
          console.error("Create chat error:", err);
          showToast("Không thể mở đoạn chat: " + err.message, "warn");
          return;
        }
      } else {
        state.chats.unshift(newChat);
        saveLocalState();
      }
    }

    state.activeChatId = chatId;
    closeModal();
    switchView("chat");
    const layout = document.getElementById("chatLayout");
    if (layout) layout.classList.add("mobile-chat-open");
    await markChatAsRead(chatId);
  }

  async function markChatAsRead(chatId) {
    if (!state.currentUser || !chatId) return;
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const myUnread = (chat.unreadBy && chat.unreadBy[state.currentUser.id]) || 0;
    if (myUnread === 0) return;

    if (useFirebase) {
      try {
        await db.collection("chats").doc(chatId).update({
          [`unreadBy.${state.currentUser.id}`]: 0
        });
      } catch (err) {
        console.warn("Mark chat read error:", err);
      }
    } else {
      chat.unreadBy = chat.unreadBy || {};
      chat.unreadBy[state.currentUser.id] = 0;
      saveLocalState();
      renderUserUI();
      renderChatView();
    }
  }

  async function sendChatMessage(chatId, text) {
    const user = state.currentUser;
    if (!user || !chatId || !text.trim()) return;
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;

    const cleanText = text.trim();
    const other = getOtherParticipant(chat);
    const msg = {
      id: "msg_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      senderId: user.id,
      senderName: user.name,
      text: cleanText,
      createdAt: Date.now()
    };

    if (useFirebase) {
      try {
        await db.collection("chats").doc(chatId).update({
          messages: firebase.firestore.FieldValue.arrayUnion(msg),
          lastMessage: cleanText,
          lastSenderId: user.id,
          updatedAt: Date.now(),
          [`unreadBy.${user.id}`]: 0,
          [`unreadBy.${other.id}`]: firebase.firestore.FieldValue.increment(1)
        });
      } catch (err) {
        console.error("Send message error:", err);
        showToast("Gửi tin nhắn thất bại: " + err.message, "warn");
      }
    } else {
      chat.messages = chat.messages || [];
      chat.messages.push(msg);
      chat.lastMessage = cleanText;
      chat.lastSenderId = user.id;
      chat.updatedAt = Date.now();
      chat.unreadBy = chat.unreadBy || {};
      chat.unreadBy[user.id] = 0;
      chat.unreadBy[other.id] = (chat.unreadBy[other.id] || 0) + 1;
      saveLocalState();
      renderUserUI();
      renderChatView();
    }
  }

  function renderChatView() {
    const sidebarList = document.getElementById("chatSidebarList");
    const mainPane = document.getElementById("chatMainPane");
    const countBadge = document.getElementById("chatTotalCount");
    const layout = document.getElementById("chatLayout");
    if (!sidebarList || !mainPane || !state.currentUser) return;

    const myChats = getMyChats();
    if (countBadge) countBadge.textContent = myChats.length;

    if (myChats.length === 0) {
      sidebarList.innerHTML = `
        <div style="text-align:center; padding:28px 14px; color:var(--text-muted); font-size:0.86rem;">
          <div style="font-size:1.8rem; margin-bottom:6px;">💬</div>
          Bạn chưa có cuộc trò chuyện nào.<br/>
          Mở một tin đăng và bấm <strong>“Nhắn tin kín”</strong> để bắt đầu!
        </div>
      `;
      mainPane.innerHTML = `
        <div class="chat-empty-pane">
          <div style="font-size:2.4rem; margin-bottom:10px;">🔒</div>
          <h3 style="color:var(--text-main); margin-bottom:6px;">Chưa có đoạn chat nào</h3>
          <p style="font-size:0.88rem; max-width:340px; margin-bottom:16px;">Mọi đoạn chat giữa bạn và người đăng tin đều hoàn toàn kín đáo, chỉ 2 người tham gia mới nhìn thấy.</p>
          <button type="button" class="btn btn-primary btn-sm" data-nav="find">🔎 Tra cứu tin đăng</button>
        </div>
      `;
      return;
    }

    if (!state.activeChatId || !myChats.some((c) => c.id === state.activeChatId)) {
      state.activeChatId = myChats[0].id;
    }

    sidebarList.innerHTML = myChats
      .map((chat) => {
        const other = getOtherParticipant(chat);
        const unread = (chat.unreadBy && chat.unreadBy[state.currentUser.id]) || 0;
        const isActive = chat.id === state.activeChatId;
        const preview = chat.lastMessage
          ? (chat.lastSenderId === state.currentUser.id ? "Bạn: " : "") + chat.lastMessage
          : "Bắt đầu cuộc trò chuyện...";
        return `
          <button type="button" class="chat-thread-item ${isActive ? "active" : ""}" data-select-chat="${chat.id}">
            <div class="chat-avatar">${escapeHtml(getInitials(other.name))}</div>
            <div class="chat-thread-meta">
              <div class="chat-thread-top">
                <span class="chat-thread-name">${escapeHtml(other.name)}</span>
                ${
                  unread > 0
                    ? `<span class="notif-count">${unread}</span>`
                    : `<span style="font-size:0.7rem; color:var(--text-muted); flex-shrink:0;">${formatChatTime(chat.updatedAt)}</span>`
                }
              </div>
              <div class="chat-thread-item-title">${chat.itemType === "LOST" ? "🔴" : "🟢"} ${escapeHtml(chat.itemTitle)}</div>
              <div class="chat-thread-preview" style="${unread > 0 ? "color:var(--text-main); font-weight:700;" : ""}">${escapeHtml(preview)}</div>
            </div>
          </button>
        `;
      })
      .join("");

    const activeChat = myChats.find((c) => c.id === state.activeChatId);
    if (!activeChat) return;

    const other = getOtherParticipant(activeChat);
    const messages = activeChat.messages || [];

    // Preserve draft text if re-rendering due to incoming snapshot
    const prevInput = document.getElementById("chatMessageInput");
    const prevDraft = prevInput && prevInput.getAttribute("data-chat-id") === activeChat.id ? prevInput.value : "";

    const messagesHTML =
      messages.length === 0
        ? `
          <div style="margin:auto; text-align:center; color:var(--text-muted); font-size:0.86rem; max-width:340px;">
            <div style="font-size:1.8rem; margin-bottom:6px;">🔒</div>
            Đây là đoạn chat kín giữa bạn và <strong>${escapeHtml(other.name)}</strong> về món đồ <em>“${escapeHtml(activeChat.itemTitle)}”</em>. Hãy gửi lời chào để xác minh và hẹn trao trả!
          </div>
        `
        : messages
            .map((m) => {
              const isMe = m.senderId === state.currentUser.id;
              return `
                <div class="chat-bubble-row ${isMe ? "me" : "other"}">
                  <div class="chat-bubble">${escapeHtml(m.text)}</div>
                  <span class="chat-bubble-time">${isMe ? "Bạn" : escapeHtml(m.senderName || other.name)} · ${formatChatTime(m.createdAt)}</span>
                </div>
              `;
            })
            .join("");

    mainPane.innerHTML = `
      <div class="chat-main-head">
        <div class="chat-head-left">
          <button type="button" class="btn btn-outline btn-sm chat-mobile-back" id="chatBackToListBtn" aria-label="Quay lại danh sách">
            <span class="chat-back-arrow">←</span><span class="chat-back-label"> Danh sách</span>
          </button>
          <div class="chat-avatar">${escapeHtml(getInitials(other.name))}</div>
          <div class="chat-head-info">
            <div class="chat-head-name">${escapeHtml(other.name)}</div>
            <div class="chat-head-sub">🔒 ${escapeHtml(activeChat.itemTitle)}</div>
          </div>
        </div>
        ${
          activeChat.itemId && activeChat.itemId !== "general"
            ? `<button type="button" class="btn btn-outline btn-sm chat-view-item-btn" data-open-item="${activeChat.itemId}">Tin gốc</button>`
            : ""
        }
      </div>

      <div class="chat-messages" id="chatMessagesBox">${messagesHTML}</div>

      <div class="chat-safety-bar">
        <span>ℹ️</span>
        <span>Hẹn trao trả tại nơi công cộng trong khuôn viên ULIS (sảnh Nhà B2, Sunwah, căng tin...) để đảm bảo an toàn.</span>
      </div>

      <form class="chat-input-form" id="chatMessageForm">
        <input
          type="text"
          id="chatMessageInput"
          data-chat-id="${activeChat.id}"
          class="form-control"
          placeholder="Nhập tin nhắn kín cho ${escapeHtml(other.name)}..."
          autocomplete="off"
          required
        />
        <button type="submit" class="btn btn-primary btn-sm" style="padding:0 20px;">Gửi</button>
      </form>
    `;

    const msgBox = document.getElementById("chatMessagesBox");
    if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

    const inputEl = document.getElementById("chatMessageInput");
    if (inputEl && prevDraft) {
      inputEl.value = prevDraft;
      inputEl.focus();
    }

    const backBtn = document.getElementById("chatBackToListBtn");
    if (backBtn && layout) {
      backBtn.addEventListener("click", () => layout.classList.remove("mobile-chat-open"));
    }

    const chatForm = document.getElementById("chatMessageForm");
    if (chatForm) {
      chatForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = inputEl.value.trim();
        if (!text) return;
        inputEl.value = "";
        await sendChatMessage(activeChat.id, text);
        const refreshedInput = document.getElementById("chatMessageInput");
        if (refreshedInput) refreshedInput.focus();
      });
    }

    // Clear unread when actively viewing this thread
    markChatAsRead(activeChat.id);
  }

  /* ========================
     Master Render & Events
     ======================== */
  function renderAll() {
    renderUserUI();
    renderHomeRecent();
    renderHomeMapPreview();
    renderFeedbackList();
    if (state.currentView === "find") renderFindList();
    if (state.currentView === "map") renderFullMap();
    if (state.currentView === "profile") renderProfile();
    if (state.currentView === "admin") renderAdminView();
    if (state.currentView === "chat") renderChatView();
  }

  function bindEvents() {
    document.addEventListener("click", (e) => {
      const navTarget = e.target.closest("[data-nav]");
      if (navTarget) {
        e.preventDefault();
        switchView(navTarget.getAttribute("data-nav"));
        return;
      }

      const scrollTarget = e.target.closest("[data-scroll]");
      if (scrollTarget) {
        e.preventDefault();
        const sectionId = scrollTarget.getAttribute("data-scroll");
        switchView("home", { keepScroll: true });
        setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) el.scrollIntoView({ behavior: "smooth" });
        }, 60);
        return;
      }

      const openItemEl = e.target.closest("[data-open-item]");
      if (openItemEl) {
        e.stopPropagation();
        openItemDetail(openItemEl.getAttribute("data-open-item"));
        return;
      }

      const mapAreaEl = e.target.closest("[data-map-area]");
      if (mapAreaEl) {
        state.selectedMapAreaId = mapAreaEl.getAttribute("data-map-area");
        if (state.currentView !== "map") switchView("map");
        else renderFullMap();
        return;
      }

      const profileTabBtn = e.target.closest("[data-profile-tab]");
      if (profileTabBtn) {
        state.profileTab = profileTabBtn.getAttribute("data-profile-tab");
        renderProfile();
        return;
      }

      const claimActionBtn = e.target.closest("[data-claim-action]");
      if (claimActionBtn) {
        handleClaimAction(
          claimActionBtn.getAttribute("data-claim-id"),
          claimActionBtn.getAttribute("data-claim-action")
        );
        return;
      }

      const selectChatBtn = e.target.closest("[data-select-chat]");
      if (selectChatBtn) {
        state.activeChatId = selectChatBtn.getAttribute("data-select-chat");
        const layout = document.getElementById("chatLayout");
        if (layout) layout.classList.add("mobile-chat-open");
        renderChatView();
        markChatAsRead(state.activeChatId);
        return;
      }

      const startChatBtn = e.target.closest("[data-start-chat-item]");
      if (startChatBtn) {
        const itemId = startChatBtn.getAttribute("data-start-chat-item");
        const otherId = startChatBtn.getAttribute("data-chat-other-id");
        const otherName = startChatBtn.getAttribute("data-chat-other-name");
        const item = state.items.find((i) => i.id === itemId) || { id: itemId, title: "Trao đổi đồ thất lạc", type: "FOUND" };
        openOrCreateChat(item, otherId, otherName);
        return;
      }

      const adminTabBtn = e.target.closest("[data-admin-tab]");
      if (adminTabBtn) {
        adminState.tab = adminTabBtn.getAttribute("data-admin-tab");
        renderAdminView();
        return;
      }

      const editItemBtn = e.target.closest("[data-edit-item]");
      if (editItemBtn) {
        openEditItemModal(editItemBtn.getAttribute("data-edit-item"));
        return;
      }

      const delItemBtn = e.target.closest("[data-admin-delete-item]");
      if (delItemBtn) {
        const id = delItemBtn.getAttribute("data-admin-delete-item");
        if (confirm("Bạn chắc chắn muốn xóa tin này?")) {
          db.collection("items").doc(id).delete().then(() => {
            showToast("Đã xóa tin đăng!", "success");
            renderAdminView();
          });
        }
        return;
      }

      const dismissReportBtn = e.target.closest("[data-admin-dismiss-report]");
      if (dismissReportBtn) {
        const id = dismissReportBtn.getAttribute("data-admin-dismiss-report");
        db.collection("reports").doc(id).delete().then(() => {
          showToast("Đã đánh dấu xử lý báo cáo!", "info");
          renderAdminView();
        });
        return;
      }

      const delFeedbackBtn = e.target.closest("[data-admin-delete-feedback]");
      if (delFeedbackBtn) {
        const id = delFeedbackBtn.getAttribute("data-admin-delete-feedback");
        if (confirm("Bạn chắc chắn muốn xóa góp ý này?")) {
          db.collection("feedbacks").doc(id).delete().then(() => {
            showToast("Đã xóa góp ý!", "info");
            renderAdminView();
          });
        }
        return;
      }

      const toggleRoleBtn = e.target.closest("[data-admin-toggle-role]");
      if (toggleRoleBtn) {
        const uid = toggleRoleBtn.getAttribute("data-admin-toggle-role");
        const nextRole = toggleRoleBtn.getAttribute("data-next-role");
        db.collection("users").doc(uid).update({ role: nextRole }).then(() => {
          showToast(nextRole === "admin" ? "Đã cấp quyền Admin!" : "Đã gỡ quyền Admin!", "success");
          renderAdminView();
        });
        return;
      }
    });

    document.getElementById("headerLoginBtn").addEventListener("click", () => openAuthModal("login"));
    document.getElementById("logoutBtn").addEventListener("click", handleLogout);
    document.getElementById("openDemoGuideBtn").addEventListener("click", openDemoGuideModal);
    document.getElementById("homeOpenGuideBtn").addEventListener("click", openDemoGuideModal);
    const seedBtn = document.getElementById("seedDataBtn"); if (seedBtn) seedBtn.addEventListener("click", seedSampleData);

    document.getElementById("hamburgerBtn").addEventListener("click", () => {
      document.getElementById("mobileMenu").classList.toggle("open");
    });

    const heroLostBtn = document.getElementById("heroLostBtn");
    if (heroLostBtn) heroLostBtn.addEventListener("click", () => switchView("report", { reportType: "LOST" }));
    const heroFoundBtn = document.getElementById("heroFoundBtn");
    if (heroFoundBtn) heroFoundBtn.addEventListener("click", () => switchView("report", { reportType: "FOUND" }));
    const emptyToReportBtn = document.getElementById("emptyToReportBtn");
    if (emptyToReportBtn) emptyToReportBtn.addEventListener("click", () => switchView("report", { reportType: "LOST" }));

    const heroSearchForm = document.getElementById("heroSearchForm");
    if (heroSearchForm) {
      heroSearchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        document.getElementById("filterKeyword").value = document.getElementById("heroSearchInput").value.trim();
        switchView("find");
      });
    }

    ["filterKeyword", "filterType", "filterCategory", "filterArea", "filterStatus", "filterTime"].forEach((id) => {
      document.getElementById(id).addEventListener("input", renderFindList);
      document.getElementById(id).addEventListener("change", renderFindList);
    });

    document.getElementById("resetFiltersBtn").addEventListener("click", () => {
      document.getElementById("filterKeyword").value = "";
      document.getElementById("filterType").value = "ALL";
      document.getElementById("filterCategory").value = "ALL";
      document.getElementById("filterArea").value = "ALL";
      document.getElementById("filterStatus").value = "ALL";
      document.getElementById("filterTime").value = "ALL";
      renderFindList();
    });

    document.querySelectorAll("[data-map-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-map-type]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.mapFilterType = btn.getAttribute("data-map-type");
        renderFullMap();
      });
    });

    document.getElementById("mapCategoryFilter").addEventListener("change", (e) => {
      state.mapFilterCategory = e.target.value;
      renderFullMap();
    });

    document.getElementById("clearMapAreaBtn").addEventListener("click", () => {
      state.selectedMapAreaId = null;
      renderFullMap();
    });

    document.getElementById("findNearMeBtn").addEventListener("click", () => {
      if (!navigator.geolocation) {
        showToast("Trình duyệt không hỗ trợ định vị. Bạn hãy chọn trực tiếp khu vực trên sơ đồ ULIS.", "info");
        return;
      }
      navigator.geolocation.getCurrentPosition(
        () => {
          state.selectedMapAreaId = "nha-b2";
          renderFullMap();
          showToast("Đã gợi ý khu vực Nhà B2 trên sơ đồ ULIS (không lưu tọa độ chính xác).", "success");
        },
        () => showToast("Bạn chưa cấp quyền vị trí — hãy bấm chọn tòa nhà thủ công trên bản đồ.", "info"),
        { timeout: 5000 }
      );
    });

    document.getElementById("chooseLostCard").addEventListener("click", () => setReportType("LOST"));
    document.getElementById("chooseFoundCard").addEventListener("click", () => setReportType("FOUND"));
    document.getElementById("reportForm").addEventListener("submit", handleReportSubmit);
    document.getElementById("postAnotherBtn").addEventListener("click", () => {
      document.getElementById("reportSuccessBox").classList.add("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("repImage").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      const preview = document.getElementById("repImagePreview");
      const previewWrap = document.getElementById("repImagePreviewWrap");
      if (!file) {
        state.uploadedImageData = "";
        if (previewWrap) previewWrap.classList.add("hidden");
        return;
      }
      try {
        const compressed = await compressImage(file, 640, 0.72);
        state.uploadedImageData = compressed;
        preview.src = compressed;
        if (previewWrap) previewWrap.classList.remove("hidden");
        showToast("Đã tải ảnh món đồ lên sẵn sàng!", "success");
      } catch (err) {
        showToast("Không đọc được file ảnh này (nếu là ảnh iPhone .HEIC hãy chọn ảnh JPG/PNG hoặc chụp màn hình lại).", "warn");
      }
    });

    const removeImgBtn = document.getElementById("removeRepImageBtn");
    if (removeImgBtn) {
      removeImgBtn.addEventListener("click", () => {
        state.uploadedImageData = "";
        document.getElementById("repImage").value = "";
        document.getElementById("repImagePreview").src = "";
        document.getElementById("repImagePreviewWrap").classList.add("hidden");
      });
    }

    // Star Rating Picker Interaction
    const starPicker = document.getElementById("starPicker");
    if (starPicker) {
      const starBtns = starPicker.querySelectorAll(".star-btn");
      const starInput = document.getElementById("fbStars");
      const starLabel = document.getElementById("fbStarLabel");

      function updateStarUI(val, isHover = false) {
        starBtns.forEach((btn) => {
          const s = Number(btn.getAttribute("data-star"));
          if (isHover) {
            btn.classList.toggle("hover", s <= val);
          } else {
            btn.classList.remove("hover");
            btn.classList.toggle("active", s <= val);
          }
        });
        if (!isHover && starLabel) {
          starLabel.textContent = STAR_LABELS[val] || `${val}/5`;
        }
      }

      starBtns.forEach((btn) => {
        btn.addEventListener("mouseenter", () => updateStarUI(Number(btn.getAttribute("data-star")), true));
        btn.addEventListener("click", () => {
          const val = Number(btn.getAttribute("data-star"));
          starInput.value = String(val);
          updateStarUI(val, false);
        });
      });

      starPicker.addEventListener("mouseleave", () => {
        updateStarUI(Number(starInput.value || 5), false);
      });
    }

    document.getElementById("workshopForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const entry = {
        name: document.getElementById("wsName").value.trim(),
        email: document.getElementById("wsEmail").value.trim(),
        activity: document.getElementById("wsActivity").value,
        note: document.getElementById("wsNote").value.trim(),
        createdAt: Date.now()
      };
      if (useFirebase) {
        await db.collection("workshops").add(entry);
      } else {
        state.workshops.unshift(entry);
        saveLocalState();
      }
      const msgBox = document.getElementById("workshopSuccessMsg");
      document.getElementById("workshopSuccessText").innerHTML =
        `<strong>Đăng ký thành công!</strong> Cảm ơn <strong>${escapeHtml(entry.name)}</strong> đã đăng ký <em>${escapeHtml(entry.activity)}</em>.`;
      msgBox.classList.remove("hidden");
      e.target.reset();
      showToast("Đã ghi nhận đăng ký hoạt động BACK2U!", "success");
    });

    // Feedback Carousel Previous / Next controls
    function stepFeedbackCarousel(delta) {
      if (!state.feedbacks.length) return;
      state.feedbackCarouselIndex = (state.feedbackCarouselIndex + delta + state.feedbacks.length) % state.feedbacks.length;
      renderFeedbackCarousel();
    }
    ["fbCarouselPrev", "fbCarouselPrevMobile"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener("click", () => stepFeedbackCarousel(-1));
    });
    ["fbCarouselNext", "fbCarouselNextMobile"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener("click", () => stepFeedbackCarousel(1));
    });

    const fbImageInput = document.getElementById("fbImage");
    if (fbImageInput) {
      fbImageInput.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) {
          state.uploadedFeedbackImage = "";
          return;
        }
        try {
          state.uploadedFeedbackImage = await compressImage(file, 520, 0.72);
        } catch (err) {
          showToast("Không thể đọc file ảnh này.", "warn");
        }
      });
    }

    const fbForm = document.getElementById("feedbackForm");
    if (fbForm) {
      fbForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fbUserTypeEl = document.getElementById("fbUserType");
        const fbUserType = fbUserTypeEl ? fbUserTypeEl.value : (state.currentUser ? state.currentUser.userType : "Sinh viên ULIS");
        const fbFacultyEl = document.getElementById("fbFaculty");
        const fbFaculty = fbFacultyEl ? fbFacultyEl.value.trim() : "";
        const starsVal = Number(document.getElementById("fbStars").value || 5);
        const fb = {
          name: document.getElementById("fbName").value.trim() || (state.currentUser ? state.currentUser.name : fbUserType),
          userType: fbUserType,
          faculty: fbFaculty,
          imageData: state.uploadedFeedbackImage || "",
          stars: starsVal,
          rating: STAR_LABELS[starsVal] || `${starsVal}/5`,
          usefulness: document.getElementById("fbUsefulness").value,
          comment: document.getElementById("fbComment").value.trim(),
          createdAt: Date.now()
        };
        state.feedbackCarouselIndex = 0;
        if (useFirebase) {
          await db.collection("feedbacks").add(fb);
        } else {
          state.feedbacks.unshift(fb);
          saveLocalState();
          renderFeedbackList();
        }
        e.target.reset();
        state.uploadedFeedbackImage = "";
        document.getElementById("fbStars").value = "5";
        const starLabel = document.getElementById("fbStarLabel");
        if (starLabel) starLabel.textContent = STAR_LABELS[5];
        document.querySelectorAll("#starPicker .star-btn").forEach((b) => b.classList.add("active"));
        showToast("Cảm ơn bạn đã đánh giá và gửi góp ý cho BACK2U!", "success");
      });
    }

    document.getElementById("modalCloseBtn").addEventListener("click", closeModal);
    document.getElementById("appModal").addEventListener("click", (e) => {
      if (e.target.id === "appModal") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    populateSelectOptions();
    document.getElementById("repDate").value = getDaysAgoISO(0);
    bindEvents();
    window.addEventListener("hashchange", syncViewFromHash);
    initBackend();
    if (window.location.hash) {
      syncViewFromHash();
    } else {
      window.history.replaceState(null, "", "#home");
    }
  });
})();
