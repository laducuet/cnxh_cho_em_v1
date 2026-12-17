(function () {
  "use strict";

  const QUESTIONS = window.CNXHKH_QUESTIONS || [];
  const STUDY = window.CNXHKH_STUDY || {};
  const STORAGE_KEY = "noel_cnxhkh_90de_v2";

  const defaultState = {
    theme: "light",
    snowEnabled: true,
    activeView: "notes",
    partFilter: "all",       // all | 1 | 2 | 3
    chapterFilter: "all",    // all | ch1..ch6
    tocFilter: "all",        // all | part1 | todo | pinned
    globalStudyMode: "outline", // outline | cloze | full
    cardModes: {},           // qid -> outline | cloze | full
    recallMask: {},          // qid -> boolean (mask outline bullet details for self-testing)
    mastery: {},             // qid -> todo | learning | done
    pinned: [],              // [qid]
    notes: {},               // qid -> string
    openNotes: {},           // qid -> boolean
    fcCategory: "all",
    fcKnown: {},             // fc.id -> true
    practiceSubtab: "quiz",  // quiz | match | mock
    bestQuizScore: 0,
    cheersCount: 0
  };

  let state = loadState();
  let cheerIndex = 0;

  let pomo = {
    running: false,
    isBreak: false,
    secondsLeft: 25 * 60,
    intervalId: null
  };

  let fcState = {
    deck: [],
    index: 0,
    flipped: false
  };

  let quizState = {
    questions: [],
    index: 0,
    score: 0,
    answered: false,
    selectedOpt: -1,
    finished: false
  };

  let matchState = {
    selectedAuthorId: null,
    matchedIds: [],
    mistakes: 0,
    shuffledClues: []
  };

  let mockState = {
    drawn: [],
    revealed: {},
    drafts: {},
    timerSec: 10 * 60,
    timerRunning: false,
    timerId: null
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      return { ...defaultState, ...parsed };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Gentle Christmas Snowfall
  function initSnowfall() {
    const layer = document.getElementById("snowLayer");
    if (!layer) return;
    layer.innerHTML = "";
    const glyphs = ["❄", "❅", "✦", "•"];
    for (let i = 0; i < 20; i++) {
      const el = document.createElement("span");
      el.className = "snowflake";
      el.textContent = glyphs[i % glyphs.length];
      el.style.left = `${(i * 5.2 + Math.random() * 3) % 98}vw`;
      el.style.fontSize = `${10 + (i % 4) * 4}px`;
      el.style.animationDuration = `${8 + (i % 5) * 2.5}s`;
      el.style.animationDelay = `-${(i * 1.1) % 10}s`;
      layer.appendChild(el);
    }
    applySnowState();
  }

  function applySnowState() {
    document.body.classList.toggle("snow-paused", !state.snowEnabled);
    const btn = document.getElementById("snowToggleBtn");
    if (btn) {
      btn.style.opacity = state.snowEnabled ? "1" : "0.5";
      btn.title = state.snowEnabled ? "Tắt tuyết rơi" : "Bật tuyết rơi";
    }
  }

  // Floating Christmas Cheer Petals
  function burstCutePetals(x, y, count = 8) {
    const layer = document.getElementById("petalsLayer");
    if (!layer) return;
    const icons = ["🎄", "❄️", "🎁", "✨", "💗", "🔔"];
    for (let i = 0; i < count; i++) {
      const span = document.createElement("span");
      span.className = "floating-petal";
      span.textContent = icons[Math.floor(Math.random() * icons.length)];
      const dx = (Math.random() - 0.5) * 145;
      const dy = (Math.random() - 0.5) * 32;
      span.style.left = `${(x || window.innerWidth / 2) + dx}px`;
      span.style.top = `${(y || window.innerHeight / 2) + dy}px`;
      span.style.animationDelay = `${i * 50}ms`;
      layer.appendChild(span);
      setTimeout(() => span.remove(), 1950);
    }
  }

  let toastTimer = null;
  function showToast(msg, emoji = "🎄") {
    const el = document.getElementById("cheerToast");
    if (!el) return;
    el.innerHTML = `
      <img class="cheer-toast-thumb" src="assets/cozy-photo.jpg" alt="Cổ vũ" />
      <div class="cheer-toast-text">${emoji} ${escapeHtml(msg)}</div>
    `;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3900);
  }

  function triggerCheer(ev) {
    const cheers = STUDY.cheers || ["Phần 1 (Câu 1–8) là nhóm Siêu Tủ xuất hiện nhiều nhất trong 90 lượt đề."];
    cheerIndex += 1;
    state.cheersCount = (state.cheersCount || 0) + 1;
    saveState();

    const rect = ev?.currentTarget?.getBoundingClientRect?.();
    const cx = rect ? rect.left + rect.width / 2 : window.innerWidth - 100;
    const cy = rect ? rect.top + rect.height / 2 : 120;
    burstCutePetals(cx, cy, 6);
    renderMascotBanner(true);
    void cheers;
  }

  function triggerSnowBurst(ev) {
    state.snowEnabled = true;
    saveState();
    applySnowState();
    const rect = ev?.currentTarget?.getBoundingClientRect?.();
    const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    const layer = document.getElementById("petalsLayer");
    if (layer) {
      const snowIcons = ["❄️", "❅", "✨", "❄️"];
      for (let i = 0; i < 14; i++) {
        const span = document.createElement("span");
        span.className = "floating-petal";
        span.textContent = snowIcons[i % snowIcons.length];
        span.style.left = `${cx + (Math.random() - 0.5) * 240}px`;
        span.style.top = `${cy + (Math.random() - 0.5) * 80}px`;
        span.style.animationDelay = `${i * 40}ms`;
        layer.appendChild(span);
        setTimeout(() => span.remove(), 1950);
      }
    }
  }

  // Theme
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const icon = state.theme === "dark" ? "☀️" : "🌙";
    document.querySelectorAll(".theme-icon").forEach((el) => {
      el.textContent = icon;
    });
  }

  function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    saveState();
    applyTheme();
  }

  // Photo Lightbox Modal
  function openPhotoModal() {
    const modal = document.getElementById("photoModal");
    if (modal) modal.hidden = false;
  }

  function closePhotoModal() {
    const modal = document.getElementById("photoModal");
    if (modal) modal.hidden = true;
  }

  // Progress
  function getDoneCount() {
    return QUESTIONS.filter((q) => state.mastery[q.id] === "done").length;
  }

  function getLearningCount() {
    return QUESTIONS.filter((q) => state.mastery[q.id] === "learning").length;
  }

  function updateProgressUI() {
    const done = getDoneCount();
    const total = QUESTIONS.length || 26;
    const pct = Math.round((done / total) * 100);
    const bar = document.getElementById("progressBar");
    const pctEl = document.getElementById("progressPercent");
    const cntEl = document.getElementById("progressCount");
    if (bar) bar.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (cntEl) cntEl.textContent = `${done}/${total} câu thuộc làu`;
  }

  // Pomodoro Timer
  function renderPomoUI() {
    const timeEl = document.getElementById("pomoTimeDisplay");
    const phaseEl = document.getElementById("pomoPhaseLabel");
    const toggleBtn = document.getElementById("pomoToggleBtn");
    const m = Math.floor(pomo.secondsLeft / 60);
    const s = pomo.secondsLeft % 60;
    if (timeEl) timeEl.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    if (phaseEl) phaseEl.textContent = pomo.isBreak ? "🍪 Nghỉ 5p" : "☕ Tập trung";
    if (toggleBtn) toggleBtn.textContent = pomo.running ? "⏸" : "▶";
  }

  function togglePomo() {
    if (pomo.running) {
      clearInterval(pomo.intervalId);
      pomo.running = false;
      renderPomoUI();
      return;
    }
    pomo.running = true;
    renderPomoUI();
    pomo.intervalId = setInterval(() => {
      pomo.secondsLeft -= 1;
      if (pomo.secondsLeft <= 0) {
        pomo.isBreak = !pomo.isBreak;
        pomo.secondsLeft = pomo.isBreak ? 5 * 60 : 25 * 60;
        burstCutePetals(160, 200, 10);
        showToast(
          pomo.isBreak
            ? "Xong 25 phút tập trung — nghỉ 5 phút nhé."
            : "Hết giờ nghỉ, quay lại ôn tiếp nhé.",
          "⏰"
        );
      }
      renderPomoUI();
    }, 1000);
  }

  function resetPomo() {
    clearInterval(pomo.intervalId);
    pomo.running = false;
    pomo.isBreak = false;
    pomo.secondsLeft = 25 * 60;
    renderPomoUI();
  }

  // Christmas Polaroid Hero Banner
  function renderMascotBanner(happy = false) {
    const el = document.getElementById("mascotBanner");
    if (!el) return;
    const done = getDoneCount();
    const learning = getLearningCount();
    const part1Done = QUESTIONS.filter((q) => q.part === 1 && state.mastery[q.id] === "done").length;
    const currentCheer = (STUDY.cheers || [])[cheerIndex % (STUDY.cheers?.length || 1)] || "";

    const bulbs = ["red", "gold", "green", "pink", "red", "gold", "green", "pink", "red", "gold", "green", "pink"];

    el.innerHTML = `
      <div class="xmas-lights" aria-hidden="true">
        ${bulbs.map((c) => `<span class="bulb ${c}"></span>`).join("")}
      </div>
      <div class="xmas-banner-inner">
        <div class="xmas-photo-col">
          <button class="xmas-polaroid ${happy ? "happy-bounce" : ""}" id="polaroidPhotoBtn" title="Bấm để phóng to ảnh ✨">
            <span class="xmas-polaroid-sticker">🎄</span>
            <img src="assets/cozy-photo.jpg" alt="Ảnh cute mùa Giáng Sinh" />
            <span class="xmas-polaroid-tag">Merry Xmas 🎄</span>
          </button>
          <div>
            <div class="xmas-speech-title">
              <span class="xmas-name">🎄 Ôn Thi CNXHKH — 90 Đề MLN131</span>
              <span class="cute-chip">🔥 Siêu tủ: ${part1Done}/8</span>
              <span class="cute-chip mint">✓ Đã thuộc: ${done}/26</span>
              ${learning > 0 ? `<span class="cute-chip amber">📖 Đang nhớ: ${learning}</span>` : ""}
            </div>
            <p class="xmas-quote">${escapeHtml(currentCheer)}</p>
          </div>
        </div>
        <div class="xmas-actions">
          <button class="btn btn-sm" id="bannerQuickSieuTu">🔥 Ôn Siêu Tủ (1–8)</button>
          <button class="btn btn-sm" id="bannerQuickCloze">🙈 Tự Dò Che Chữ</button>
          <button class="btn btn-primary btn-sm" id="bannerCheerBtn">🔔 Đổi mẹo thi</button>
        </div>
      </div>
    `;

    document.getElementById("polaroidPhotoBtn")?.addEventListener("click", openPhotoModal);
    document.getElementById("bannerCheerBtn")?.addEventListener("click", triggerCheer);
    document.getElementById("bannerQuickSieuTu")?.addEventListener("click", () => {
      state.activeView = "notes";
      state.partFilter = "1";
      state.chapterFilter = "all";
      saveState();
      syncViewTabs();
      renderNotesView();
      showToast("Đang lọc 8 câu Siêu Tủ xuất hiện nhiều nhất 90 đề! 🔥", "🎄");
    });
    document.getElementById("bannerQuickCloze")?.addEventListener("click", () => {
      state.activeView = "notes";
      state.globalStudyMode = "cloze";
      state.cardModes = {};
      saveState();
      syncViewTabs();
      renderNotesView();
      showToast("Đã bật chế độ Tự Dò Che Chữ! Bấm vào từng ô để kiểm tra trí nhớ nha! 🙈", "✨");
    });
  }

  // Sidebar TOC
  function renderTOC() {
    const listEl = document.getElementById("tocList");
    if (!listEl) return;

    const filtered = QUESTIONS.filter((q) => {
      if (state.tocFilter === "part1") return q.part === 1;
      if (state.tocFilter === "todo") return state.mastery[q.id] !== "done";
      if (state.tocFilter === "pinned") return state.pinned.includes(q.id);
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<p style="font-size:12px;color:var(--text-muted);padding:8px;">Không có câu nào trong bộ lọc này 🎄</p>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((q) => {
        const isDone = state.mastery[q.id] === "done";
        const isPinned = state.pinned.includes(q.id);
        return `
          <button class="toc-item ${isDone ? "is-done" : ""}" data-jump-q="${q.id}" title="Câu ${q.id}: ${escapeHtml(q.title)}">
            <span class="toc-num">${q.id}</span>
            <span class="toc-label">${escapeHtml(q.shortTitle)}</span>
            ${isPinned ? `<span class="toc-star">★</span>` : ""}
          </button>`;
      })
      .join("");

    listEl.querySelectorAll("[data-jump-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = Number(btn.getAttribute("data-jump-q"));
        jumpToQuestion(qid);
        closeMobileSidebar();
      });
    });
  }

  function jumpToQuestion(qid) {
    state.activeView = "notes";
    state.partFilter = "all";
    state.chapterFilter = "all";
    saveState();
    syncViewTabs();
    renderNotesView();
    setTimeout(() => {
      const card = document.getElementById(`question-card-${qid}`);
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "start" });
        card.classList.remove("highlight-pulse");
        void card.offsetWidth;
        card.classList.add("highlight-pulse");
      }
    }, 40);
  }

  // Cloze transformation on full curriculum
  const SKIP_CLOZE_RE = /^(khái niệm|thực chất|giải thích(\s+dễ\s+hiểu)?|ví dụ(\s+[\wÀ-ỹ\s]+)?|liên hệ(\s+[\wÀ-ỹ\s]+)?|lưu ý(\s+quan\s+trọng)?|khẳng định|kết luận|lý luận|mặt tích cực|mặt hạn chế|quy luật|mốc lịch sử|nguyên nhân(\s+ra\s+đời)?|ý nghĩa|phương diện|về (kinh tế|chính trị|văn hóa|xã hội)[^:]*|thứ (nhất|hai|ba|tư)|nội dung|nguyên tắc|bản chất|vai trò|chú ý|mở đầu|tiêu chí|\d+\.):?$/i;

  function buildClozeHtml(rawHtml) {
    const template = document.createElement("template");
    template.innerHTML = rawHtml;
    let blankCount = 0;

    template.content.querySelectorAll("b").forEach((b) => {
      if (b.closest("th")) return;
      const text = (b.textContent || "").trim();
      if (!text || text.length < 4 || SKIP_CLOZE_RE.test(text)) return;

      blankCount += 1;
      const span = document.createElement("span");
      span.className = "cloze-blank";
      span.setAttribute("role", "button");
      span.setAttribute("tabindex", "0");
      span.setAttribute("title", "Bấm để mở từ khóa ăn điểm");
      span.innerHTML = b.innerHTML;
      b.replaceWith(span);
    });

    return { html: template.innerHTML, count: blankCount };
  }

  // Render View 1: Notes (26 Questions)
  function renderNotesToolbar() {
    const toolbar = document.getElementById("notesToolbar");
    if (!toolbar) return;

    const chapters = STUDY.chapters || [];
    toolbar.innerHTML = `
      <div class="toolbar-row">
        <div class="filter-group">
          <span class="filter-label">Nhóm tủ:</span>
          <button class="pill-btn ${state.partFilter === "all" ? "active" : ""}" data-part="all">Tất cả (26)</button>
          <button class="pill-btn ${state.partFilter === "1" ? "active" : ""}" data-part="1">🔥 Siêu Tủ (1–8)</button>
          <button class="pill-btn ${state.partFilter === "2" ? "active" : ""}" data-part="2">💪 Tủ Mạnh (9–18)</button>
          <button class="pill-btn ${state.partFilter === "3" ? "active" : ""}" data-part="3">📝 Cần Nhớ (19–26)</button>
        </div>

        <div class="global-view-switch" title="Chế độ xem mặc định cho tất cả câu">
          <button class="view-mode-btn ${state.globalStudyMode === "outline" ? "active" : ""}" data-gmode="outline">✨ Hiểu &amp; Ý chính</button>
          <button class="view-mode-btn ${state.globalStudyMode === "cloze" ? "active" : ""}" data-gmode="cloze">🙈 Che từ khóa</button>
          <button class="view-mode-btn ${state.globalStudyMode === "full" ? "active" : ""}" data-gmode="full">📖 Full 9–10đ</button>
        </div>
      </div>

      <div class="toolbar-row">
        <div class="filter-group">
          <span class="filter-label">Theo chủ đề:</span>
          <button class="pill-btn ${state.chapterFilter === "all" ? "active" : ""}" data-chap="all">Mọi chủ đề</button>
          ${chapters
            .map(
              (c) => `
              <button class="pill-btn ${state.chapterFilter === c.id ? "active" : ""}" data-chap="${c.id}">
                ${c.emoji} ${escapeHtml(c.title.replace(/^Chủ đề \d+:\s*/, ""))}
              </button>`
            )
            .join("")}
        </div>
      </div>
    `;

    toolbar.querySelectorAll("[data-part]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.partFilter = btn.getAttribute("data-part");
        saveState();
        renderNotesView();
      });
    });

    toolbar.querySelectorAll("[data-chap]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chapterFilter = btn.getAttribute("data-chap");
        saveState();
        renderNotesView();
      });
    });

    toolbar.querySelectorAll("[data-gmode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.globalStudyMode = btn.getAttribute("data-gmode");
        state.cardModes = {};
        saveState();
        renderNotesView();
      });
    });
  }

  function renderNotesView() {
    renderNotesToolbar();
    const container = document.getElementById("questionsContainer");
    if (!container) return;

    const list = QUESTIONS.filter((q) => {
      if (state.partFilter !== "all" && String(q.part) !== state.partFilter) return false;
      if (state.chapterFilter !== "all" && q.chapter !== state.chapterFilter) return false;
      return true;
    });

    if (list.length === 0) {
      container.innerHTML = `
        <div class="section-card" style="text-align:center;padding:34px;">
          <h3>Không tìm thấy câu nào khớp cả 2 bộ lọc 🎄</h3>
          <p class="section-desc">Bấm nút dưới đây để hiện lại toàn bộ 26 câu tủ nha!</p>
          <button class="btn btn-primary" id="clearFiltersBtn">Hiện lại cả 26 câu</button>
        </div>`;
      document.getElementById("clearFiltersBtn")?.addEventListener("click", () => {
        state.partFilter = "all";
        state.chapterFilter = "all";
        saveState();
        renderNotesView();
      });
      return;
    }

    let lastPart = null;
    const partNames = {
      1: "🎄 PHẦN 1: NHÓM SIÊU TỦ (XUẤT HIỆN NHIỀU NHẤT TRONG 90 ĐỀ)",
      2: "🎁 PHẦN 2: NHÓM TỦ MẠNH (XUẤT HIỆN 5 – 10 LƯỢT ĐỀ)",
      3: "🔔 PHẦN 3: NHÓM CẦN NHỚ (XUẤT HIỆN 1 – 5 LƯỢT ĐỀ)"
    };

    const htmlParts = [];
    list.forEach((q) => {
      if (state.partFilter === "all" && state.chapterFilter === "all" && q.part !== lastPart) {
        lastPart = q.part;
        htmlParts.push(`
          <div class="group-divider">
            <span class="group-divider-badge">${partNames[q.part]}</span>
            <span class="group-divider-line"></span>
          </div>`);
      }

      const mode = state.cardModes[q.id] || state.globalStudyMode;
      const status = state.mastery[q.id] || "todo";
      const isPinned = state.pinned.includes(q.id);
      const userNote = state.notes[q.id] || "";
      const noteOpen = Boolean(state.openNotes[q.id] || userNote.trim());
      const recallOn = Boolean(state.recallMask[q.id]);

      let contentHtml = "";
      if (mode === "outline") {
        contentHtml = `
          <div class="intuition-grid">
            <div class="plain-idea-box">
              <h5>💬 Hiểu nhanh trong 10 giây</h5>
              <p>${escapeHtml(q.plainIdea)}</p>
            </div>
            <div class="easy-tip-box">
              <h5>🧠 Mẹo nhớ tự nhiên (Đọc là nhớ)</h5>
              <p>${escapeHtml(q.easyTip)}</p>
            </div>
          </div>

          <div class="outline-header-row">
            <span>📋 Khung bài thi ăn trọn điểm (Chỉ cần viết đủ các ý này)</span>
            <button class="btn btn-sm ${recallOn ? "btn-pine" : ""}" data-toggle-recall="${q.id}">
              ${recallOn ? "👁️ Hiện lại tất cả ý" : "🙈 Che chi tiết để tự nhẩm ý"}
            </button>
          </div>

          <div class="outline-grid">
            ${q.sections
              .map(
                (sec) => `
              <div class="outline-block ${recallOn ? "recall-masked" : ""}" ${recallOn ? 'title="Bấm vào khung này để mở chi tiết"' : ""}>
                <h5>${escapeHtml(sec.heading)}</h5>
                ${recallOn ? `<span class="recall-hint-badge">👆 Chạm để hé mở ý</span>` : ""}
                <ul class="outline-points">
                  ${sec.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
                </ul>
              </div>`
              )
              .join("")}
          </div>

          <div class="keyword-strip">
            <span style="font-size:12px;font-weight:700;color:var(--text-muted);">🏷️ Từ khóa bắt buộc:</span>
            ${q.keywords.map((kw) => `<span class="kw-chip">${escapeHtml(kw)}</span>`).join("")}
          </div>

          <div class="callout-row">
            <div class="callout-mint">
              <b>🇻🇳 Ví dụ / Liên hệ Việt Nam:</b> ${escapeHtml(q.vnLink)}
            </div>
            <div class="callout-amber">
              <b>⚠️ Lưu ý / Tránh mất điểm:</b> ${escapeHtml(q.trap)}
            </div>
          </div>
        `;
      } else if (mode === "cloze") {
        const cloze = buildClozeHtml(q.bodyHtml);
        contentHtml = `
          <div class="cloze-controls">
            <span>🙈 <b>Chế độ Tự Dò (${cloze.count} từ khóa bị che):</b> Nhẩm lại ý rồi bấm vào từng ô để kiểm tra!</span>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm" data-cloze-reveal="${q.id}">👁️ Mở hết</button>
              <button class="btn btn-sm" data-cloze-hide="${q.id}">🙈 Che lại</button>
            </div>
          </div>
          <div class="curriculum-body" data-cloze-body="${q.id}">
            ${cloze.html}
          </div>
        `;
      } else {
        contentHtml = `
          <div class="curriculum-body">
            ${q.bodyHtml}
          </div>
        `;
      }

      htmlParts.push(`
        <article class="question-card ${status === "done" ? "is-done" : ""}" id="question-card-${q.id}">
          <div class="q-header">
            <div style="flex:1;min-width:250px;">
              <div class="q-badges">
                <span class="q-num-badge">${q.emoji} CÂU ${q.id}</span>
                <span class="cute-chip ${q.part === 1 ? "" : q.part === 2 ? "lavender" : "mint"}">${escapeHtml(q.partLabel)}</span>
                <span class="cute-chip amber">📊 ~${q.freq} lượt đề</span>
              </div>
              <h3 class="q-title">${escapeHtml(q.title)}</h3>
              ${q.dupNote ? `<p class="q-dup-note">📌 ${escapeHtml(q.dupNote)}</p>` : ""}
            </div>

            <div class="q-controls">
              <button class="pin-btn ${isPinned ? "pinned" : ""}" data-pin-q="${q.id}" title="Ghim câu trọng tâm">
                ${isPinned ? "★ Đã ghim" : "☆ Ghim"}
              </button>
              <div class="mastery-pills" role="group" aria-label="Trạng thái thuộc bài">
                <button class="mastery-btn ${status === "todo" ? "active" : ""}" data-mastery="${q.id}:todo">Chưa ôn</button>
                <button class="mastery-btn ${status === "learning" ? "active" : ""}" data-mastery="${q.id}:learning">Đang nhớ</button>
                <button class="mastery-btn ${status === "done" ? "active" : ""}" data-mastery="${q.id}:done">✓ Thuộc</button>
              </div>
            </div>
          </div>

          <div class="q-tab-bar">
            <div class="q-tabs">
              <button class="q-tab-btn ${mode === "outline" ? "active" : ""}" data-card-mode="${q.id}:outline">✨ Hiểu &amp; Ý chính</button>
              <button class="q-tab-btn ${mode === "cloze" ? "active" : ""}" data-card-mode="${q.id}:cloze">🙈 Tự dò Che chữ</button>
              <button class="q-tab-btn ${mode === "full" ? "active" : ""}" data-card-mode="${q.id}:full">📖 Full Điểm 9–10</button>
            </div>
            <span style="font-size:12px;color:var(--text-muted);">${escapeHtml(q.chapterLabel)}</span>
          </div>

          ${contentHtml}

          <div class="personal-note-box">
            <button class="personal-note-toggle" data-toggle-note="${q.id}">
              📝 ${noteOpen ? "Ẩn ghi chú riêng" : "Thêm ghi chú / mẹo nhớ riêng của bạn"}
            </button>
            ${
              noteOpen
                ? `<textarea class="personal-note-input" data-note-input="${q.id}" placeholder="Ví dụ: Thầy/Cô nhấn mạnh ý 2, nhớ ghi thêm VD...">${escapeHtml(userNote)}</textarea>`
                : ""
            }
          </div>
        </article>
      `);
    });

    container.innerHTML = htmlParts.join("");
    bindQuestionCardEvents(container);
  }

  function bindQuestionCardEvents(root) {
    root.querySelectorAll("[data-pin-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = Number(btn.getAttribute("data-pin-q"));
        if (state.pinned.includes(qid)) {
          state.pinned = state.pinned.filter((x) => x !== qid);
        } else {
          state.pinned.push(qid);
        }
        saveState();
        renderNotesView();
        renderTOC();
      });
    });

    root.querySelectorAll("[data-mastery]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        const [qidStr, st] = btn.getAttribute("data-mastery").split(":");
        const qid = Number(qidStr);
        state.mastery[qid] = st;
        saveState();
        updateProgressUI();
        renderTOC();
        renderNotesView();
        if (st === "done") {
          const rect = ev.currentTarget.getBoundingClientRect();
          burstCutePetals(rect.left, rect.top, 8);
          renderMascotBanner(true);
          showToast(`Đã đánh dấu thuộc Câu ${qid} (${getDoneCount()}/26).`, "✓");
        } else {
          renderMascotBanner(false);
        }
      });
    });

    root.querySelectorAll("[data-card-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [qidStr, mode] = btn.getAttribute("data-card-mode").split(":");
        state.cardModes[Number(qidStr)] = mode;
        saveState();
        renderNotesView();
      });
    });

    root.querySelectorAll("[data-toggle-recall]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = Number(btn.getAttribute("data-toggle-recall"));
        state.recallMask[qid] = !state.recallMask[qid];
        saveState();
        renderNotesView();
      });
    });

    root.querySelectorAll(".outline-block.recall-masked").forEach((box) => {
      box.addEventListener("click", () => {
        box.classList.toggle("revealed");
      });
    });

    root.querySelectorAll(".cloze-blank").forEach((blank) => {
      blank.addEventListener("click", () => {
        blank.classList.toggle("revealed");
      });
      blank.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          blank.classList.toggle("revealed");
        }
      });
    });

    root.querySelectorAll("[data-cloze-reveal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = btn.getAttribute("data-cloze-reveal");
        root.querySelectorAll(`[data-cloze-body="${qid}"] .cloze-blank`).forEach((b) => b.classList.add("revealed"));
      });
    });

    root.querySelectorAll("[data-cloze-hide]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = btn.getAttribute("data-cloze-hide");
        root.querySelectorAll(`[data-cloze-body="${qid}"] .cloze-blank`).forEach((b) => b.classList.remove("revealed"));
      });
    });

    root.querySelectorAll("[data-toggle-note]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = Number(btn.getAttribute("data-toggle-note"));
        state.openNotes[qid] = !state.openNotes[qid];
        saveState();
        renderNotesView();
      });
    });

    root.querySelectorAll("[data-note-input]").forEach((ta) => {
      ta.addEventListener("input", () => {
        const qid = Number(ta.getAttribute("data-note-input"));
        state.notes[qid] = ta.value;
        saveState();
      });
    });
  }

  // Render View 2: Mindmap, Confusion Pairs & Appendix Traps/Quotes
  function renderMindmapView() {
    const container = document.getElementById("mindmapContainer");
    if (!container) return;

    const chaptersHtml = (STUDY.chapters || [])
      .map((ch) => {
        const qs = ch.questionIds.map((id) => QUESTIONS.find((q) => q.id === id)).filter(Boolean);
        return `
          <div class="chapter-card">
            <h4>${ch.emoji} ${escapeHtml(ch.title)}</h4>
            <p>${escapeHtml(ch.desc)}</p>
            <div class="chapter-q-pills">
              ${qs
                .map(
                  (q) =>
                    `<button class="jump-q-pill" data-jump="${q.id}" title="${escapeHtml(q.title)}">
                      Câu ${q.id}${state.mastery[q.id] === "done" ? " ✓" : ""}
                    </button>`
                )
                .join("")}
            </div>
          </div>`;
      })
      .join("");

    const pairsHtml = (STUDY.confusionPairs || [])
      .map(
        (p) => `
        <div class="pair-card">
          <div class="pair-head">
            <span>${escapeHtml(p.title)}</span>
            <span class="cute-chip">${escapeHtml(p.ref)}</span>
          </div>
          <div class="pair-cols">
            <div class="pair-col">
              <h6>${escapeHtml(p.leftTitle)}</h6>
              <ul>${p.leftItems.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>
            </div>
            <div class="pair-col">
              <h6>${escapeHtml(p.rightTitle)}</h6>
              <ul>${p.rightItems.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>
            </div>
          </div>
        </div>`
      )
      .join("");

    const trapsHtml = (STUDY.appendixTraps || [])
      .map(
        (t) => `
        <div class="trap-item">
          <span class="trap-verdict ${t.verdict === "SAI" ? "" : "ok"}">${escapeHtml(t.verdict)}</span>
          <p style="margin:4px 0 6px;"><b>Câu hỏi/Nhận định:</b> ${escapeHtml(t.statement)}</p>
          <p style="margin:0;color:var(--text-secondary);"><b>Chốt:</b> ${escapeHtml(t.answer)}
            <button class="text-link" data-jump="${t.refQ}" style="margin-left:6px;">(Xem Câu ${t.refQ} →)</button>
          </p>
        </div>`
      )
      .join("");

    const quotesHtml = (STUDY.classicQuotes || [])
      .map(
        (au) => `
        <div class="quote-author-card">
          <h5>✍️ ${escapeHtml(au.author)} <span class="cute-chip mint" style="font-size:10.5px;">${escapeHtml(au.badge)}</span></h5>
          <ul>
            ${au.quotes.map((qt) => `<li>${escapeHtml(qt)}</li>`).join("")}
          </ul>
        </div>`
      )
      .join("");

    container.innerHTML = `
      <div class="section-card">
        <h2 class="section-title">🗺️ Bản đồ 6 Chủ đề lớn (Gom gọn 26 câu MLN131)</h2>
        <p class="section-desc">Học theo mạch logic giáo trình để thấy các câu liên kết với nhau cực chặt. Bấm vào số câu để nhảy thẳng tới bài ôn!</p>
        <div class="chapters-grid">${chaptersHtml}</div>
      </div>

      <div class="section-card">
        <h2 class="section-title">⚡ 9 Cặp Khái Niệm Dễ Nhầm Nhất Phòng Thi</h2>
        <p class="section-desc">Đặt cạnh nhau để phân biệt rạch ròi — đọc 1 lần nhớ suốt mùa thi!</p>
        <div class="pairs-grid">${pairsHtml}</div>
      </div>

      <div class="section-card">
        <h2 class="section-title">🚨 6 Câu Bẫy Trắc Nghiệm Thật Trong Kho 90 Đề</h2>
        <p class="section-desc">Tổng hợp từ phụ lục thực tế sinh viên ghi lại — tuyệt đối không để mất điểm oan những câu này!</p>
        <div class="traps-list">${trapsHtml}</div>
      </div>

      <div class="section-card">
        <h2 class="section-title">📜 Bảng Câu Nói Kinh Điển Theo Tác Giả (Tránh bẫy Đề 24)</h2>
        <p class="section-desc">Chỉ cần nhớ đúng từ khóa gắn với từng tên tác giả!</p>
        <div class="quotes-grid">${quotesHtml}</div>
      </div>
    `;

    container.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpToQuestion(Number(btn.getAttribute("data-jump")));
      });
    });
  }

  // Render View 3: Flashcards
  function buildFlashcardDeck() {
    const all = STUDY.flashcards || [];
    fcState.deck = state.fcCategory === "all" ? [...all] : all.filter((c) => c.category === state.fcCategory);
    fcState.index = 0;
    fcState.flipped = false;
  }

  function renderFlashcardsView() {
    const container = document.getElementById("flashcardsContainer");
    if (!container) return;
    if (fcState.deck.length === 0) buildFlashcardDeck();

    const card = fcState.deck[fcState.index] || fcState.deck[0];
    const knownCount = fcState.deck.filter((c) => state.fcKnown[c.id]).length;

    container.innerHTML = `
      <div class="section-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
          <div>
            <h2 class="section-title">🃏 Flashcard Lật Thẻ Giáng Sinh (40 thẻ tinh tuyển)</h2>
            <p class="section-desc" style="margin:0;">Bấm vào thẻ (hoặc phím Space) để lật xem đáp án • Đã nhớ ${knownCount}/${fcState.deck.length} thẻ trong bộ này</p>
          </div>
          <button class="btn btn-sm" id="fcShuffleBtn">🔀 Xáo trộn bộ thẻ</button>
        </div>

        <div class="filter-group" style="margin-bottom:14px;">
          <button class="pill-btn ${state.fcCategory === "all" ? "active" : ""}" data-fc-cat="all">Tất cả (40)</button>
          <button class="pill-btn ${state.fcCategory === "sieutu" ? "active" : ""}" data-fc-cat="sieutu">🔥 Siêu Tủ (8)</button>
          <button class="pill-btn ${state.fcCategory === "tumanh" ? "active" : ""}" data-fc-cat="tumanh">💪 Tủ Mạnh &amp; Cần Nhớ (18)</button>
          <button class="pill-btn ${state.fcCategory === "quotes" ? "active" : ""}" data-fc-cat="quotes">✍️ Tác giả (6)</button>
          <button class="pill-btn ${state.fcCategory === "traps" ? "active" : ""}" data-fc-cat="traps">🚨 Bẫy &amp; Chốt ý (8)</button>
        </div>

        ${
          card
            ? `
          <div class="fc-stage">
            <div class="fc-card ${fcState.flipped ? "flipped" : ""}" id="fcCardEl" role="button" tabindex="0">
              <div class="fc-face fc-front">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span class="cute-chip">${escapeHtml(card.badge)}</span>
                  <span class="cute-chip ${state.fcKnown[card.id] ? "mint" : "amber"}">
                    ${state.fcKnown[card.id] ? "✓ Đã nhớ" : "Thẻ " + (fcState.index + 1) + "/" + fcState.deck.length}
                  </span>
                </div>
                <div class="fc-content">${escapeHtml(card.front)}</div>
                <div class="fc-hint">👆 Chạm để lật xem đáp án &amp; ý chính</div>
              </div>

              <div class="fc-face fc-back">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span class="cute-chip mint">✨ Ý chính cần nhớ</span>
                  <span style="font-size:12px;color:var(--text-muted);">${fcState.index + 1}/${fcState.deck.length}</span>
                </div>
                <div class="fc-content">${escapeHtml(card.back)}</div>
                <div class="fc-hint">👆 Chạm để lật lại mặt trước</div>
              </div>
            </div>
          </div>

          <div class="fc-controls">
            <button class="btn" id="fcPrevBtn">← Thẻ trước</button>
            <button class="btn ${state.fcKnown[card.id] ? "" : "btn-primary"}" id="fcMarkKnownBtn">
              ${state.fcKnown[card.id] ? "↺ Đánh dấu ôn lại" : "✓ Đã nhớ thẻ này!"}
            </button>
            <button class="btn" id="fcNextBtn">Thẻ sau →</button>
          </div>
          `
            : `<p>Không có thẻ nào.</p>`
        }
      </div>
    `;

    container.querySelectorAll("[data-fc-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.fcCategory = btn.getAttribute("data-fc-cat");
        saveState();
        buildFlashcardDeck();
        renderFlashcardsView();
      });
    });

    document.getElementById("fcShuffleBtn")?.addEventListener("click", () => {
      fcState.deck.sort(() => Math.random() - 0.5);
      fcState.index = 0;
      fcState.flipped = false;
      renderFlashcardsView();
      showToast("Đã xáo trộn bộ thẻ rồi nha! 🔀", "🃏");
    });

    const cardEl = document.getElementById("fcCardEl");
    cardEl?.addEventListener("click", () => {
      fcState.flipped = !fcState.flipped;
      cardEl.classList.toggle("flipped", fcState.flipped);
    });

    document.getElementById("fcPrevBtn")?.addEventListener("click", () => {
      fcState.index = (fcState.index - 1 + fcState.deck.length) % fcState.deck.length;
      fcState.flipped = false;
      renderFlashcardsView();
    });

    document.getElementById("fcNextBtn")?.addEventListener("click", () => {
      fcState.index = (fcState.index + 1) % fcState.deck.length;
      fcState.flipped = false;
      renderFlashcardsView();
    });

    document.getElementById("fcMarkKnownBtn")?.addEventListener("click", (ev) => {
      if (!card) return;
      if (state.fcKnown[card.id]) {
        delete state.fcKnown[card.id];
      } else {
        state.fcKnown[card.id] = true;
        const rect = ev.currentTarget.getBoundingClientRect();
        burstCutePetals(rect.left, rect.top, 6);
        fcState.index = (fcState.index + 1) % fcState.deck.length;
        fcState.flipped = false;
      }
      saveState();
      renderFlashcardsView();
    });
  }

  // Render View 4: Practice Games & Mock Exam
  function initQuiz() {
    const bank = [...(STUDY.quizBank || [])].sort(() => Math.random() - 0.5);
    quizState = {
      questions: bank,
      index: 0,
      score: 0,
      answered: false,
      selectedOpt: -1,
      finished: false
    };
  }

  function initMatchGame() {
    const pairs = STUDY.quoteMatchPairs || [];
    matchState = {
      selectedAuthorId: null,
      matchedIds: [],
      mistakes: 0,
      shuffledClues: [...pairs].sort(() => Math.random() - 0.5)
    };
  }

  function drawMockExam() {
    const part1 = QUESTIONS.filter((q) => q.part === 1);
    const others = QUESTIONS.filter((q) => q.part !== 1);
    const qA = part1[Math.floor(Math.random() * part1.length)];
    const qB = others[Math.floor(Math.random() * others.length)];
    clearInterval(mockState.timerId);
    mockState = {
      drawn: [qA, qB].filter(Boolean),
      revealed: {},
      drafts: {},
      timerSec: 10 * 60,
      timerRunning: false,
      timerId: null
    };
  }

  function renderPracticeView() {
    const container = document.getElementById("practiceContainer");
    if (!container) return;

    if (quizState.questions.length === 0) initQuiz();
    if (matchState.shuffledClues.length === 0) initMatchGame();
    if (mockState.drawn.length === 0) drawMockExam();

    const subtabHeader = `
      <div class="section-card" style="padding:14px 18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <h2 class="section-title" style="margin:0;">🎮 Đấu Trường Luyện Thi &amp; Phá Bẫy</h2>
            <p class="section-desc" style="margin:2px 0 0;">Vừa chơi vừa nhớ chắc các ý hay ra bẫy &amp; tập bốc đề thật 90 lượt đề!</p>
          </div>
          <div class="subtab-bar">
            <button class="pill-btn ${state.practiceSubtab === "quiz" ? "active" : ""}" data-subtab="quiz">🎯 Trắc nghiệm (24 câu)</button>
            <button class="pill-btn ${state.practiceSubtab === "match" ? "active" : ""}" data-subtab="match">✍️ Ghép Tác giả – Câu nói</button>
            <button class="pill-btn ${state.practiceSubtab === "mock" ? "active" : ""}" data-subtab="mock">🎲 Bốc Đề Tự Luận 90 Đề</button>
          </div>
        </div>
      </div>
    `;

    let bodyHtml = "";
    if (state.practiceSubtab === "quiz") {
      if (quizState.finished) {
        const total = quizState.questions.length;
        const pct = Math.round((quizState.score / total) * 100);
        bodyHtml = `
          <div class="section-card" style="text-align:center;padding:30px 20px;">
            <div style="font-size:46px;margin-bottom:8px;">${pct >= 80 ? "🏆" : "🎄"}</div>
            <h3 class="section-title">Bạn đạt ${quizState.score}/${total} câu (${pct}%)!</h3>
            <p class="section-desc">Kỷ lục cao nhất của bạn: ${Math.max(state.bestQuizScore, quizState.score)}/${total}</p>
            <button class="btn btn-primary" id="quizRestartBtn">🔄 Chơi lại lượt mới (Đảo câu hỏi)</button>
          </div>`;
      } else {
        const q = quizState.questions[quizState.index];
        bodyHtml = `
          <div class="section-card">
            <div class="quiz-box">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                <span class="cute-chip">${escapeHtml(q.tag)}</span>
                <span class="cute-chip mint">Điểm: ${quizState.score} • Câu ${quizState.index + 1}/${quizState.questions.length}</span>
              </div>
              <h3 style="margin:4px 0 6px;font-size:17px;">${escapeHtml(q.question)}</h3>
              <div class="quiz-options">
                ${q.options
                  .map((opt, idx) => {
                    let cls = "quiz-opt";
                    if (quizState.answered) {
                      if (idx === q.correct) cls += " correct";
                      else if (idx === quizState.selectedOpt) cls += " wrong";
                    }
                    return `<button class="${cls}" ${quizState.answered ? "disabled" : ""} data-quiz-opt="${idx}">
                      <b>${String.fromCharCode(65 + idx)}.</b> ${escapeHtml(opt)}
                    </button>`;
                  })
                  .join("")}
              </div>
              ${
                quizState.answered
                  ? `<div class="${quizState.selectedOpt === q.correct ? "callout-mint" : "callout-amber"}">
                      <b>${quizState.selectedOpt === q.correct ? "✅ Chính xác!" : "❌ Suýt trúng rồi!"}</b> ${escapeHtml(q.explain)}
                    </div>
                    <div style="display:flex;justify-content:flex-end;">
                      <button class="btn btn-primary" id="quizNextBtn">
                        ${quizState.index + 1 < quizState.questions.length ? "Câu tiếp theo →" : "Xem tổng kết 🏆"}
                      </button>
                    </div>`
                  : ""
              }
            </div>
          </div>`;
      }
    } else if (state.practiceSubtab === "match") {
      const pairs = STUDY.quoteMatchPairs || [];
      const doneAll = matchState.matchedIds.length === pairs.length;
      bodyHtml = `
        <div class="section-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:17px;">✍️ Ghép đúng Tác giả (trái) với Câu nói / Khái niệm (phải)</h3>
              <p style="margin:3px 0 0;font-size:13px;color:var(--text-muted);">Đã ghép: ${matchState.matchedIds.length}/${pairs.length} • Nhầm: ${matchState.mistakes} lần</p>
            </div>
            <button class="btn btn-sm" id="matchResetBtn">🔄 Chơi lại</button>
          </div>
          ${
            doneAll
              ? `<div class="callout-mint" style="margin-bottom:14px;">🎉 Xuất sắc! Bạn đã ghép sạch sẽ 6 tác giả kinh điển (tránh hoàn toàn bẫy Đề 24)!</div>`
              : ""
          }
          <div class="match-grid">
            <div class="match-col">
              ${pairs
                .map((p) => {
                  const matched = matchState.matchedIds.includes(p.id);
                  const selected = matchState.selectedAuthorId === p.id;
                  return `<button class="match-card ${matched ? "matched" : ""} ${selected ? "selected" : ""}" ${matched ? "disabled" : ""} data-match-author="${p.id}">
                    👤 ${escapeHtml(p.author)}
                  </button>`;
                })
                .join("")}
            </div>
            <div class="match-col">
              ${matchState.shuffledClues
                .map((p) => {
                  const matched = matchState.matchedIds.includes(p.id);
                  return `<button class="match-card ${matched ? "matched" : ""}" ${matched ? "disabled" : ""} data-match-clue="${p.id}">
                    💬 ${escapeHtml(p.clue)}
                  </button>`;
                })
                .join("")}
            </div>
          </div>
        </div>`;
    } else {
      const mm = Math.floor(mockState.timerSec / 60);
      const ss = mockState.timerSec % 60;
      bodyHtml = `
        <div class="section-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
            <div>
              <h3 style="margin:0;font-size:17px;">🎲 Đề Thi Thử Ngẫu Nhiên (1 câu Siêu Tủ + 1 câu Tủ Mạnh/Cần Nhớ)</h3>
              <p style="margin:2px 0 0;font-size:13px;color:var(--text-muted);">Thử gõ nhanh sườn ý chính + ví dụ VN trong 10 phút rồi mở đáp án chấm thử!</p>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span class="cute-chip lavender" id="mockTimerDisplay">⏱️ ${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}</span>
              <button class="btn btn-sm" id="mockTimerBtn">${mockState.timerRunning ? "⏸ Tạm dừng" : "▶ Bấm giờ 10p"}</button>
              <button class="btn btn-primary btn-sm" id="mockRedrawBtn">🎲 Bốc đề khác</button>
            </div>
          </div>

          <div class="exam-drawn-grid">
            ${mockState.drawn
              .map((q, idx) => {
                const rev = Boolean(mockState.revealed[q.id]);
                return `
                  <div class="exam-q-box">
                    <div class="q-badges">
                      <span class="q-num-badge">ĐỀ BỐC #${idx + 1} • CÂU ${q.id}</span>
                      <span class="cute-chip">${escapeHtml(q.partLabel)}</span>
                    </div>
                    <h4 style="margin:4px 0 8px;font-size:15.5px;">${escapeHtml(q.title)}</h4>
                    <textarea class="exam-textarea" data-mock-draft="${q.id}" placeholder="Gõ thử sườn ý chính (Khái niệm → Các luận điểm → Ví dụ Việt Nam)...">${escapeHtml(mockState.drafts[q.id] || "")}</textarea>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                      <button class="btn btn-sm btn-primary" data-mock-reveal="${q.id}">
                        ${rev ? "🙈 Ẩn đáp án chấm" : "✨ Mở Mẹo nhớ &amp; Khung ý 9–10đ"}
                      </button>
                      <button class="btn btn-sm" data-jump="${q.id}">📖 Xem bản Full</button>
                    </div>
                    ${
                      rev
                        ? `<div class="easy-tip-box" style="margin-top:10px;">
                            <h5>🧠 Mẹo nhớ nhanh</h5>
                            <p style="margin-bottom:8px;">${escapeHtml(q.easyTip)}</p>
                            <ul style="margin:0;padding-left:18px;font-size:13px;">
                              ${q.sections.flatMap((s) => s.points).map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
                            </ul>
                            <p style="margin:8px 0 0;font-size:12.8px;"><b>🇻🇳 Ví dụ VN:</b> ${escapeHtml(q.vnLink)}</p>
                          </div>`
                        : ""
                    }
                  </div>`;
              })
              .join("")}
          </div>
        </div>`;
    }

    container.innerHTML = subtabHeader + bodyHtml;
    bindPracticeEvents(container);
  }

  function bindPracticeEvents(container) {
    container.querySelectorAll("[data-subtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.practiceSubtab = btn.getAttribute("data-subtab");
        saveState();
        renderPracticeView();
      });
    });

    container.querySelectorAll("[data-quiz-opt]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        const optIdx = Number(btn.getAttribute("data-quiz-opt"));
        const q = quizState.questions[quizState.index];
        quizState.answered = true;
        quizState.selectedOpt = optIdx;
        if (optIdx === q.correct) {
          quizState.score += 1;
          const rect = ev.currentTarget.getBoundingClientRect();
          burstCutePetals(rect.left + rect.width / 2, rect.top, 6);
          renderMascotBanner(true);
        }
        renderPracticeView();
      });
    });

    document.getElementById("quizNextBtn")?.addEventListener("click", () => {
      if (quizState.index + 1 < quizState.questions.length) {
        quizState.index += 1;
        quizState.answered = false;
        quizState.selectedOpt = -1;
      } else {
        quizState.finished = true;
        if (quizState.score > state.bestQuizScore) {
          state.bestQuizScore = quizState.score;
          saveState();
        }
      }
      renderPracticeView();
    });

    document.getElementById("quizRestartBtn")?.addEventListener("click", () => {
      initQuiz();
      renderPracticeView();
    });

    document.getElementById("matchResetBtn")?.addEventListener("click", () => {
      initMatchGame();
      renderPracticeView();
    });

    container.querySelectorAll("[data-match-author]").forEach((btn) => {
      btn.addEventListener("click", () => {
        matchState.selectedAuthorId = btn.getAttribute("data-match-author");
        renderPracticeView();
      });
    });

    container.querySelectorAll("[data-match-clue]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        const clueId = btn.getAttribute("data-match-clue");
        if (!matchState.selectedAuthorId) {
          showToast("Hãy bấm chọn 1 Tác giả ở cột bên trái trước nha!", "👆");
          return;
        }
        if (matchState.selectedAuthorId === clueId) {
          matchState.matchedIds.push(clueId);
          matchState.selectedAuthorId = null;
          const rect = ev.currentTarget.getBoundingClientRect();
          burstCutePetals(rect.left, rect.top, 6);
          renderPracticeView();
        } else {
          matchState.mistakes += 1;
          btn.classList.add("shake");
          setTimeout(() => renderPracticeView(), 380);
        }
      });
    });

    document.getElementById("mockRedrawBtn")?.addEventListener("click", () => {
      drawMockExam();
      renderPracticeView();
      showToast("Đã bốc 1 đề ngẫu nhiên mới từ kho 90 đề! 🎲", "✨");
    });

    document.getElementById("mockTimerBtn")?.addEventListener("click", () => {
      if (mockState.timerRunning) {
        clearInterval(mockState.timerId);
        mockState.timerRunning = false;
        renderPracticeView();
        return;
      }
      mockState.timerRunning = true;
      renderPracticeView();
      mockState.timerId = setInterval(() => {
        mockState.timerSec -= 1;
        if (mockState.timerSec <= 0) {
          clearInterval(mockState.timerId);
          mockState.timerRunning = false;
          mockState.timerSec = 0;
          showToast("Hết 10 phút lập dàn ý rồi! Mở đáp án đối chiếu ngay thôi!", "⏰");
        }
        const disp = document.getElementById("mockTimerDisplay");
        if (disp) {
          const mm = Math.floor(mockState.timerSec / 60);
          const ss = mockState.timerSec % 60;
          disp.textContent = `⏱️ ${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
        }
      }, 1000);
    });

    container.querySelectorAll("[data-mock-draft]").forEach((ta) => {
      ta.addEventListener("input", () => {
        mockState.drafts[Number(ta.getAttribute("data-mock-draft"))] = ta.value;
      });
    });

    container.querySelectorAll("[data-mock-reveal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = Number(btn.getAttribute("data-mock-reveal"));
        mockState.revealed[qid] = !mockState.revealed[qid];
        renderPracticeView();
      });
    });

    container.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpToQuestion(Number(btn.getAttribute("data-jump")));
      });
    });
  }

  // Render View 5: Rapid 15-min Cheat Sheet
  function renderCheatsheetView() {
    const container = document.getElementById("cheatsheetContainer");
    if (!container) return;

    const rows = QUESTIONS.map(
      (q) => `
      <tr>
        <td>
          <b>Câu ${q.id}</b> ${q.emoji}<br/>
          <span style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(q.partLabel)} (~${q.freq} đề)</span>
        </td>
        <td>
          <div style="font-weight:700;color:var(--primary-dark);margin-bottom:4px;">${escapeHtml(q.shortTitle)}</div>
          <div style="font-size:12.3px;color:var(--pine);line-height:1.5;"><b>Mẹo nhớ:</b> ${escapeHtml(q.easyTip)}</div>
        </td>
        <td>
          <div style="display:flex;flex-wrap:wrap;gap:5px;">${q.keywords.map((k) => `<span class="kw-chip">${escapeHtml(k)}</span>`).join("")}</div>
          <div style="margin-top:6px;font-size:12px;color:var(--gold);"><b>Bẫy:</b> ${escapeHtml(q.trap)}</div>
        </td>
        <td style="font-size:12.5px;">${escapeHtml(q.vnLink)}</td>
      </tr>`
    ).join("");

    container.innerHTML = `
      <div class="section-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <h2 class="section-title">⚡ Phao Cấp Tốc 15 Phút Trước Giờ G (Trọn 26 Câu)</h2>
            <p class="section-desc" style="margin:0;">Bảng quét siêu nhanh toàn bộ Mẹo nhớ tự nhiên • Từ khóa bắt buộc • Bẫy đề • Ví dụ Việt Nam trên 1 trang duy nhất.</p>
          </div>
          <button class="btn btn-primary no-print" id="printCheatBtn">🖨️ In / Lưu PDF ôn nhanh</button>
        </div>

        <div style="overflow-x:auto;">
          <table class="cheatsheet-table">
            <thead>
              <tr>
                <th style="width:13%">Câu &amp; Tủ</th>
                <th style="width:35%">Nội dung &amp; Mẹo nhớ tự nhiên</th>
                <th style="width:28%">Từ khóa ăn điểm &amp; Lưu ý bẫy</th>
                <th style="width:24%">Ví dụ / Liên hệ Việt Nam</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("printCheatBtn")?.addEventListener("click", () => {
      window.print();
    });
  }

  // Search Modal
  function openSearch() {
    const modal = document.getElementById("searchModal");
    const input = document.getElementById("searchInput");
    if (!modal || !input) return;
    modal.hidden = false;
    input.value = "";
    renderSearchResults("");
    setTimeout(() => input.focus(), 30);
  }

  function closeSearch() {
    const modal = document.getElementById("searchModal");
    if (modal) modal.hidden = true;
  }

  function renderSearchResults(query) {
    const resEl = document.getElementById("searchResults");
    if (!resEl) return;
    const q = query.trim().toLowerCase();

    const hits = QUESTIONS.filter((item) => {
      if (!q) return item.part === 1;
      const plainBody = item.bodyHtml.replace(/<[^>]+>/g, " ").toLowerCase();
      return (
        `câu ${item.id}`.includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.plainIdea.toLowerCase().includes(q) ||
        item.easyTip.toLowerCase().includes(q) ||
        item.vnLink.toLowerCase().includes(q) ||
        plainBody.includes(q)
      );
    }).slice(0, 12);

    if (hits.length === 0) {
      resEl.innerHTML = `<p style="padding:16px;text-align:center;color:var(--text-muted);font-size:13.5px;">Không tìm thấy kết quả cho "${escapeHtml(query)}" 🎄</p>`;
      return;
    }

    resEl.innerHTML = hits
      .map(
        (h) => `
        <button class="search-hit" data-search-jump="${h.id}">
          <div class="search-hit-title">${h.emoji} Câu ${h.id}: ${escapeHtml(h.title)}</div>
          <div class="search-hit-snippet">💬 ${escapeHtml(h.plainIdea)}</div>
        </button>`
      )
      .join("");

    resEl.querySelectorAll("[data-search-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = Number(btn.getAttribute("data-search-jump"));
        closeSearch();
        jumpToQuestion(qid);
      });
    });
  }

  // View Switching & Mobile Drawer
  function syncViewTabs() {
    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-mode") === state.activeView);
    });
    document.querySelectorAll(".view-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `view-${state.activeView}`);
    });
  }

  function switchView(viewName) {
    state.activeView = viewName;
    saveState();
    syncViewTabs();
    if (viewName === "notes") renderNotesView();
    else if (viewName === "mindmap") renderMindmapView();
    else if (viewName === "flashcards") renderFlashcardsView();
    else if (viewName === "practice") renderPracticeView();
    else if (viewName === "cheatsheet") renderCheatsheetView();
    closeMobileSidebar();
  }

  function openMobileSidebar() {
    document.getElementById("sidebar")?.classList.add("open");
    document.getElementById("sidebarBackdrop")?.classList.add("open");
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarBackdrop")?.classList.remove("open");
  }

  // Init
  function init() {
    applyTheme();
    initSnowfall();
    updateProgressUI();
    renderPomoUI();
    renderMascotBanner(false);
    renderTOC();
    syncViewTabs();
    switchView(state.activeView);

    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.getAttribute("data-mode")));
    });

    document.querySelectorAll("[data-toc-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tocFilter = btn.getAttribute("data-toc-filter");
        saveState();
        document.querySelectorAll("[data-toc-filter]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        renderTOC();
      });
    });

    document.getElementById("themeToggleBtn")?.addEventListener("click", toggleTheme);
    document.getElementById("mobileThemeBtn")?.addEventListener("click", toggleTheme);
    document.getElementById("snowToggleBtn")?.addEventListener("click", () => {
      state.snowEnabled = !state.snowEnabled;
      saveState();
      applySnowState();
    });
    document.getElementById("mobileCheerBtn")?.addEventListener("click", triggerCheer);
    document.getElementById("sidebarPhotoBtn")?.addEventListener("click", openPhotoModal);
    document.getElementById("closePhotoBtn")?.addEventListener("click", closePhotoModal);
    document.getElementById("modalCheerBtn")?.addEventListener("click", (ev) => {
      triggerSnowBurst(ev);
      closePhotoModal();
    });
    document.getElementById("photoModal")?.addEventListener("click", (e) => {
      if (e.target.id === "photoModal") closePhotoModal();
    });

    document.getElementById("resetProgressBtn")?.addEventListener("click", () => {
      if (confirm("Bạn muốn đặt lại toàn bộ tiến độ 26 câu về 0%?")) {
        state.mastery = {};
        state.fcKnown = {};
        saveState();
        updateProgressUI();
        renderTOC();
        renderMascotBanner(false);
        renderNotesView();
        showToast("Đã đặt lại tiến độ ôn tập về ban đầu! 🌱", "🔄");
      }
    });

    document.getElementById("pomoToggleBtn")?.addEventListener("click", togglePomo);
    document.getElementById("pomoResetBtn")?.addEventListener("click", resetPomo);
    document.getElementById("menuToggleBtn")?.addEventListener("click", openMobileSidebar);
    document.getElementById("sidebarBackdrop")?.addEventListener("click", closeMobileSidebar);

    document.getElementById("openSearchBtn")?.addEventListener("click", openSearch);
    document.getElementById("mobileSearchBtn")?.addEventListener("click", openSearch);
    document.getElementById("closeSearchBtn")?.addEventListener("click", closeSearch);
    document.getElementById("searchModal")?.addEventListener("click", (e) => {
      if (e.target.id === "searchModal") closeSearch();
    });
    document.getElementById("searchInput")?.addEventListener("input", (e) => {
      renderSearchResults(e.target.value);
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      } else if (e.key === "Escape") {
        closeSearch();
        closePhotoModal();
        closeMobileSidebar();
      } else if (e.key === " " && state.activeView === "flashcards" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        const cardEl = document.getElementById("fcCardEl");
        if (cardEl) {
          fcState.flipped = !fcState.flipped;
          cardEl.classList.toggle("flipped", fcState.flipped);
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
