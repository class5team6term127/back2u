/* =========================================================
   BACK2U - Application Logic (SPA, Filters, Campus Map,
   Potential Match, Claim & Verify, LocalStorage Persistence)
   ========================================================= */

(function () {
  const STORAGE_KEYS = {
    ITEMS: "back2u_items_v1",
    CLAIMS: "back2u_claims_v1",
    NOTIFS: "back2u_notifs_v1",
    USER: "back2u_current_user_v1",
    FEEDBACKS: "back2u_feedbacks_v1",
    WORKSHOPS: "back2u_workshops_v1"
  };

  let state = {
    currentView: "home",
    currentUserId: "user_a",
    items: [],
    claims: [],
    notifications: [],
    feedbacks: [],
    workshops: [],
    mapFilterType: "ALL",
    mapFilterCategory: "ALL",
    selectedMapAreaId: null,
    profileTab: "posts",
    uploadedImageData: ""
  };

  /* ========================
     Storage & Init
     ======================== */
  function loadState() {
    const savedItems = localStorage.getItem(STORAGE_KEYS.ITEMS);
    const savedClaims = localStorage.getItem(STORAGE_KEYS.CLAIMS);
    const savedNotifs = localStorage.getItem(STORAGE_KEYS.NOTIFS);
    const savedUser = localStorage.getItem(STORAGE_KEYS.USER);
    const savedFeedbacks = localStorage.getItem(STORAGE_KEYS.FEEDBACKS);
    const savedWorkshops = localStorage.getItem(STORAGE_KEYS.WORKSHOPS);

    state.items = savedItems ? JSON.parse(savedItems) : JSON.parse(JSON.stringify(INITIAL_ITEMS));
    state.claims = savedClaims ? JSON.parse(savedClaims) : JSON.parse(JSON.stringify(INITIAL_CLAIMS));
    state.notifications = savedNotifs ? JSON.parse(savedNotifs) : JSON.parse(JSON.stringify(INITIAL_NOTIFICATIONS));
    state.currentUserId = savedUser || "user_a";
    state.feedbacks = savedFeedbacks ? JSON.parse(savedFeedbacks) : [];
    state.workshops = savedWorkshops ? JSON.parse(savedWorkshops) : [];
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEYS.ITEMS, JSON.stringify(state.items));
    localStorage.setItem(STORAGE_KEYS.CLAIMS, JSON.stringify(state.claims));
    localStorage.setItem(STORAGE_KEYS.NOTIFS, JSON.stringify(state.notifications));
    localStorage.setItem(STORAGE_KEYS.USER, state.currentUserId);
    localStorage.setItem(STORAGE_KEYS.FEEDBACKS, JSON.stringify(state.feedbacks));
    localStorage.setItem(STORAGE_KEYS.WORKSHOPS, JSON.stringify(state.workshops));
  }

  function resetDemoData() {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    state.selectedMapAreaId = null;
    state.mapFilterType = "ALL";
    state.mapFilterCategory = "ALL";
    loadState();
    saveState();
    renderAll();
    showToast("Đã khôi phục toàn bộ dữ liệu demo ban đầu!", "info");
  }

  function getCurrentUser() {
    return DEMO_USERS.find((u) => u.id === state.currentUserId) || DEMO_USERS[0];
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ========================
     Toast Notification
     ======================== */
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
    }, 3400);
  }

  /* ========================
     Category SVG Illustrations (Zero Broken Images!)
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
  function switchView(viewName, options = {}) {
    state.currentView = viewName;
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${viewName}`);
    });
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-nav") === viewName);
    });
    document.getElementById("mobileMenu").classList.remove("open");

    if (viewName === "find") renderFindList();
    if (viewName === "map") renderFullMap();
    if (viewName === "profile") renderProfile();
    if (viewName === "report" && options.reportType) {
      setReportType(options.reportType);
    }

    if (!options.keepScroll) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  /* ========================
     Render Header & User Switchers
     ======================== */
  function renderUserUI() {
    const user = getCurrentUser();
    document.getElementById("headerAvatar").textContent = user.initials;
    document.getElementById("headerUserName").textContent = user.shortName;
    document.getElementById("repCurrentUserLabel").textContent = user.name;

    const myNotifs = state.notifications.filter((n) => n.userId === user.id);
    const pendingIncoming = state.claims.filter(
      (c) => c.itemOwnerId === user.id && c.status === "PENDING"
    );
    const totalAlerts = myNotifs.length + pendingIncoming.length;

    const badge = document.getElementById("headerNotifBadge");
    if (totalAlerts > 0) {
      badge.textContent = totalAlerts;
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }

    const select = document.getElementById("demoUserSelect");
    select.innerHTML = DEMO_USERS.map(
      (u) => `<option value="${u.id}" ${u.id === user.id ? "selected" : ""}>${u.name} (${u.role.split("(")[0].trim()})</option>`
    ).join("");
  }

  /* ========================
     Render Item Card Component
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
            <span>🕒 ${escapeHtml(item.timeText || item.date)}</span>
          </div>
        </div>
      </article>
    `;
  }

  /* ========================
     Render Home Recent Grid
     ======================== */
  function renderHomeRecent() {
    const grid = document.getElementById("homeRecentGrid");
    const recent = [...state.items].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
    grid.innerHTML = recent.map(createItemCardHTML).join("");
  }

  /* ========================
     Render Find & Filters
     ======================== */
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
      .sort((a, b) => b.createdAt - a.createdAt);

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
     Interactive ULIS Campus SVG Map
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
              <div style="font-size:0.79rem; color:var(--text-muted);">📍 ${escapeHtml(item.areaName)} · 🕒 ${escapeHtml(item.timeText || item.date)}</div>
            </div>
          `;
        })
        .join("");
    }
  }

  /* ========================
     Potential Match Engine (Rule-Based, Honest)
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
     Report Form Logic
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

  function handleReportSubmit(e) {
    e.preventDefault();
    const user = getCurrentUser();
    const type = document.getElementById("reportType").value;
    const title = document.getElementById("repTitle").value.trim();
    const category = document.getElementById("repCategory").value;
    const areaId = document.getElementById("repArea").value;
    const areaObj = ULIS_AREAS.find((a) => a.id === areaId);
    const date = document.getElementById("repDate").value;
    const publicDesc = document.getElementById("repPublicDesc").value.trim();
    const secretDetail = document.getElementById("repSecretDetail").value.trim();
    const handoverNote = document.getElementById("repHandover").value.trim();

    const newItem = {
      id: "item-" + Date.now(),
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
      imageData: state.uploadedImageData || "",
      isDemo: false,
      createdAt: Date.now()
    };

    state.items.unshift(newItem);
    const matches = findPotentialMatches(newItem);

    if (matches.length > 0) {
      state.notifications.unshift({
        id: "notif-" + Date.now(),
        userId: user.id,
        text: `Gợi ý khớp tin: Tìm thấy ${matches.length} tin có thể liên quan đến “${newItem.title}”.`,
        itemId: matches[0].item.id,
        time: "Vừa xong"
      });
    }

    saveState();
    renderAll();

    // Show confirmation & potential matches
    const successBox = document.getElementById("reportSuccessBox");
    const matchBox = document.getElementById("reportMatchesContainer");
    successBox.classList.remove("hidden");

    if (matches.length > 0) {
      matchBox.innerHTML = `
        <div class="match-box">
          <strong>🔎 Gợi ý tin có thể trùng khớp (Rule-based Matching):</strong>
          <p style="font-size:0.84rem; color:var(--text-secondary); margin-top:4px;">
            Có tin ${type === "LOST" ? "Found" : "Lost"} gần giống về danh mục, khu vực hoặc thời gian. Hãy kiểm tra và xác minh trước khi nhận.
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
      matchBox.innerHTML = `<p style="font-size:0.86rem; color:var(--text-secondary); margin-top:12px;">Hiện chưa có tin đối ứng trùng khớp ngay lập tức. Tin của bạn đã được ghim lên hệ thống để cộng đồng ULIS dễ dàng tra cứu.</p>`;
    }

    document.getElementById("reportForm").reset();
    document.getElementById("repDate").value = getDaysAgoISO(0);
    state.uploadedImageData = "";
    document.getElementById("repImagePreview").classList.add("hidden");
    showToast("Đã đăng tin thành công lên BACK2U!", "success");
  }

  /* ========================
     Modal: Item Detail & Claim/Verify Flow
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

    const user = getCurrentUser();
    const isOwner = item.authorId === user.id;
    const st = STATUS_META[item.status] || STATUS_META.LOST;
    const matches = findPotentialMatches(item);
    const thumb = item.imageData
      ? `<img src="${item.imageData}" alt="${escapeHtml(item.title)}" />`
      : getCategoryIllustration(item.category, item.type);

    const existingClaimByMe = state.claims.find(
      (c) => c.itemId === item.id && c.claimantId === user.id
    );

    let actionHTML = "";
    if (item.status === "RETURNED") {
      actionHTML = `
        <div class="privacy-callout" style="background:#D1FAE5; border-color:#6EE7B7; color:#065F46;">
          <span>🎉</span>
          <div><strong>Món đồ này đã được xác minh và trao trả thành công!</strong> Cảm ơn sự kết nối của cộng đồng ULIS.</div>
        </div>
      `;
    } else if (isOwner) {
      actionHTML = `
        <div class="secret-field-box" style="margin-top:14px;">
          <strong style="font-size:0.86rem; color:#92400E;">🔒 Đặc điểm bí mật bạn đã lưu (chỉ mình bạn thấy):</strong>
          <p style="font-size:0.88rem; margin-top:4px; color:#78350F;">${escapeHtml(item.secretDetail)}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px;">
          <button type="button" class="btn btn-found btn-sm" id="modalMarkReturnedBtn" data-item-id="${item.id}">✅ Đánh dấu đã trao trả (RETURNED)</button>
          <button type="button" class="btn btn-outline btn-sm" id="modalGoProfileClaimsBtn">Xem yêu cầu xác minh trong Tài khoản</button>
        </div>
      `;
    } else if (existingClaimByMe) {
      actionHTML = `
        <div class="privacy-callout" style="background:#FFFBEB; border-color:#FDE68A; color:#92400E;">
          <span>⏳</span>
          <div>
            <strong>Bạn đã gửi yêu cầu xác minh cho tin này</strong> (Trạng thái: <em>${existingClaimByMe.status}</em>).<br/>
            Hãy chuyển sang tài khoản <strong>${escapeHtml(item.authorName)}</strong> ở thanh trên cùng nếu bạn muốn thử bước người đăng duyệt yêu cầu!
          </div>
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
            Để tránh nhận nhầm hoặc mạo nhận, hãy mô tả một vài <strong>đặc điểm riêng tư</strong> mà bài đăng công khai không hiển thị (VD: sticker bên trong, vết xước, phụ kiện kèm theo...).
          </p>
          <div class="form-field">
            <label for="claimAnswer">Mô tả đặc điểm bí mật để đối chiếu *</label>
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
          <strong>🔎 Tin đối ứng có thể liên quan (Gợi ý minh họa):</strong>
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
            ${item.isDemo ? `<span class="badge badge-neutral">Dữ liệu mẫu</span>` : ""}
          </div>
          <h2 style="font-size:1.3rem; line-height:1.3;">${escapeHtml(item.title)}</h2>
          <div class="detail-meta-list">
            <div><strong>Danh mục:</strong> ${escapeHtml(item.category)}</div>
            <div><strong>Khu vực ULIS:</strong> 📍 ${escapeHtml(item.areaName)}</div>
            <div><strong>Thời gian:</strong> 🕒 ${escapeHtml(item.timeText || item.date)} (${escapeHtml(item.date)})</div>
            <div><strong>Người đăng:</strong> 👤 ${escapeHtml(item.authorName)}</div>
          </div>
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <h4 style="font-size:0.95rem; margin-bottom:4px;">Mô tả công khai</h4>
        <p style="color:var(--text-secondary); font-size:0.92rem;">${escapeHtml(item.publicDesc)}</p>
      </div>

      <div style="background:#F8FAFC; border:1px solid var(--border); border-radius:10px; padding:12px 14px; font-size:0.88rem;">
        <strong>🤝 Hướng dẫn liên hệ / Bàn giao an toàn:</strong>
        <p style="color:var(--text-secondary); margin-top:3px;">${escapeHtml(item.handoverNote)}</p>
      </div>

      ${actionHTML}
      ${matchesHTML}
    `;

    openModal("Chi tiết tin đăng", bodyHTML);

    // Wire modal internal events
    const showClaimBtn = document.getElementById("showClaimFormBtn");
    if (showClaimBtn) {
      showClaimBtn.addEventListener("click", () => {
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
        showToast("Đã ghi nhận báo cáo tin đáng ngờ để quản trị viên xem xét (Demo).", "warn");
      });
    }

    const claimForm = document.getElementById("claimForm");
    if (claimForm) {
      claimForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const answer = document.getElementById("claimAnswer").value.trim();
        const meetingNote = document.getElementById("claimMeeting").value.trim();
        submitClaim(item, answer, meetingNote);
      });
    }

    const markReturnedBtn = document.getElementById("modalMarkReturnedBtn");
    if (markReturnedBtn) {
      markReturnedBtn.addEventListener("click", () => {
        updateItemStatus(item.id, "RETURNED");
        closeModal();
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

  function submitClaim(item, answer, meetingNote) {
    const user = getCurrentUser();
    const newClaim = {
      id: "claim-" + Date.now(),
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

    state.claims.unshift(newClaim);
    item.status = "CLAIM_REQUESTED";

    state.notifications.unshift({
      id: "notif-" + Date.now(),
      userId: item.authorId,
      text: `${user.name} đã gửi yêu cầu xác minh cho tin “${item.title}”. Hãy vào Tài khoản để đối chiếu!`,
      itemId: item.id,
      time: "Vừa xong"
    });

    saveState();
    renderAll();
    closeModal();
    showToast("Đã gửi yêu cầu xác minh! Chuyển sang tài khoản chủ bài đăng để duyệt.", "success");
  }

  function updateItemStatus(itemId, newStatus) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    item.status = newStatus;
    saveState();
    renderAll();
    showToast(`Đã cập nhật trạng thái tin sang: ${STATUS_META[newStatus].label}`, "success");
  }

  /* ========================
     Profile View Rendering
     ======================== */
  function renderProfile() {
    const user = getCurrentUser();
    document.getElementById("profileAvatarLg").textContent = user.initials;
    document.getElementById("profileName").textContent = user.name;
    document.getElementById("profileMeta").textContent = `${user.role} · ${user.faculty}`;
    document.getElementById("profileEmail").textContent = user.email;

    document.getElementById("profileSwitchButtons").innerHTML = DEMO_USERS.map(
      (u) => `
      <button type="button" class="btn btn-sm ${u.id === user.id ? "btn-primary" : "btn-outline"}" data-switch-user="${u.id}">
        ${escapeHtml(u.shortName)}
      </button>
    `
    ).join("");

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
        content.innerHTML = `<div class="form-card" style="text-align:center;"><p>Bạn chưa đăng tin nào dưới tài khoản này.</p><button type="button" class="btn btn-primary btn-sm" style="margin-top:12px;" data-nav="report">Đăng tin đầu tiên</button></div>`;
      } else {
        content.innerHTML = `<div class="items-grid">${myPosts.map(createItemCardHTML).join("")}</div>`;
      }
    } else if (state.profileTab === "incoming") {
      if (incomingClaims.length === 0) {
        content.innerHTML = `<div class="form-card"><p style="color:var(--text-secondary);">Chưa có yêu cầu nhận đồ nào gửi tới các tin của bạn. (Mẹo demo: Hãy dùng tài khoản <strong>Minh Anh</strong> gửi xác minh cho tin AirPods Nhà B2, rồi chuyển sang <strong>Quốc Bảo</strong> để duyệt tại đây!)</p></div>`;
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
                    <div style="font-size:0.83rem; color:var(--text-muted);">Người yêu cầu: <strong>${escapeHtml(c.claimantName)}</strong> · Trạng thái yêu cầu: <strong>${c.status}</strong></div>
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
                    <button type="button" class="btn btn-primary btn-sm" data-claim-action="approve" data-claim-id="${c.id}">✅ Chấp nhận xác minh (Kết nối)</button>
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

  function handleClaimAction(claimId, action) {
    const claim = state.claims.find((c) => c.id === claimId);
    if (!claim) return;
    const item = state.items.find((i) => i.id === claim.itemId);

    if (action === "approve") {
      claim.status = "APPROVED";
      if (item) item.status = "MATCHED";
      state.notifications.unshift({
        id: "notif-" + Date.now(),
        userId: claim.claimantId,
        text: `Yêu cầu xác minh cho “${claim.itemTitle}” đã được chấp nhận! Hai bên có thể hẹn trao trả theo lịch đã đề xuất.`,
        itemId: claim.itemId,
        time: "Vừa xong"
      });
      showToast("Đã chấp nhận xác minh! Trạng thái chuyển sang Đang kết nối (MATCHED).", "success");
    } else if (action === "reject") {
      claim.status = "REJECTED";
      if (item) item.status = item.type;
      showToast("Đã từ chối yêu cầu xác minh không khớp.", "warn");
    } else if (action === "return") {
      claim.status = "APPROVED";
      if (item) item.status = "RETURNED";
      state.notifications.unshift({
        id: "notif-" + Date.now(),
        userId: claim.claimantId,
        text: `Chúc mừng! Tin “${claim.itemTitle}” đã được xác nhận ĐÃ TRAO TRẢ (RETURNED).`,
        itemId: claim.itemId,
        time: "Vừa xong"
      });
      showToast("Tuyệt vời! Món đồ đã được cập nhật trạng thái ĐÃ TRAO TRẢ (RETURNED).", "success");
    }

    saveState();
    renderAll();
  }

  /* ========================
     Feedback & Workshop Forms
     ======================== */
  function renderFeedbackList() {
    const wrap = document.getElementById("feedbackListWrap");
    if (!wrap) return;
    if (state.feedbacks.length === 0) {
      wrap.innerHTML = "";
      return;
    }
    wrap.innerHTML =
      `<div style="font-size:0.82rem; font-weight:700; color:var(--text-muted);">Phản hồi bạn vừa gửi trên phiên này:</div>` +
      state.feedbacks
        .map(
          (f) => `
        <div class="feedback-item-card">
          <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
            <strong>${escapeHtml(f.name)}</strong>
            <span class="badge badge-matched">${escapeHtml(f.rating)}</span>
          </div>
          <div style="font-size:0.8rem; color:var(--primary); margin-bottom:4px;">Đánh giá hữu ích: ${escapeHtml(f.usefulness)}</div>
          <p style="color:var(--text-secondary);">${escapeHtml(f.comment)}</p>
        </div>
      `
        )
        .join("");
  }

  /* ========================
     Demo Guide Modal
     ======================== */
  function openDemoGuideModal() {
    openModal(
      "Kịch bản Demo Thuyết trình (6 bước – 60 giây)",
      `
      <p style="color:var(--text-secondary); font-size:0.92rem; margin-bottom:14px;">
        Dưới đây là luồng demo xuyên suốt gợi ý trong tài liệu Nhóm 122 (tình huống làm mất và tìm lại AirPods Pro tại Nhà B2):
      </p>
      <ol style="padding-left:20px; display:flex; flex-direction:column; gap:10px; font-size:0.9rem; color:var(--text-main);">
        <li><strong>Tra cứu nhanh:</strong> Ở tài khoản <em>Nguyễn Minh Anh</em> (người mất), nhập <code>AirPods</code> vào thanh tìm kiếm trang chủ hoặc trang <strong>Tìm đồ</strong>, lọc khu vực <em>Nhà B2</em>.</li>
        <li><strong>Xem bản đồ khu vực:</strong> Chuyển sang tab <strong>Bản đồ</strong> để trình bày cách ghim marker Lost/Found theo tòa nhà mà không lộ GPS cá nhân.</li>
        <li><strong>Mở chi tiết &amp; Potential Match:</strong> Bấm vào tin <em>Found – Tai nghe AirPods Pro</em> của Quốc Bảo tại Nhà B2.</li>
        <li><strong>Gửi xác minh (Claim &amp; Verify):</strong> Bấm <em>“Tôi nghĩ đây là đồ của mình”</em> và nhập đặc điểm bí mật: <code>Có sticker con mèo nhỏ trong nắp hộp, trầy nhẹ góc trái</code>.</li>
        <li><strong>Đổi vai sang người nhặt đồ:</strong> Trên thanh đen trên cùng, đổi tài khoản sang <strong>Trần Quốc Bảo</strong> → bấm vào <strong>Tài khoản</strong> → tab <em>Yêu cầu nhận đồ gửi tới tôi</em>.</li>
        <li><strong>Đối chiếu &amp; Hoàn tất:</strong> So sánh câu trả lời với đặc điểm bí mật → bấm <em>Chấp nhận xác minh</em> → bấm <em>Xác nhận đã trao trả (RETURNED)</em>.</li>
      </ol>
      <div style="margin-top:18px; display:flex; gap:10px; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" id="guideJumpAirpods">Mở ngay tin AirPods Nhà B2</button>
        <button type="button" class="btn btn-outline btn-sm" id="guideResetBtn">Đặt lại dữ liệu về ban đầu</button>
      </div>
      `
    );

    document.getElementById("guideJumpAirpods").addEventListener("click", () => {
      closeModal();
      openItemDetail("item-101");
    });
    document.getElementById("guideResetBtn").addEventListener("click", () => {
      closeModal();
      resetDemoData();
    });
  }

  /* ========================
     Master Render & Event Bindings
     ======================== */
  function renderAll() {
    renderUserUI();
    renderHomeRecent();
    renderHomeMapPreview();
    renderFeedbackList();
    if (state.currentView === "find") renderFindList();
    if (state.currentView === "map") renderFullMap();
    if (state.currentView === "profile") renderProfile();
  }

  function bindEvents() {
    // Global click delegation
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
        const areaId = mapAreaEl.getAttribute("data-map-area");
        state.selectedMapAreaId = areaId;
        if (state.currentView !== "map") {
          switchView("map");
        } else {
          renderFullMap();
        }
        return;
      }

      const switchUserBtn = e.target.closest("[data-switch-user]");
      if (switchUserBtn) {
        state.currentUserId = switchUserBtn.getAttribute("data-switch-user");
        saveState();
        renderAll();
        showToast(`Đã chuyển sang tài khoản: ${getCurrentUser().name}`, "info");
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
    });

    // Demo bar controls
    document.getElementById("demoUserSelect").addEventListener("change", (e) => {
      state.currentUserId = e.target.value;
      saveState();
      renderAll();
      showToast(`Đang dùng vai trò: ${getCurrentUser().name}`, "info");
    });

    document.getElementById("resetDemoBtn").addEventListener("click", resetDemoData);
    document.getElementById("openDemoGuideBtn").addEventListener("click", openDemoGuideModal);
    document.getElementById("homeOpenGuideBtn").addEventListener("click", openDemoGuideModal);

    // Mobile hamburger
    document.getElementById("hamburgerBtn").addEventListener("click", () => {
      document.getElementById("mobileMenu").classList.toggle("open");
    });

    // Hero CTAs & Search
    document.getElementById("heroLostBtn").addEventListener("click", () => {
      switchView("report", { reportType: "LOST" });
    });
    document.getElementById("heroFoundBtn").addEventListener("click", () => {
      switchView("report", { reportType: "FOUND" });
    });
    document.getElementById("emptyToReportBtn").addEventListener("click", () => {
      switchView("report", { reportType: "LOST" });
    });

    document.getElementById("heroSearchForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const kw = document.getElementById("heroSearchInput").value.trim();
      document.getElementById("filterKeyword").value = kw;
      switchView("find");
    });

    // Find filters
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

    // Map filters & Optional Near Me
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
      showToast("Đang kiểm tra khu vực gần nhất (không lưu hay công khai tọa độ chính xác)...", "info");
      navigator.geolocation.getCurrentPosition(
        () => {
          state.selectedMapAreaId = "nha-b2";
          renderFullMap();
          showToast("Đã gợi ý khu vực trung tâm Nhà B2 trên sơ đồ ULIS (chế độ bảo vệ quyền riêng tư).", "success");
        },
        () => {
          showToast("Bạn chưa cấp quyền vị trí — không sao cả! Hãy bấm chọn khu vực thủ công trên bản đồ.", "info");
        },
        { timeout: 5000 }
      );
    });

    // Report type switcher & image preview
    document.getElementById("chooseLostCard").addEventListener("click", () => setReportType("LOST"));
    document.getElementById("chooseFoundCard").addEventListener("click", () => setReportType("FOUND"));
    document.getElementById("reportForm").addEventListener("submit", handleReportSubmit);
    document.getElementById("postAnotherBtn").addEventListener("click", () => {
      document.getElementById("reportSuccessBox").classList.add("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("repImage").addEventListener("change", (e) => {
      const file = e.target.files[0];
      const preview = document.getElementById("repImagePreview");
      if (!file) {
        state.uploadedImageData = "";
        preview.classList.add("hidden");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        state.uploadedImageData = reader.result;
        preview.src = reader.result;
        preview.classList.remove("hidden");
      };
      reader.readAsDataURL(file);
    });

    // Workshop form
    document.getElementById("workshopForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const entry = {
        name: document.getElementById("wsName").value.trim(),
        email: document.getElementById("wsEmail").value.trim(),
        activity: document.getElementById("wsActivity").value,
        note: document.getElementById("wsNote").value.trim(),
        createdAt: new Date().toLocaleString("vi-VN")
      };
      state.workshops.unshift(entry);
      saveState();

      const msgBox = document.getElementById("workshopSuccessMsg");
      document.getElementById("workshopSuccessText").innerHTML =
        `<strong>Đăng ký thành công!</strong> Cảm ơn <strong>${escapeHtml(entry.name)}</strong> đã đăng ký <em>${escapeHtml(entry.activity)}</em>. Nhóm 122 sẽ gửi thông tin chi tiết tới <strong>${escapeHtml(entry.email)}</strong>.`;
      msgBox.classList.remove("hidden");
      e.target.reset();
      showToast("Đã ghi nhận đăng ký hoạt động BACK2U!", "success");
    });

    // Feedback form
    document.getElementById("feedbackForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fb = {
        name: document.getElementById("fbName").value.trim() || "Sinh viên ULIS (Ẩn danh)",
        rating: document.getElementById("fbRating").value,
        usefulness: document.getElementById("fbUsefulness").value,
        comment: document.getElementById("fbComment").value.trim()
      };
      state.feedbacks.unshift(fb);
      saveState();
      renderFeedbackList();
      e.target.reset();
      showToast("Cảm ơn bạn đã gửi phản hồi trải nghiệm cho BACK2U!", "success");
    });

    // Modal close handlers
    document.getElementById("modalCloseBtn").addEventListener("click", closeModal);
    document.getElementById("appModal").addEventListener("click", (e) => {
      if (e.target.id === "appModal") closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });
  }

  // Boot app
  document.addEventListener("DOMContentLoaded", () => {
    loadState();
    populateSelectOptions();
    document.getElementById("repDate").value = getDaysAgoISO(0);
    bindEvents();
    renderAll();
  });
})();
