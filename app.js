(() => {
  "use strict";

  const courseData = window.COURSE_DATA;
  if (!courseData || !Array.isArray(courseData.lessons)) {
    document.body.innerHTML =
      "<p style='padding:24px;font-size:20px;'>학습 자료를 불러오지 못했습니다. 페이지를 새로고침 해주세요.</p>";
    return;
  }

  const courseId =
    courseData.courseId ||
    (typeof COURSE_ID !== "undefined" ? COURSE_ID : "month1");
  const allLessons = courseData.lessons;
  const TOTAL_DAYS = allLessons.length;
  const DAYS_PER_WEEK = 7;
  const TOTAL_WEEKS = Math.ceil(TOTAL_DAYS / DAYS_PER_WEEK);

  const PROGRESS_KEY_V4 = `english-pattern-${courseId}-progress-v4`;
  const PROGRESS_KEY_V3 = `english-pattern-${courseId}-progress-v3`;
  const LEGACY_KEY = `english-pattern-${courseId}-completed-days`;
  const STARS_KEY = "english-pattern-total-stars";

  // DOM Elements
  const starCountEl = document.getElementById("star-count");
  const levelBadgeEl = document.getElementById("level-badge");

  const prevWeekBtn = document.getElementById("prev-week-btn");
  const nextWeekBtn = document.getElementById("next-week-btn");
  const weekBadgeEl = document.getElementById("week-badge");
  const weekTitleEl = document.getElementById("week-title");
  const weekSubcountEl = document.getElementById("week-subcount");
  const dayMenu = document.getElementById("day-menu");
  const completedSummaryEl = document.getElementById("completed-summary-text");
  const goThisWeekBtn = document.getElementById("go-this-week-btn");
  const toggleAllDaysBtn = document.getElementById("toggle-all-days-btn");

  const lessonCard = document.getElementById("lesson-card");
  const reviewCard = document.getElementById("review-card");
  const diffCard = document.getElementById("difficulty-card");

  const dayLabel = document.getElementById("day-label");
  const diffBadge = document.getElementById("diff-badge");
  const completedDateBadge = document.getElementById("completed-date-badge");
  const openReviewBtn = document.getElementById("open-review-btn");

  const lessonTitle = document.getElementById("lesson-title");
  const lessonFocus = document.getElementById("lesson-focus");
  const lessonGuide = document.getElementById("lesson-guide");

  const listenStatEl = document.getElementById("listen-stat");
  const quizStatEl = document.getElementById("quiz-stat");
  const dailyProgressBar = document.getElementById("daily-progress-bar");
  const dailyProgressText = document.getElementById("daily-progress-text");

  const mainEmoji = document.getElementById("main-emoji");
  const mainSentence = document.getElementById("main-sentence");
  const mainMeaning = document.getElementById("main-meaning");
  const sentenceChoices = document.getElementById("sentence-choices");

  const listenBtn = document.getElementById("listen-button");
  const statusEl = document.getElementById("status");
  const quizKoreanPrompt = document.getElementById("quiz-korean-prompt");
  const answerZone = document.getElementById("answer-zone");
  const wordBank = document.getElementById("word-bank");
  const toggleAnswerBtn = document.getElementById("toggle-answer-button");
  const resetQuizBtn = document.getElementById("reset-quiz-button");
  const checkAnswerBtn = document.getElementById("check-answer-button");
  const quizFeedback = document.getElementById("quiz-feedback");

  const completionReqs = document.getElementById("completion-reqs");
  const completeLessonBtn = document.getElementById("complete-lesson-button");
  const completionMessage = document.getElementById("completion-message");
  const prevBtn = document.getElementById("previous-button");
  const nextBtn = document.getElementById("next-button");

  // Date Helpers
  function getTodayIsoString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatShortDate(isoStr) {
    if (!isoStr || typeof isoStr !== "string") return "기록됨";
    const parts = isoStr.split("-");
    if (parts.length === 3) {
      const m = parseInt(parts[1], 10);
      const d = parseInt(parts[2], 10);
      if (!Number.isNaN(m) && !Number.isNaN(d)) {
        return `${m}월 ${d}일`;
      }
    }
    return isoStr;
  }

  function formatFullKoreanDate(isoStr) {
    if (!isoStr || typeof isoStr !== "string") return "";
    const parts = isoStr.split("-");
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const d = parseInt(parts[2], 10);
      if (!Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d)) {
        const dt = new Date(y, m - 1, d);
        const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
        const w = weekdays[dt.getDay()];
        return `${y}년 ${m}월 ${d}일(${w})`;
      }
    }
    return isoStr;
  }

  // State
  let userStars = parseInt(localStorage.getItem(STARS_KEY) || "0", 10);
  if (Number.isNaN(userStars) || userStars < 0) userStars = 0;

  let progress = loadProgress();
  let currentLessonIndex = getStartingLessonIndex();
  let displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
  let showAllDays = false;
  let currentSentenceIndex = 0;

  let isReviewMode = false;
  let reviewSentences = [];
  let currentReviewIndex = 0;

  let shuffledBlocks = [];
  let selectedBlockIds = [];
  let answerHidden = false;

  // === Storage & Migration ===
  function createDefaultProgress() {
    return {
      completedDays: [],
      completedDates: {},
      lessons: {},
      reviewDoneDays: [],
      difficulty: { days4to7: null, days8to30: null }
    };
  }

  function normalizeProgressObject(raw) {
    const clean = createDefaultProgress();
    if (!raw || typeof raw !== "object") return clean;

    if (Array.isArray(raw.completedDays)) {
      clean.completedDays = [
        ...new Set(
          raw.completedDays.filter(
            (d) => Number.isInteger(d) && d >= 1 && d <= TOTAL_DAYS
          )
        )
      ].sort((a, b) => a - b);
    }

    if (raw.completedDates && typeof raw.completedDates === "object") {
      Object.keys(raw.completedDates).forEach((k) => {
        const val = raw.completedDates[k];
        if (typeof val === "string" && val.trim()) {
          clean.completedDates[k] = val.trim();
        }
      });
    }

    // Legacy completed days without a saved date get a default date so they immediately display
    const todayIso = getTodayIsoString();
    clean.completedDays.forEach((d) => {
      if (!clean.completedDates[d]) {
        clean.completedDates[d] = todayIso;
      }
    });

    if (Array.isArray(raw.reviewDoneDays)) {
      clean.reviewDoneDays = [
        ...new Set(
          raw.reviewDoneDays.filter(
            (d) => Number.isInteger(d) && d >= 1 && d <= TOTAL_DAYS
          )
        )
      ];
    }

    if (raw.difficulty && typeof raw.difficulty === "object") {
      clean.difficulty.days4to7 =
        raw.difficulty.days4to7 || raw.difficulty.stage1 || null;
      clean.difficulty.days8to30 =
        raw.difficulty.days8to30 || raw.difficulty.stage2 || null;
    }

    const srcLessons = raw.lessons || raw.lessonProgress || {};
    if (srcLessons && typeof srcLessons === "object") {
      Object.keys(srcLessons).forEach((dayKey) => {
        const rec = srcLessons[dayKey];
        if (!rec || typeof rec !== "object") return;
        const normalizeIndices = (arr) => {
          if (!Array.isArray(arr)) return [];
          const indices = arr
            .map((item) => {
              if (Number.isInteger(item)) return item;
              if (typeof item === "string") {
                const parts = item.split("-");
                const last = parseInt(parts[parts.length - 1], 10);
                return Number.isInteger(last) ? last : -1;
              }
              return -1;
            })
            .filter((idx) => idx >= 0 && idx < 10);
          return [...new Set(indices)];
        };
        clean.lessons[dayKey] = {
          listened: normalizeIndices(rec.listened),
          solved: normalizeIndices(rec.solved)
        };
      });
    }

    return clean;
  }

  function loadProgress() {
    try {
      const savedV4 = JSON.parse(localStorage.getItem(PROGRESS_KEY_V4) || "null");
      if (savedV4 && typeof savedV4 === "object") {
        const norm = normalizeProgressObject(savedV4);
        localStorage.setItem(PROGRESS_KEY_V4, JSON.stringify(norm));
        return norm;
      }
    } catch (e) {}

    try {
      const savedV3 = JSON.parse(localStorage.getItem(PROGRESS_KEY_V3) || "null");
      if (savedV3 && typeof savedV3 === "object") {
        const migrated = normalizeProgressObject(savedV3);
        localStorage.setItem(PROGRESS_KEY_V4, JSON.stringify(migrated));
        return migrated;
      }
    } catch (e) {}

    const fallback = createDefaultProgress();
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]");
      if (Array.isArray(legacy)) {
        fallback.completedDays = [
          ...new Set(
            legacy.filter((d) => Number.isInteger(d) && d >= 1 && d <= TOTAL_DAYS)
          )
        ].sort((a, b) => a - b);
        const todayIso = getTodayIsoString();
        fallback.completedDays.forEach((d) => {
          fallback.completedDates[d] = todayIso;
        });
      }
    } catch (e) {}

    return fallback;
  }

  function saveProgress() {
    localStorage.setItem(PROGRESS_KEY_V4, JSON.stringify(progress));
  }

  function getLessonRecord(day) {
    if (!progress.lessons[day]) {
      progress.lessons[day] = { listened: [], solved: [] };
    }
    if (!Array.isArray(progress.lessons[day].listened)) {
      progress.lessons[day].listened = [];
    }
    if (!Array.isArray(progress.lessons[day].solved)) {
      progress.lessons[day].solved = [];
    }
    return progress.lessons[day];
  }

  // === Gamification (Stars, Level Badge, Sound, Confetti) ===
  function getLevelTitle(stars) {
    if (stars >= 150) return "👑 영어 마스터";
    if (stars >= 90) return "🦄 패턴 마법사";
    if (stars >= 45) return "🐬 영어 모험가";
    if (stars >= 15) return "🐣 문장 어린이";
    return "🌱 새싹 탐험가";
  }

  function updateScoreboard() {
    if (starCountEl) starCountEl.textContent = String(userStars);
    if (levelBadgeEl) levelBadgeEl.textContent = getLevelTitle(userStars);
    if (typeof renderShopItems === "function") {
      try { renderShopItems(); } catch (e) {}
    }
  }

  function addStars(amount) {
    userStars += amount;
    localStorage.setItem(STARS_KEY, String(userStars));
    updateScoreboard();

    const icon = document.querySelector(".star-icon");
    if (icon) {
      icon.style.animation = "none";
      setTimeout(() => {
        icon.style.animation = "popIn 0.5s ease";
      }, 10);
    }
  }

  function playEffect(type) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const tone = (freq, start, duration, vol = 0.08) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(vol, now + start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + duration);
      };

      if (type === "correct") {
        tone(523.25, 0, 0.12);
        tone(659.25, 0.1, 0.12);
        tone(783.99, 0.2, 0.22);
      } else if (type === "wrong") {
        tone(240, 0, 0.18, 0.06);
        tone(190, 0.15, 0.22, 0.06);
      } else if (type === "complete") {
        tone(523.25, 0, 0.12);
        tone(659.25, 0.12, 0.12);
        tone(783.99, 0.24, 0.12);
        tone(1046.5, 0.36, 0.35);
      }
    } catch (e) {}
  }

  function showConfetti() {
    const container = document.getElementById("confetti-container");
    if (!container) return;
    const colors = ["#FF7B89", "#3B82F6", "#34D399", "#FBBF24", "#A78BFA"];
    for (let i = 0; i < 48; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      piece.style.left = Math.random() * 100 + "vw";
      piece.style.backgroundColor =
        colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDuration = Math.random() * 2 + 2 + "s";
      piece.style.animationDelay = Math.random() * 0.5 + "s";
      container.appendChild(piece);
      setTimeout(() => piece.remove(), 4500);
    }
  }

  function getEmojiForSentence(english) {
    const s = (english || "").toLowerCase();
    if (s.includes("apple")) return "🍎";
    if (s.includes("pizza")) return "🍕";
    if (s.includes("strawberr")) return "🍓";
    if (s.includes("banana")) return "🍌";
    if (s.includes("orange")) return "🍊";
    if (s.includes("juice")) return "🧃";
    if (s.includes("water")) return "💧";
    if (s.includes("milk")) return "🥛";
    if (s.includes("cookie")) return "🍪";
    if (s.includes("lunch") || s.includes("dinner") || s.includes("food") || s.includes("eat")) return "🍽️";
    if (s.includes("cat")) return "🐱";
    if (s.includes("dog")) return "🐶";
    if (s.includes("bird")) return "🐦";
    if (s.includes("spider")) return "🕷️";
    if (s.includes("animal")) return "🐾";
    if (s.includes("soccer")) return "⚽";
    if (s.includes("baseball")) return "⚾";
    if (s.includes("sport")) return "🏅";
    if (s.includes("swim") || s.includes("pool") || s.includes("beach")) return "🏊";
    if (s.includes("bike")) return "🚲";
    if (s.includes("run")) return "🏃";
    if (s.includes("draw") || s.includes("picture")) return "🎨";
    if (s.includes("dance")) return "💃";
    if (s.includes("sing") || s.includes("music") || s.includes("song")) return "🎵";
    if (s.includes("movie") || s.includes("cartoon") || s.includes("tv")) return "🎬";
    if (s.includes("game")) return "🎮";
    if (s.includes("cook")) return "👩‍🍳";
    if (s.includes("clean")) return "🧹";
    if (s.includes("book") || s.includes("read") || s.includes("library")) return "📚";
    if (s.includes("pencil") || s.includes("notebook") || s.includes("write")) return "✏️";
    if (s.includes("backpack") || s.includes("bag")) return "🎒";
    if (s.includes("shoe")) return "👟";
    if (s.includes("park") || s.includes("outside") || s.includes("walk")) return "🌳";
    if (s.includes("school") || s.includes("class") || s.includes("english")) return "🏫";
    if (s.includes("home") || s.includes("room") || s.includes("bed")) return "🏠";
    if (s.includes("camp")) return "⛺";
    if (s.includes("rain")) return "🌧️";
    if (s.includes("snow") || s.includes("winter")) return "⛄";
    if (s.includes("summer") || s.includes("sunny")) return "☀️";
    if (s.includes("spring") || s.includes("flower")) return "🌸";
    if (s.includes("birthday") || s.includes("present") || s.includes("gift") || s.includes("party")) return "🎁";
    if (s.includes("friend") || s.includes("together") || s.includes("play")) return "🤝";
    if (s.includes("sleep") || s.includes("early")) return "😴";
    if (s.includes("help")) return "💛";
    return "🌟";
  }

  // === Lesson & Difficulty Helpers ===
  function isDayCompleted(day) {
    return progress.completedDays.includes(day);
  }

  function getStartingLessonIndex() {
    for (let i = 0; i < TOTAL_DAYS; i++) {
      if (!isDayCompleted(i + 1)) return i;
    }
    return TOTAL_DAYS - 1;
  }

  function isDayUnlocked(day) {
    if (day < 1 || day > TOTAL_DAYS) return false;
    if (isDayCompleted(day)) return true;
    const nextIncompleteDay = getStartingLessonIndex() + 1;
    return day === nextIncompleteDay;
  }

  function getDifficultyForDay(day) {
    if (day <= 3) return "basic";
    if (day <= 7) return progress.difficulty.days4to7 || "basic";
    return progress.difficulty.days8to30 || progress.difficulty.days4to7 || "basic";
  }

  function getLessonData(day) {
    const rawLesson =
      allLessons.find((l) => l.day === day) || allLessons[0];
    const diff = getDifficultyForDay(day);
    const useAdvanced =
      diff === "advanced" &&
      Array.isArray(rawLesson.advancedSentences) &&
      rawLesson.advancedSentences.length > 0;

    return {
      day: rawLesson.day,
      title: rawLesson.title,
      focus:
        useAdvanced && rawLesson.advancedFocus
          ? rawLesson.advancedFocus
          : rawLesson.focus,
      guide:
        useAdvanced && rawLesson.advancedGuide
          ? rawLesson.advancedGuide
          : rawLesson.guide,
      difficulty: useAdvanced ? "advanced" : "basic",
      sentences: useAdvanced
        ? rawLesson.advancedSentences
        : rawLesson.sentences
    };
  }

  // === Weekly Menu & Completed Dates UI ===
  function getActiveWeekIndex() {
    const activeDayIndex = getStartingLessonIndex();
    return Math.floor(activeDayIndex / DAYS_PER_WEEK);
  }

  function createDayMenu() {
    if (!dayMenu) return;
    dayMenu.innerHTML = "";

    const nextIncompleteDay = getStartingLessonIndex() + 1;
    const activeWeekIdx = getActiveWeekIndex();

    if (displayedWeekIndex < 0) displayedWeekIndex = 0;
    if (displayedWeekIndex >= TOTAL_WEEKS) displayedWeekIndex = TOTAL_WEEKS - 1;

    const weekStartDay = showAllDays ? 1 : displayedWeekIndex * DAYS_PER_WEEK + 1;
    const weekEndDay = showAllDays
      ? TOTAL_DAYS
      : Math.min(TOTAL_DAYS, (displayedWeekIndex + 1) * DAYS_PER_WEEK);

    // Count completed in this range
    let completedInRange = 0;
    for (let d = weekStartDay; d <= weekEndDay; d++) {
      if (isDayCompleted(d)) completedInRange++;
    }
    const totalInRange = weekEndDay - weekStartDay + 1;

    if (weekBadgeEl) {
      if (showAllDays) {
        weekBadgeEl.textContent = "전체 일정";
        weekBadgeEl.className = "week-badge";
      } else if (displayedWeekIndex === activeWeekIdx) {
        weekBadgeEl.textContent = "📅 이번 주 학습";
        weekBadgeEl.className = "week-badge this-week";
      } else {
        weekBadgeEl.textContent = `${displayedWeekIndex + 1}주차 보기`;
        weekBadgeEl.className = "week-badge";
      }
    }

    if (weekTitleEl) {
      if (showAllDays) {
        weekTitleEl.textContent = `1일차 ~ ${TOTAL_DAYS}일차 전체`;
      } else {
        weekTitleEl.textContent = `${displayedWeekIndex + 1}주차 (${weekStartDay}일차 ~ ${weekEndDay}일차)`;
      }
    }

    if (weekSubcountEl) {
      weekSubcountEl.textContent = `${completedInRange} / ${totalInRange}일 완료`;
    }

    if (prevWeekBtn) {
      prevWeekBtn.disabled = showAllDays || displayedWeekIndex <= 0;
    }
    if (nextWeekBtn) {
      nextWeekBtn.disabled = showAllDays || displayedWeekIndex >= TOTAL_WEEKS - 1;
    }

    if (goThisWeekBtn) {
      goThisWeekBtn.style.display =
        !showAllDays && displayedWeekIndex !== activeWeekIdx
          ? "inline-block"
          : "none";
    }

    if (toggleAllDaysBtn) {
      toggleAllDaysBtn.textContent = showAllDays
        ? "📅 이번 주만 보기"
        : "📋 30일 전체 보기";
    }

    for (let day = weekStartDay; day <= weekEndDay; day++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day-button";

      const completed = isDayCompleted(day);
      const unlocked = isDayUnlocked(day);
      const savedDate = progress.completedDates[day];

      let stateText = "🔒 대기";
      let dateText = "-";

      if (completed) {
        btn.classList.add("completed");
        stateText = "✅ 완료";
        dateText = savedDate ? formatShortDate(savedDate) : "완료됨";
      } else if (day === nextIncompleteDay) {
        btn.classList.add("current");
        stateText = "🔥 오늘 학습";
        dateText = "진행 중";
      } else {
        btn.classList.add("locked");
      }

      if (day - 1 === currentLessonIndex) {
        btn.classList.add("selected");
      }

      btn.innerHTML = `
        <span class="day-num">${day}일차</span>
        <span class="day-state">${stateText}</span>
        <span class="day-date">${dateText}</span>
      `;

      if (unlocked) {
        btn.onclick = () => {
          currentLessonIndex = day - 1;
          displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
          startLessonFlow(true);
        };
      } else {
        btn.disabled = true;
      }

      dayMenu.appendChild(btn);
    }

    renderCompletedSummary();
  }

  function renderCompletedSummary() {
    if (!completedSummaryEl) return;
    const totalDone = progress.completedDays.length;
    if (totalDone === 0) {
      completedSummaryEl.innerHTML =
        `🗓️ <strong>완료한 날 (총 0일 / ${TOTAL_DAYS}일):</strong> 아직 완료한 일차가 없어요. 오늘 첫 학습을 완료하면 날짜가 기록됩니다!`;
      return;
    }

    const recentDays = progress.completedDays.slice(-6);
    const chipsHtml = recentDays
      .map((d) => {
        const dt = progress.completedDates[d]
          ? formatShortDate(progress.completedDates[d])
          : "완료";
        return `<span class="completed-day-chip">✅ ${d}일차 (${dt})</span>`;
      })
      .join("");

    const moreCount = totalDone - recentDays.length;
    const moreHtml =
      moreCount > 0
        ? `<span style="font-size:13px;color:#6B7280;">외 ${moreCount}일 완료</span>`
        : "";

    completedSummaryEl.innerHTML =
      `🗓️ <strong>완료한 날 (총 ${totalDone}일 / ${TOTAL_DAYS}일):</strong> ${chipsHtml} ${moreHtml}`;
  }

  if (prevWeekBtn) {
    prevWeekBtn.onclick = () => {
      if (displayedWeekIndex > 0) {
        displayedWeekIndex--;
        createDayMenu();
      }
    };
  }

  if (nextWeekBtn) {
    nextWeekBtn.onclick = () => {
      if (displayedWeekIndex < TOTAL_WEEKS - 1) {
        displayedWeekIndex++;
        createDayMenu();
      }
    };
  }

  if (goThisWeekBtn) {
    goThisWeekBtn.onclick = () => {
      showAllDays = false;
      displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
      createDayMenu();
    };
  }

  if (toggleAllDaysBtn) {
    toggleAllDaysBtn.onclick = () => {
      showAllDays = !showAllDays;
      if (!showAllDays) {
        displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
      }
      createDayMenu();
    };
  }

  // Allow editing completion date when clicking the completed date badge
  if (completedDateBadge) {
    completedDateBadge.onclick = () => {
      const day = currentLessonIndex + 1;
      if (!isDayCompleted(day)) return;
      const currentIso = progress.completedDates[day] || getTodayIsoString();
      const input = window.prompt(
        `${day}일차 완료 날짜를 입력해 주세요 (예: 2026-10-18):`,
        currentIso
      );
      if (input && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
        progress.completedDates[day] = input.trim();
        saveProgress();
        renderFullLesson(false);
      }
    };
  }

  // === Flow Control ===
  function startLessonFlow(shouldScroll = true) {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
    const day = currentLessonIndex + 1;
    const completed = isDayCompleted(day);

    if (!completed && day >= 4 && day <= 7 && !progress.difficulty.days4to7) {
      showDifficultySelection(4, shouldScroll);
      return;
    }
    if (!completed && day >= 8 && !progress.difficulty.days8to30) {
      showDifficultySelection(8, shouldScroll);
      return;
    }

    if (!completed && day > 1 && !progress.reviewDoneDays.includes(day)) {
      const prevData = getLessonData(day - 1);
      if (prevData && prevData.sentences.length > 0) {
        startReviewMode(day, prevData.sentences, shouldScroll);
        return;
      }
    }

    showMainLesson(shouldScroll);
  }

  function showDifficultySelection(stageStartDay, shouldScroll = true) {
    lessonCard.style.display = "none";
    reviewCard.style.display = "none";
    diffCard.style.display = "block";
    createDayMenu();

    const titleEl = document.getElementById("diff-title");
    const descEl = document.getElementById("diff-desc");
    const examplesEl = document.getElementById("diff-examples");
    const basicBtn = document.getElementById("btn-diff-basic");
    const advBtn = document.getElementById("btn-diff-advanced");

    const sampleLesson =
      allLessons.find((l) => l.day === stageStartDay) || allLessons[3];
    const basicEx =
      sampleLesson && sampleLesson.sentences && sampleLesson.sentences[0]
        ? sampleLesson.sentences[0]
        : { english: "I like reading books.", korean: "나는 책 읽는 것을 좋아해요." };
    const advEx =
      sampleLesson &&
      sampleLesson.advancedSentences &&
      sampleLesson.advancedSentences[0]
        ? sampleLesson.advancedSentences[0]
        : {
            english: "When did she start to like reading at the library?",
            korean: "그녀는 언제부터 도서관에서 책 읽는 것을 좋아하기 시작했나요?"
          };

    if (stageStartDay === 4) {
      titleEl.textContent = "🌟 4일차부터 더 복잡한 문장을 배워 볼까요?";
      descEl.textContent =
        "심화 난이도를 선택하면 시제 변형(현재·과거), 질문·부정문, when·where 같은 표현이 함께 나옵니다. 4~7일차 동안 유지됩니다.";
      basicBtn.textContent = "아니요, 현재 난이도 유지";
      advBtn.textContent = "네, 심화 난이도로 학습 🔥";
    } else {
      const prevDiff = progress.difficulty.days4to7 || "basic";
      if (prevDiff === "advanced") {
        titleEl.textContent = "🌟 8일차부터도 지금 레벨의 문제를 계속 풀까요?";
        descEl.textContent =
          "심화 난이도를 유지하면 시제 변형과 when·where 등이 포함된 문장을 계속 연습합니다.";
        basicBtn.textContent = "기본 난이도로 낮추기";
        advBtn.textContent = "네, 지금 심화 레벨 유지 🔥";
      } else {
        titleEl.textContent = "🌟 8일차부터는 더 복잡한 문장에 도전해 볼까요?";
        descEl.textContent =
          "심화 난이도로 바꾸면 과거형과 의문사(when, where 등)가 들어간 문장을 연습할 수 있어요.";
        basicBtn.textContent = "아니요, 현재 난이도 유지";
        advBtn.textContent = "네, 심화 난이도로 변경 🔥";
      }
    }

    if (examplesEl) {
      examplesEl.innerHTML = `
        <div class="diff-example-item basic-box">
          <span class="diff-example-tag">🌱 기본 난이도 예시</span>
          <p class="diff-example-eng">${basicEx.english}</p>
          <p class="diff-example-kor">${basicEx.korean}</p>
        </div>
        <div class="diff-example-item adv-box">
          <span class="diff-example-tag">🔥 심화 난이도 예시</span>
          <p class="diff-example-eng">${advEx.english}</p>
          <p class="diff-example-kor">${advEx.korean}</p>
        </div>
      `;
    }

    basicBtn.onclick = () => setDifficulty(stageStartDay, "basic");
    advBtn.onclick = () => setDifficulty(stageStartDay, "advanced");

    if (shouldScroll) {
      diffCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function setDifficulty(stageStartDay, level) {
    if (stageStartDay === 4) {
      progress.difficulty.days4to7 = level;
    } else {
      progress.difficulty.days8to30 = level;
    }
    saveProgress();
    diffCard.style.display = "none";
    startLessonFlow(true);
  }

  // === Review Mode (Card News Style) ===
  function startReviewMode(day, sentences, shouldScroll) {
    isReviewMode = true;
    reviewSentences = sentences;
    currentReviewIndex = 0;

    lessonCard.style.display = "none";
    diffCard.style.display = "none";
    reviewCard.style.display = "block";

    createDayMenu();
    renderReviewCard(day);
    if (shouldScroll) {
      reviewCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function renderReviewCard(day) {
    if (currentReviewIndex >= reviewSentences.length) {
      isReviewMode = false;
      if (!progress.reviewDoneDays.includes(day)) {
        progress.reviewDoneDays.push(day);
        saveProgress();
      }
      reviewCard.style.display = "none";
      showMainLesson(true);
      statusEl.textContent =
        "👏 어제 문장 복습을 마쳤어요! 이제 오늘 학습을 시작해 볼까요?";
      return;
    }

    const sen = reviewSentences[currentReviewIndex];
    const progText = document.getElementById("review-progress-text");
    const emojiEl = document.getElementById("review-emoji");
    const korEl = document.getElementById("review-korean");
    const engEl = document.getElementById("review-english");
    const engContainer = document.getElementById("review-english-container");
    const toggleBtn = document.getElementById("toggle-review-english-btn");
    const listenRevBtn = document.getElementById("listen-review-btn");
    const nextRevBtn = document.getElementById("next-review-btn");

    if (progText) {
      progText.textContent = `복습 ${currentReviewIndex + 1} / ${reviewSentences.length}`;
    }
    if (emojiEl) emojiEl.textContent = getEmojiForSentence(sen.english);
    if (korEl) korEl.textContent = sen.korean;
    if (engEl) engEl.textContent = sen.english;

    if (engContainer) engContainer.classList.add("hidden");
    if (toggleBtn) {
      toggleBtn.textContent = "👀 영어 정답 확인";
      toggleBtn.onclick = () => {
        if (!engContainer) return;
        if (engContainer.classList.contains("hidden")) {
          engContainer.classList.remove("hidden");
          toggleBtn.textContent = "🙈 영어 다시 가리기";
        } else {
          engContainer.classList.add("hidden");
          toggleBtn.textContent = "👀 영어 정답 확인";
        }
      };
    }

    if (listenRevBtn) {
      listenRevBtn.onclick = () => {
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(sen.english);
        u.lang = "en-US";
        u.rate = 0.78;
        window.speechSynthesis.speak(u);
      };
    }

    if (nextRevBtn) {
      nextRevBtn.onclick = () => {
        playEffect("correct");
        addStars(1);
        currentReviewIndex++;
        renderReviewCard(day);
      };
    }
  }

  // === Main Lesson View ===
  function showMainLesson(shouldScroll = true) {
    isReviewMode = false;
    reviewCard.style.display = "none";
    diffCard.style.display = "none";
    lessonCard.style.display = "block";

    currentSentenceIndex = 0;
    const day = currentLessonIndex + 1;
    answerHidden = day >= 28;

    renderFullLesson(true);
    if (shouldScroll) {
      lessonCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function renderFullLesson(rebuildQuiz = true) {
    const data = getLessonData(currentLessonIndex + 1);
    if (currentSentenceIndex >= data.sentences.length) {
      currentSentenceIndex = 0;
    }
    const currentSentence = data.sentences[currentSentenceIndex];
    const record = getLessonRecord(data.day);

    dayLabel.textContent = `${data.day}일차 / ${TOTAL_DAYS}일`;
    lessonTitle.textContent = data.title;
    lessonFocus.textContent = `핵심 패턴: ${data.focus}`;
    lessonGuide.textContent = data.guide;

    diffBadge.style.display =
      data.difficulty === "advanced" ? "inline-flex" : "none";

    if (completedDateBadge) {
      if (isDayCompleted(data.day)) {
        const dtIso = progress.completedDates[data.day] || getTodayIsoString();
        completedDateBadge.style.display = "inline-flex";
        completedDateBadge.textContent = `🗓️ ${formatShortDate(dtIso)} 완료 ✏️`;
      } else {
        completedDateBadge.style.display = "none";
      }
    }

    if (openReviewBtn) {
      if (data.day > 1) {
        openReviewBtn.style.display = "inline-flex";
        openReviewBtn.onclick = () => {
          const prevData = getLessonData(data.day - 1);
          if (prevData && prevData.sentences.length > 0) {
            startReviewMode(data.day, prevData.sentences, true);
          }
        };
      } else {
        openReviewBtn.style.display = "none";
      }
    }

    if (mainEmoji) {
      mainEmoji.textContent = getEmojiForSentence(currentSentence.english);
    }
    mainSentence.textContent = currentSentence.english;
    mainMeaning.textContent = currentSentence.korean;

    createDayMenu();
    updateProgressUI(data, record);
    createSentenceButtons(data, record);
    if (rebuildQuiz) {
      createQuiz(currentSentence);
    }
    updateAnswerVisibility();
    updateCompletionArea(data, record);
    updateNavigationButtons();
  }

  function updateProgressUI(data, record) {
    const totalSentences = data.sentences.length;
    const listenedCount = record.listened.filter(
      (i) => i >= 0 && i < totalSentences
    ).length;
    const solvedCount = record.solved.filter(
      (i) => i >= 0 && i < totalSentences
    ).length;
    const totalCompleted = listenedCount + solvedCount;
    const maxTotal = totalSentences * 2;
    const pct = Math.min(100, Math.round((totalCompleted / maxTotal) * 100));

    if (listenStatEl) {
      listenStatEl.textContent = `🔊 듣기: ${listenedCount} / ${totalSentences}`;
      listenStatEl.classList.toggle("done", listenedCount === totalSentences);
    }
    if (quizStatEl) {
      quizStatEl.textContent = `🧩 퀴즈: ${solvedCount} / ${totalSentences}`;
      quizStatEl.classList.toggle("done", solvedCount === totalSentences);
    }
    if (dailyProgressBar) dailyProgressBar.style.width = pct + "%";
    if (dailyProgressText) {
      dailyProgressText.textContent = `달성률 ${pct}% (${totalCompleted}/${maxTotal})`;
    }
  }

  function createSentenceButtons(data, record) {
    sentenceChoices.innerHTML = "";

    data.sentences.forEach((sen, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sentence-button";
      if (idx === currentSentenceIndex) btn.classList.add("selected");

      const listened = record.listened.includes(idx);
      const solved = record.solved.includes(idx);
      if (listened && solved) btn.classList.add("completed-choice");

      const emoji = getEmojiForSentence(sen.english);

      btn.innerHTML = `
        <div class="choice-left">
          <span class="choice-emoji">${emoji}</span>
          <div class="choice-text-group">
            <span class="choice-english">${idx + 1}. ${sen.english}</span>
            <span class="choice-korean">${sen.korean}</span>
          </div>
        </div>
        <div class="choice-badges">
          <span class="status-chip ${listened ? "done" : ""}">${listened ? "🔊 듣기완료" : "🔈 듣기전"}</span>
          <span class="status-chip ${solved ? "done" : ""}">${solved ? "🧩 퀴즈완료" : "✏️ 퀴즈전"}</span>
        </div>
      `;

      btn.onclick = () => {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        currentSentenceIndex = idx;
        const currentDay = currentLessonIndex + 1;
        answerHidden = currentDay >= 28;
        statusEl.textContent = `${idx + 1}번 문장을 선택했어요.`;
        renderFullLesson(true);
      };
      sentenceChoices.appendChild(btn);
    });
  }

  // === Audio (Wait for end event, do NOT reset quiz) ===
  listenBtn.onclick = () => {
    const data = getLessonData(currentLessonIndex + 1);
    const sen = data.sentences[currentSentenceIndex];
    const record = getLessonRecord(data.day);

    if (!("speechSynthesis" in window)) {
      statusEl.textContent =
        "이 브라우저에서는 음성 기능이 지원되지 않아 듣기 완료로 처리합니다.";
      if (!record.listened.includes(currentSentenceIndex)) {
        record.listened.push(currentSentenceIndex);
        addStars(1);
        saveProgress();
        updateProgressUI(data, record);
        createSentenceButtons(data, record);
        updateCompletionArea(data, record);
      }
      return;
    }

    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(sen.english);
    u.lang = "en-US";
    u.rate = 0.75;
    u.onstart = () => {
      statusEl.textContent = "🔊 영어 문장을 끝까지 듣고 있어요...";
    };
    u.onend = () => {
      statusEl.textContent = "✔️ 끝까지 듣기 완료! 이제 큰 소리로 따라 말해 보세요.";
      if (!record.listened.includes(currentSentenceIndex)) {
        record.listened.push(currentSentenceIndex);
        addStars(1);
        if (typeof addPetExp === "function") {
          addPetExp(2, "🔊 영어 문장을 끝까지 들어서 펫이 +2 EXP 자랐어요!");
        }
        playEffect("correct");
        saveProgress();
        updateProgressUI(data, record);
        createSentenceButtons(data, record);
        updateCompletionArea(data, record);
      }
    };
    u.onerror = () => {
      statusEl.textContent = "음성 재생 중 문제가 발생했어요. 다시 한 번 눌러 주세요.";
    };
    window.speechSynthesis.speak(u);
  };

  // === Quiz Logic ===
  function normalizeWord(w) {
    return w.toLowerCase().replace(/[.,?!]/g, "");
  }

  function createAutomaticDistractors(eng) {
    const words = eng.split(/\s+/).map(normalizeWord);
    const d = [];
    if (words.includes("do")) d.push("Does", "Did");
    if (words.includes("does")) d.push("Do", "Did");
    if (words.includes("did")) d.push("Do", "Does");
    if (words.includes("don't")) d.push("doesn't", "didn't");
    if (words.includes("doesn't")) d.push("don't", "didn't");
    if (words.includes("didn't")) d.push("don't", "doesn't");
    if (words.includes("like")) d.push("likes", "liked");
    if (words.includes("likes")) d.push("like", "liked");
    if (words.includes("liked")) d.push("like", "likes");
    if (words.includes("want")) d.push("wants", "wanted");
    if (words.includes("wants")) d.push("want", "wanted");
    if (words.includes("wanted")) d.push("want", "wants");
    if (words.includes("i")) d.push("She", "They");
    if (words.includes("she")) d.push("I", "They");
    if (words.includes("he")) d.push("I", "We");
    if (words.includes("we")) d.push("She", "He");
    if (words.includes("they")) d.push("She", "He");
    if (words.includes("when")) d.push("Where", "What");
    if (words.includes("where")) d.push("When", "Who");
    return d;
  }

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function createQuiz(sentenceObj) {
    quizKoreanPrompt.textContent = sentenceObj.korean;

    const correctWords = sentenceObj.english.split(/\s+/);
    const correctBlocks = correctWords.map((w, i) => ({
      id: `c-${i}`,
      text: w
    }));

    const autoD = createAutomaticDistractors(sentenceObj.english);
    const customD = sentenceObj.distractors || [];
    const lowerCorrect = correctWords.map((w) => w.toLowerCase());

    const uniqueD = [...new Set([...autoD, ...customD])].filter(
      (d) => !lowerCorrect.includes(d.toLowerCase())
    );

    const distractorBlocks = shuffleArray(uniqueD)
      .slice(0, 6)
      .map((w, i) => ({
        id: `d-${i}`,
        text: w
      }));

    shuffledBlocks = shuffleArray([...correctBlocks, ...distractorBlocks]);
    selectedBlockIds = [];
    quizFeedback.textContent = "";
    quizFeedback.className = "quiz-feedback";

    renderQuiz();
  }

  function renderQuiz() {
    answerZone.innerHTML = "";
    wordBank.innerHTML = "";

    if (selectedBlockIds.length === 0) {
      answerZone.innerHTML = `<p class="answer-placeholder">아래 단어 블록을 순서대로 눌러 문장을 완성해 보세요!</p>`;
    } else {
      selectedBlockIds.forEach((id) => {
        const b = shuffledBlocks.find((x) => x.id === id);
        if (!b) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "word-block answer-block";
        btn.textContent = b.text;
        btn.onclick = () => {
          selectedBlockIds = selectedBlockIds.filter((x) => x !== id);
          quizFeedback.textContent = "";
          quizFeedback.className = "quiz-feedback";
          renderQuiz();
        };
        answerZone.appendChild(btn);
      });
    }

    shuffledBlocks.forEach((b) => {
      if (!selectedBlockIds.includes(b.id)) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "word-block";
        btn.textContent = b.text;
        btn.onclick = () => {
          selectedBlockIds.push(b.id);
          quizFeedback.textContent = "";
          quizFeedback.className = "quiz-feedback";
          renderQuiz();
        };
        wordBank.appendChild(btn);
      }
    });
  }

  checkAnswerBtn.onclick = () => {
    const data = getLessonData(currentLessonIndex + 1);
    const sen = data.sentences[currentSentenceIndex];
    const record = getLessonRecord(data.day);

    if (selectedBlockIds.length === 0) {
      quizFeedback.textContent = "먼저 아래 영어 블록을 눌러 문장을 만들어 보세요!";
      quizFeedback.className = "quiz-feedback incorrect";
      playEffect("wrong");
      return;
    }

    const userAns = selectedBlockIds
      .map((id) => {
        const b = shuffledBlocks.find((x) => x.id === id);
        return b ? b.text : "";
      })
      .join(" ");

    if (userAns === sen.english) {
      quizCombo = (typeof quizCombo === "number" ? quizCombo : 0) + 1;
      const comboEl = document.getElementById("combo-pill");
      if (comboEl) {
        if (quizCombo >= 2) {
          comboEl.style.display = "inline-flex";
          comboEl.textContent = `🔥 ${quizCombo}연속 정답!`;
        } else {
          comboEl.style.display = "none";
        }
      }

      const firstSolve = !record.solved.includes(currentSentenceIndex);
      if (firstSolve) {
        record.solved.push(currentSentenceIndex);
        const comboBonus = quizCombo >= 3 ? 1 : 0;
        addStars(2 + comboBonus);
        if (typeof addPetExp === "function") {
          addPetExp(4, `🧩 퀴즈 정답! 펫이 신나서 춤을 춰요! (+4 EXP)`);
        }
        saveProgress();
        quizFeedback.textContent = comboBonus > 0
          ? `🎉 정답입니다! ${quizCombo}연속 콤보 보너스까지 (+3⭐)!`
          : "🎉 정답입니다! 영어 블록을 정확하게 조립했어요! (+2⭐)";
      } else {
        quizFeedback.textContent = "🎉 정답입니다! 정말 잘했어요!";
      }
      quizFeedback.className = "quiz-feedback correct";
      playEffect("correct");
      updateProgressUI(data, record);
      createSentenceButtons(data, record);
      updateCompletionArea(data, record);
    } else {
      quizCombo = 0;
      const comboEl = document.getElementById("combo-pill");
      if (comboEl) comboEl.style.display = "none";
      quizFeedback.textContent =
        "아직 문장이 정확하지 않아요. 주어와 시제(do/does/did)를 다시 확인해 볼까요? 🤔";
      quizFeedback.className = "quiz-feedback incorrect";
      playEffect("wrong");
    }
  };

  resetQuizBtn.onclick = () => {
    const data = getLessonData(currentLessonIndex + 1);
    createQuiz(data.sentences[currentSentenceIndex]);
  };

  // === Answer Visibility ===
  function updateAnswerVisibility() {
    lessonCard.classList.toggle("answer-hidden", answerHidden);
    toggleAnswerBtn.textContent = answerHidden
      ? "👀 영어 정답 보기"
      : "🙈 영어 문장 가리기";
  }

  toggleAnswerBtn.onclick = () => {
    answerHidden = !answerHidden;
    updateAnswerVisibility();
  };

  // === Completion Check & Next Day Transition ===
  function updateCompletionArea(data, record) {
    const totalSentences = data.sentences.length;
    const missingListen = [];
    const missingQuiz = [];

    for (let i = 0; i < totalSentences; i++) {
      if (!record.listened.includes(i)) missingListen.push(`${i + 1}번`);
      if (!record.solved.includes(i)) missingQuiz.push(`${i + 1}번`);
    }

    const completed = isDayCompleted(data.day);
    const savedIso = progress.completedDates[data.day];
    const fullDateText = savedIso ? formatFullKoreanDate(savedIso) : "";

    if (completed) {
      completionReqs.innerHTML = `<div class="req-ready-box">✅ <strong>이미 완료된 일차입니다!</strong><br>🗓️ 완료한 날: <strong>${fullDateText || "완료 기록됨"}</strong></div>`;
      completeLessonBtn.disabled = true;
      completeLessonBtn.textContent = `${data.day}일차 학습 완료됨 ⭐ (${savedIso ? formatShortDate(savedIso) : "완료"})`;
      completionMessage.textContent =
        "언제든 문장을 다시 듣고 퀴즈를 풀어 복습할 수 있어요.";
    } else if (missingListen.length === 0 && missingQuiz.length === 0) {
      completionReqs.innerHTML =
        `<div class="req-ready-box">🎉 <strong>5개 문장 듣기와 블록 퀴즈를 모두 완료했어요!</strong><br>아래 버튼을 누르면 오늘 날짜(${formatFullKoreanDate(getTodayIsoString())})로 완료 기록이 저장됩니다.</div>`;
      completeLessonBtn.disabled = false;
      completeLessonBtn.textContent = `🎉 ${data.day}일차 학습 완료하기 (+10⭐)`;
      completionMessage.textContent =
        "완료 버튼을 누르면 오늘 완료 날짜가 기록되고 다음 학습으로 이동합니다.";
    } else {
      const reasons = [];
      if (missingListen.length > 0) {
        reasons.push(
          `🔊 아직 끝까지 듣지 않은 문장 (${missingListen.length}개): <b>${missingListen.join(", ")}</b>`
        );
      }
      if (missingQuiz.length > 0) {
        reasons.push(
          `🧩 아직 맞히지 않은 블록 퀴즈 (${missingQuiz.length}개): <b>${missingQuiz.join(", ")}</b>`
        );
      }
      completionReqs.innerHTML =
        `<div class="req-missing-box"><div>⚠️ <b>아직 완료 버튼을 누를 수 없어요:</b></div>` +
        `<div style="margin-top:6px;line-height:1.6;">${reasons.join("<br>")}</div></div>`;
      completeLessonBtn.disabled = true;
      completeLessonBtn.textContent =
        "남은 문장 듣기와 퀴즈를 먼저 완료해 주세요";
      completionMessage.textContent = "";
    }
  }

  completeLessonBtn.onclick = () => {
    const day = currentLessonIndex + 1;
    const data = getLessonData(day);
    const record = getLessonRecord(day);

    if (
      record.listened.length < data.sentences.length ||
      record.solved.length < data.sentences.length
    ) {
      updateCompletionArea(data, record);
      return;
    }

    const todayIso = getTodayIsoString();
    if (!isDayCompleted(day)) {
      progress.completedDays.push(day);
      progress.completedDays.sort((a, b) => a - b);
      progress.completedDates[day] = todayIso;
      addStars(10);
      if (typeof addPetExp === "function") {
        addPetExp(15, `🎊 ${day}일차 학습 완료! 별 10개와 펫 경험치 +15 EXP를 획득했어요!`);
      }
      saveProgress();
    } else if (!progress.completedDates[day]) {
      progress.completedDates[day] = todayIso;
      saveProgress();
    }

    playEffect("complete");
    showConfetti();
    createDayMenu();
    updateCompletionArea(data, record);
    updateNavigationButtons();

    if (completedDateBadge) {
      completedDateBadge.style.display = "inline-flex";
      completedDateBadge.textContent = `🗓️ ${formatShortDate(todayIso)} 완료 ✏️`;
    }

    statusEl.textContent = `🎊 축하합니다! ${day}일차 학습 완료 (${formatFullKoreanDate(todayIso)})! 잠시 후 다음 학습으로 이동합니다...`;

    setTimeout(() => {
      if (day === TOTAL_DAYS) {
        if (courseData.nextCourseUrl) {
          window.location.href = courseData.nextCourseUrl;
        } else {
          statusEl.textContent =
            "🏆 2개월차 30일 학습까지 모두 완료했습니다! 정말 대단해요!";
          lessonCard.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else {
        currentLessonIndex = day;
        displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
        startLessonFlow(true);
      }
    }, 1800);
  };

  // === Previous / Next Navigation ===
  function updateNavigationButtons() {
    prevBtn.disabled = currentLessonIndex === 0;
    const nextDay = currentLessonIndex + 2;
    nextBtn.disabled = nextDay > TOTAL_DAYS || !isDayUnlocked(nextDay);
  }

  prevBtn.onclick = () => {
    if (currentLessonIndex > 0) {
      currentLessonIndex--;
      displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
      startLessonFlow(true);
    }
  };

  nextBtn.onclick = () => {
    const nextDay = currentLessonIndex + 2;
    if (nextDay <= TOTAL_DAYS && isDayUnlocked(nextDay)) {
      currentLessonIndex++;
      displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
      startLessonFlow(true);
    }
  };


  // === Pet Raising & Star Shop Gamification System ===
  const PET_STATE_KEY = "english-pattern-pet-game-v1";
  let currentShopTab = "snacks";
  let quizCombo = 0;

  const PET_STAGES = [
    { level: 1, minExp: 0, title: "1단계 · 신비한 알", emoji: "🥚", quotes: ["따뜻하게 품어 주세요!", "영어 문장을 들으면 알이 꿈틀거려요!", "오늘 어떤 친구가 태어날까요?"] },
    { level: 2, minExp: 30, title: "2단계 · 아기 별빛용", emoji: "🐣", quotes: ["삐약! 영어 소리가 정말 좋아요!", "간식을 주면 쑥쑥 자라요!", "오늘도 같이 패턴 연습해요!"] },
    { level: 3, minExp: 80, title: "3단계 · 날개 단 푸른용", emoji: "🦕", quotes: ["이제 작은 날개로 날 수 있어요!", "퀴즈를 맞히면 힘이 솟아나요!", "멋진 모자를 씌워 주세요!"] },
    { level: 4, minExp: 160, title: "4단계 · 불꽃 수호용", emoji: "🦖", quotes: ["크아앙! 어려운 문장도 문제없어요!", "우리 방이 점점 멋져지고 있어요!", "오늘도 별을 모아 볼까요?"] },
    { level: 5, minExp: 260, title: "5단계 · 전설의 드래곤", emoji: "🐉", quotes: ["전설의 영어 파트너가 되었어요!", "당신은 최고의 영어 마스터예요!", "우주 끝까지 함께 날아가요!"] },
    { level: 6, minExp: 400, title: "6단계 · 은하수 황금신룡", emoji: "🐲", quotes: ["우주 최강의 패턴 마스터 드래곤!", "매일 꾸준히 공부한 기적이에요!", "영원히 함께 영어 모험을 떠나요!"] }
  ];

  const PET_COLORS = [
    { id: "default", name: "기본 컬러", filter: "none" },
    { id: "pink", name: "벚꽃 핑크", filter: "hue-rotate(300deg) saturate(1.3)" },
    { id: "emerald", name: "에메랄드", filter: "hue-rotate(90deg) saturate(1.2)" },
    { id: "gold", name: "황금빛", filter: "hue-rotate(35deg) saturate(1.6) brightness(1.08)" },
    { id: "violet", name: "오로라 퍼플", filter: "hue-rotate(220deg) saturate(1.35)" },
    { id: " ice", name: "아이스 블루", filter: "hue-rotate(165deg) saturate(1.25)" }
  ];

  const SHOP_CATALOG = {
    snacks: [
      { id: "snack_berry", name: "달콤 딸기", emoji: "🍓", cost: 2, exp: 8, desc: "친밀도/경험치 +8 EXP" },
      { id: "snack_milk", name: "튼튼 우유", emoji: "🥛", cost: 3, exp: 13, desc: "친밀도/경험치 +13 EXP" },
      { id: "snack_donut", name: "무지개 도넛", emoji: "🍩", cost: 4, exp: 18, desc: "친밀도/경험치 +18 EXP" },
      { id: "snack_pizza", name: "치즈 피자", emoji: "🍕", cost: 5, exp: 24, desc: "친밀도/경험치 +24 EXP" },
      { id: "snack_cake", name: "생일 케이크", emoji: "🎂", cost: 7, exp: 35, desc: "친밀도/경험치 +35 EXP" },
      { id: "snack_star", name: "별빛 사탕", emoji: "🍬", cost: 10, exp: 55, desc: "친밀도/경험치 +55 EXP" }
    ],
    accessories: [
      { id: "hat_ribbon", slot: "hat", name: "핑크 리본", emoji: "🎀", cost: 6, desc: "귀여운 머리 위 리본" },
      { id: "hat_cap", slot: "hat", name: "탐험가 모자", emoji: "🧢", cost: 8, desc: "씩씩한 영어 탐험가 모자" },
      { id: "hat_flower", slot: "hat", name: "봄꽃 화관", emoji: "🌺", cost: 10, desc: "향기로운 꽃 장식" },
      { id: "hat_magic", slot: "hat", name: "마법사 모자", emoji: "🎩", cost: 14, desc: "패턴 마법사의 멋진 모자" },
      { id: "hat_crown", slot: "hat", name: "황금 왕관", emoji: "👑", cost: 20, desc: "전설의 영어 왕관" },
      { id: "acc_glasses", slot: "acc", name: "멋쟁이 선글라스", emoji: "🕶️", cost: 9, desc: "쿨한 선글라스 소품" },
      { id: "acc_medal", slot: "acc", name: "챔피언 메달", emoji: "🥇", cost: 12, desc: "노력하는 챔피언 메달" },
      { id: "acc_wand", slot: "acc", name: "별빛 요술봉", emoji: "🪄", cost: 16, desc: "반짝이는 마법 요술봉" }
    ],
    decors: [
      { id: "dec_plant", name: "행운 화분", emoji: "🪴", cost: 5, desc: "방을 싱그럽게 꾸며요" },
      { id: "dec_balloon", name: "파티 풍선", emoji: "🎈", cost: 6, desc: "둥실둥실 빨간 풍선" },
      { id: "dec_teddy", name: "곰돌이 인형", emoji: "🧸", cost: 8, desc: "포근한 단짝 인형" },
      { id: "dec_books", name: "미니 책장", emoji: "📚", cost: 9, desc: "영어책이 가득한 책장" },
      { id: "dec_globe", name: "세계 지구본", emoji: "🌍", cost: 11, desc: "세계를 누비는 지구본" },
      { id: "dec_rainbow", name: "행운 무지개", emoji: "🌈", cost: 14, desc: "방 안에 뜨는 무지개" },
      { id: "dec_trophy", name: "황금 트로피", emoji: "🏆", cost: 18, desc: "빛나는 우승 트로피" },
      { id: "dec_rocket", name: "우주 로켓", emoji: "🚀", cost: 22, desc: "꿈을 향해 날아가는 로켓" }
    ],
    themes: [
      { id: "theme-meadow", name: "푸른 초원 방", emoji: "🌿", cost: 0, desc: "기본 제공 산들바람 초원" },
      { id: "theme-candy", name: "달콤 캔디 방", emoji: "🍭", cost: 10, desc: "달콤한 핑크빛 캔디룸" },
      { id: "theme-beach", name: "푸른 해변 방", emoji: "🏖️", cost: 14, desc: "시원한 파도 소리 해변" },
      { id: "theme-castle", name: "마법 성채 방", emoji: "🏰", cost: 18, desc: "신비로운 판타지 캐슬" },
      { id: "theme-space", name: "은하수 우주 방", emoji: "🌌", cost: 24, desc: "별이 쏟아지는 우주 공간" }
    ]
  };

  function loadPetState() {
    const def = {
      name: "별빛용",
      exp: 0,
      feedCount: 0,
      colorIndex: 0,
      ownedItems: ["theme-meadow"],
      equippedHat: null,
      equippedAcc: null,
      activeDecors: [],
      roomTheme: "theme-meadow",
      lastDailyGiftDate: null,
      shopOpen: false
    };
    try {
      const raw = JSON.parse(localStorage.getItem(PET_STATE_KEY) || "null");
      if (!raw || typeof raw !== "object") return def;
      return {
        ...def,
        ...raw,
        ownedItems: Array.isArray(raw.ownedItems)
          ? [...new Set(["theme-meadow", ...raw.ownedItems])]
          : ["theme-meadow"],
        activeDecors: Array.isArray(raw.activeDecors) ? raw.activeDecors : []
      };
    } catch (e) {
      return def;
    }
  }

  let petState = loadPetState();

  function savePetState() {
    localStorage.setItem(PET_STATE_KEY, JSON.stringify(petState));
  }

  function SpendStars(cost) {
    if (userStars < cost) return false;
    userStars -= cost;
    localStorage.setItem(STARS_KEY, String(userStars));
    updateScoreboard();
    return true;
  }

  function getPetStageInfo(exp) {
    let current = PET_STAGES[0];
    let next = PET_STAGES[1] || null;
    for (let i = 0; i < PET_STAGES.length; i++) {
      if (exp >= PET_STAGES[i].minExp) {
        current = PET_STAGES[i];
        next = PET_STAGES[i + 1] || null;
      }
    }
    return { current, next };
  }

  function addPetExp(amount, customMsg) {
    const beforeStage = getPetStageInfo(petState.exp).current.level;
    petState.exp += amount;
    savePetState();
    const afterInfo = getPetStageInfo(petState.exp);

    if (afterInfo.current.level > beforeStage) {
      playEffect("complete");
      showConfetti();
      setPetSpeech(`🎊 우와! [${afterInfo.current.title}] 단계로 진화했어요!`);
    } else if (customMsg) {
      setPetSpeech(customMsg);
    }
    renderPetSystem();
  }

  function setPetSpeech(text) {
    const bubble = document.getElementById("pet-speech-bubble");
    if (bubble) {
      bubble.textContent = text;
      bubble.style.animation = "none";
      setTimeout(() => {
        bubble.style.animation = "popIn 0.35s ease";
      }, 10);
    }
  }

  function renderPetSystem() {
    const stageInfo = getPetStageInfo(petState.exp);
    const cur = stageInfo.current;
    const nxt = stageInfo.next;

    const stageTagEl = document.getElementById("pet-stage-tag");
    const nameBtnEl = document.getElementById("pet-name-btn");
    const roomStageEl = document.getElementById("pet-room-stage");
    const avatarEmojiEl = document.getElementById("pet-avatar-emoji");
    const hatOverlayEl = document.getElementById("pet-hat-overlay");
    const accOverlayEl = document.getElementById("pet-acc-overlay");
    const decorBarEl = document.getElementById("pet-decor-bar");
    const expTextEl = document.getElementById("pet-exp-text");
    const expSubEl = document.getElementById("pet-exp-sub");
    const expFillEl = document.getElementById("pet-exp-bar-fill");
    const dailyGiftBtn = document.getElementById("pet-daily-gift-btn");
    const shopPanel = document.getElementById("star-shop-panel");
    const toggleShopBtn = document.getElementById("toggle-shop-btn");
    const headerPetBtn = document.getElementById("header-pet-btn");

    if (stageTagEl) stageTagEl.textContent = cur.title;
    if (nameBtnEl) nameBtnEl.textContent = `🐾 ${petState.name} ✏️`;
    if (headerPetBtn) {
      headerPetBtn.innerHTML = `<span class="emoji-icon">${cur.emoji}</span> <span>내 펫·별상점</span>`;
    }

    if (roomStageEl) {
      roomStageEl.className = `pet-room-stage ${petState.roomTheme || "theme-meadow"}`;
    }

    const colorObj = PET_COLORS[petState.colorIndex % PET_COLORS.length] || PET_COLORS[0];
    if (avatarEmojiEl) {
      avatarEmojiEl.textContent = cur.emoji;
      avatarEmojiEl.style.filter = colorObj.filter;
    }

    if (hatOverlayEl) {
      const hatItem = SHOP_CATALOG.accessories.find((x) => x.id === petState.equippedHat);
      hatOverlayEl.textContent = hatItem ? hatItem.emoji : "";
    }
    if (accOverlayEl) {
      const accItem = SHOP_CATALOG.accessories.find((x) => x.id === petState.equippedAcc);
      accOverlayEl.textContent = accItem ? accItem.emoji : "";
    }

    if (decorBarEl) {
      decorBarEl.innerHTML = "";
      petState.activeDecors.forEach((decId) => {
        const dItem = SHOP_CATALOG.decors.find((x) => x.id === decId);
        if (dItem) {
          const span = document.createElement("span");
          span.className = "pet-decor-item";
          span.title = dItem.name;
          span.textContent = dItem.emoji;
          decorBarEl.appendChild(span);
        }
      });
    }

    if (nxt) {
      const spanExp = nxt.minExp - cur.minExp;
      const gained = petState.exp - cur.minExp;
      const pct = Math.min(100, Math.max(0, Math.round((gained / spanExp) * 100)));
      if (expTextEl) expTextEl.textContent = `성장 경험치: ${petState.exp} EXP (다음 진화까지 ${nxt.minExp - petState.exp} EXP)`;
      if (expSubEl) expSubEl.textContent = `${pct}%`;
      if (expFillEl) expFillEl.style.width = `${pct}%`;
    } else {
      if (expTextEl) expTextEl.textContent = `🌟 최고 단계 달성! 총 ${petState.exp} EXP`;
      if (expSubEl) expSubEl.textContent = `MAX`;
      if (expFillEl) expFillEl.style.width = `100%`;
    }

    const todayIso = getTodayIsoString();
    if (dailyGiftBtn) {
      if (petState.lastDailyGiftDate === todayIso) {
        dailyGiftBtn.textContent = "🎁 오늘 출석선물 완료";
        dailyGiftBtn.classList.remove("reward-ready");
        dailyGiftBtn.disabled = true;
      } else {
        dailyGiftBtn.textContent = "🎁 오늘 출석 별받기 (+3⭐)";
        dailyGiftBtn.classList.add("reward-ready");
        dailyGiftBtn.disabled = false;
      }
    }

    if (shopPanel && toggleShopBtn) {
      shopPanel.style.display = petState.shopOpen ? "block" : "none";
      toggleShopBtn.textContent = petState.shopOpen ? "🛍️ 상점 닫기 ▲" : "🛍️ 별 상점 열기 ▼";
    }

    renderShopItems();
  }

  function renderShopItems() {
    const grid = document.getElementById("shop-items-grid");
    if (!grid) return;
    grid.innerHTML = "";

    document.querySelectorAll(".shop-tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === currentShopTab);
    });

    const items = SHOP_CATALOG[currentShopTab] || [];
    items.forEach((item) => {
      const card = document.createElement("div");
      card.className = "shop-item-card";

      if (currentShopTab === "snacks") {
        const canAfford = userStars >= item.cost;
        card.innerHTML = `
          <div class="shop-item-emoji">${item.emoji}</div>
          <p class="shop-item-name"><strong>${item.name}</strong></p>
          <p class="shop-item-desc">${item.desc}</p>
          <button type="button" class="shop-buy-btn" ${canAfford ? "" : "disabled"}>
            ⭐ ${item.cost}개로 먹이기
          </button>
        `;
        const btn = card.querySelector("button");
        btn.onclick = () => {
          if (!SpendStars(item.cost)) return;
          petState.feedCount = (petState.feedCount || 0) + 1;
          playEffect("correct");
          addPetExp(item.exp, `냠냠! ${item.emoji} ${item.name} 정말 맛있어요! (+${item.exp} EXP)`);
        };
      } else if (currentShopTab === "accessories") {
        const owned = petState.ownedItems.includes(item.id);
        const isEquipped =
          (item.slot === "hat" && petState.equippedHat === item.id) ||
          (item.slot === "acc" && petState.equippedAcc === item.id);

        if (isEquipped) card.classList.add("equipped");
        else if (owned) card.classList.add("owned");

        let btnText = `⭐ ${item.cost}개 구매`;
        let btnClass = "shop-buy-btn";
        let disabled = !owned && userStars < item.cost;

        if (isEquipped) {
          btnText = "✔️ 장착 중 (해제)";
          btnClass = "shop-buy-btn equipped-mode";
          disabled = false;
        } else if (owned) {
          btnText = "착용하기";
          btnClass = "shop-buy-btn equip-mode";
          disabled = false;
        }

        card.innerHTML = `
          <div class="shop-item-emoji">${item.emoji}</div>
          <p class="shop-item-name"><strong>${item.name}</strong></p>
          <p class="shop-item-desc">${item.desc}</p>
          <button type="button" class="${btnClass}" ${disabled ? "disabled" : ""}>${btnText}</button>
        `;
        card.querySelector("button").onclick = () => {
          if (!owned) {
            if (!SpendStars(item.cost)) return;
            petState.ownedItems.push(item.id);
            playEffect("correct");
          }
          if (item.slot === "hat") {
            petState.equippedHat = petState.equippedHat === item.id ? null : item.id;
          } else {
            petState.equippedAcc = petState.equippedAcc === item.id ? null : item.id;
          }
          savePetState();
          setPetSpeech(`짠! ${item.emoji} ${item.name} 어때요? 잘 어울리나요?`);
          renderPetSystem();
        };
      } else if (currentShopTab === "decors") {
        const owned = petState.ownedItems.includes(item.id);
        const placed = petState.activeDecors.includes(item.id);

        if (placed) card.classList.add("equipped");
        else if (owned) card.classList.add("owned");

        let btnText = `⭐ ${item.cost}개 구매`;
        let btnClass = "shop-buy-btn";
        let disabled = !owned && userStars < item.cost;

        if (placed) {
          btnText = "✔️ 배치됨 (보관)";
          btnClass = "shop-buy-btn equipped-mode";
          disabled = false;
        } else if (owned) {
          btnText = "방에 놓기";
          btnClass = "shop-buy-btn equip-mode";
          disabled = false;
        }

        card.innerHTML = `
          <div class="shop-item-emoji">${item.emoji}</div>
          <p class="shop-item-name"><strong>${item.name}</strong></p>
          <p class="shop-item-desc">${item.desc}</p>
          <button type="button" class="${btnClass}" ${disabled ? "disabled" : ""}>${btnText}</button>
        `;
        card.querySelector("button").onclick = () => {
          if (!owned) {
            if (!SpendStars(item.cost)) return;
            petState.ownedItems.push(item.id);
            playEffect("correct");
          }
          if (petState.activeDecors.includes(item.id)) {
            petState.activeDecors = petState.activeDecors.filter((x) => x !== item.id);
          } else {
            petState.activeDecors.push(item.id);
          }
          savePetState();
          setPetSpeech(`우와! ${item.emoji} ${item.name} 덕분에 방이 더 멋져졌어요!`);
          renderPetSystem();
        };
      } else if (currentShopTab === "themes") {
        const owned = petState.ownedItems.includes(item.id);
        const active = petState.roomTheme === item.id;

        if (active) card.classList.add("equipped");
        else if (owned) card.classList.add("owned");

        let btnText = item.cost === 0 ? "무료" : `⭐ ${item.cost}개 구매`;
        let btnClass = "shop-buy-btn";
        let disabled = !owned && userStars < item.cost;

        if (active) {
          btnText = "✔️ 적용 중";
          btnClass = "shop-buy-btn equipped-mode";
          disabled = true;
        } else if (owned) {
          btnText = "배경 적용하기";
          btnClass = "shop-buy-btn equip-mode";
          disabled = false;
        }

        card.innerHTML = `
          <div class="shop-item-emoji">${item.emoji}</div>
          <p class="shop-item-name"><strong>${item.name}</strong></p>
          <p class="shop-item-desc">${item.desc}</p>
          <button type="button" class="${btnClass}" ${disabled ? "disabled" : ""}>${btnText}</button>
        `;
        card.querySelector("button").onclick = () => {
          if (!owned) {
            if (!SpendStars(item.cost)) return;
            petState.ownedItems.push(item.id);
            playEffect("correct");
          }
          petState.roomTheme = item.id;
          savePetState();
          setPetSpeech(`이야! ${item.emoji} ${item.name} 테마로 방 분위기가 바뀌었어요!`);
          renderPetSystem();
        };
      }

      grid.appendChild(card);
    });
  }

  function setupPetEvents() {
    const avatarWrap = document.getElementById("pet-avatar-wrap");
    const nameBtn = document.getElementById("pet-name-btn");
    const dailyGiftBtn = document.getElementById("pet-daily-gift-btn");
    const toggleShopBtn = document.getElementById("toggle-shop-btn");
    const colorBtn = document.getElementById("pet-color-btn");
    const headerPetBtn = document.getElementById("header-pet-btn");
    const petZoneCard = document.getElementById("pet-zone-card");

    if (headerPetBtn && petZoneCard) {
      headerPetBtn.onclick = () => {
        petState.shopOpen = true;
        savePetState();
        renderPetSystem();
        petZoneCard.scrollIntoView({ behavior: "smooth", block: "start" });
      };
    }

    if (avatarWrap) {
      avatarWrap.onclick = () => {
        const curStage = getPetStageInfo(petState.exp).current;
        const randomQuote = curStage.quotes[Math.floor(Math.random() * curStage.quotes.length)];
        playEffect("correct");
        setPetSpeech(`💕 "${randomQuote}" (쓰담쓰담 +1 EXP)`);
        addPetExp(1);
      };
    }

    if (nameBtn) {
      nameBtn.onclick = () => {
        const nextName = window.prompt("펫의 새 이름을 지어 주세요 (2~10자):", petState.name);
        if (nextName && nextName.trim()) {
          petState.name = nextName.trim().slice(0, 12);
          savePetState();
          setPetSpeech(`좋아요! 이제 내 이름은 '${petState.name}'이에요!`);
          renderPetSystem();
        }
      };
    }

    if (dailyGiftBtn) {
      dailyGiftBtn.onclick = () => {
        const todayIso = getTodayIsoString();
        if (petState.lastDailyGiftDate === todayIso) return;
        petState.lastDailyGiftDate = todayIso;
        savePetState();
        addStars(3);
        addPetExp(5, "🎁 오늘의 출석 선물로 ⭐ 3개와 +5 EXP를 받았어요!");
        playEffect("complete");
        renderPetSystem();
      };
    }

    if (toggleShopBtn) {
      toggleShopBtn.onclick = () => {
        petState.shopOpen = !petState.shopOpen;
        savePetState();
        renderPetSystem();
      };
    }

    if (colorBtn) {
      colorBtn.onclick = () => {
        if (userStars < 2) {
          setPetSpeech("🎨 신비한 색깔 물약은 ⭐ 2개가 필요해요! 문장을 연습해 별을 모아 보세요.");
          playEffect("wrong");
          return;
        }
        SpendStars(2);
        petState.colorIndex = ((petState.colorIndex || 0) + 1) % PET_COLORS.length;
        const cName = PET_COLORS[petState.colorIndex].name;
        savePetState();
        playEffect("correct");
        setPetSpeech(`✨ 반짝! [${cName}] 색깔로 변신했어요!`);
        renderPetSystem();
      };
    }

    document.querySelectorAll(".shop-tab-btn").forEach((btn) => {
      btn.onclick = () => {
        currentShopTab = btn.dataset.tab || "snacks";
        renderShopItems();
      };
    });
  }

  function initApp() {
    updateScoreboard();
    setupPetEvents();
    renderPetSystem();
    currentLessonIndex = getStartingLessonIndex();
    displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
    startLessonFlow(false);
  }

  try {
    initApp();
  } catch (err) {
    console.error("초기화 중 오류 복구 실행:", err);
    try {
      const backupCompleted =
        progress && Array.isArray(progress.completedDays)
          ? progress.completedDays
          : [];
      const backupDates =
        progress && progress.completedDates ? progress.completedDates : {};
      progress = createDefaultProgress();
      progress.completedDays = backupCompleted;
      progress.completedDates = backupDates;
      currentLessonIndex = getStartingLessonIndex();
      displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
      currentSentenceIndex = 0;
      saveProgress();
      initApp();
    } catch (err2) {
      console.error("복구 실패:", err2);
    }
  }
})();
