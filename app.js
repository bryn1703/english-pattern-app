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
  const PET_STATE_KEY = "english-pattern-pet-game-v1";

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
  const writingStatEl = document.getElementById("writing-stat");
  const dailyProgressBar = document.getElementById("daily-progress-bar");
  const dailyProgressText = document.getElementById("daily-progress-text");

  const mainEmoji = document.getElementById("main-emoji");
  const mainSentence = document.getElementById("main-sentence");
  const mainMeaning = document.getElementById("main-meaning");
  const sentenceChoices = document.getElementById("sentence-choices");

  const listenBtn = document.getElementById("listen-button");
  const statusEl = document.getElementById("status");
  const quizSentencePills = document.getElementById("quiz-sentence-pills");
  const quizKoreanPrompt = document.getElementById("quiz-korean-prompt");
  const answerZone = document.getElementById("answer-zone");
  const wordBank = document.getElementById("word-bank");
  const toggleAnswerBtn = document.getElementById("toggle-answer-button");
  const resetQuizBtn = document.getElementById("reset-quiz-button");
  const checkAnswerBtn = document.getElementById("check-answer-button");
  const quizFeedback = document.getElementById("quiz-feedback");

  // Writing DOM Elements
  const writingPatternText = document.getElementById("writing-pattern-text");
  const writingExampleText = document.getElementById("writing-example-text");
  const writingInput = document.getElementById("writing-input");
  const checkWritingBtn = document.getElementById("check-writing-btn");
  const listenWritingBtn = document.getElementById("listen-writing-btn");
  const grammarFeedbackBox = document.getElementById("grammar-feedback-box");
  const savedWritingList = document.getElementById("saved-writing-list");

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
  let currentStep = 1; // 1: 듣기, 2: 퀴즈, 3: 라이팅, 4: 완료

  let isReviewMode = false;
  let reviewSentences = [];
  let currentReviewIndex = 0;

  let shuffledBlocks = [];
  let selectedBlockIds = [];
  let answerHidden = false;
  let quizCombo = 0;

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
          solved: normalizeIndices(rec.solved),
          writings: Array.isArray(rec.writings)
            ? rec.writings.filter((s) => typeof s === "string" && s.trim())
            : []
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
      progress.lessons[day] = { listened: [], solved: [], writings: [] };
    }
    if (!Array.isArray(progress.lessons[day].listened)) {
      progress.lessons[day].listened = [];
    }
    if (!Array.isArray(progress.lessons[day].solved)) {
      progress.lessons[day].solved = [];
    }
    if (!Array.isArray(progress.lessons[day].writings)) {
      progress.lessons[day].writings = [];
    }
    return progress.lessons[day];
  }

  function getMonth2CompletedCount() {
    try {
      const m2 = JSON.parse(
        localStorage.getItem("english-pattern-month2-progress-v4") || "null"
      );
      if (m2 && Array.isArray(m2.completedDays)) {
        return m2.completedDays.length;
      }
    } catch (e) {}
    return 0;
  }

  function isCharacterSwitchUnlocked() {
    if (
      courseId === "month3" ||
      courseId === "month4" ||
      courseId === "month5" ||
      courseId === "month6"
    ) {
      return true;
    }
    return getMonth2CompletedCount() >= 30;
  }

  // === Gamification (Stars, Level Badge, Sound, Confetti) ===
  function getLevelTitle(stars) {
    if (stars >= 220) return "🏆 문법 그랜드마스터";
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
      try {
        renderShopItems();
      } catch (e) {}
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
      } else if (type === "tap") {
        tone(620, 0, 0.09, 0.05);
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
    if (s.includes("orange") || s.includes("lemon")) return "🍊";
    if (s.includes("juice")) return "🧃";
    if (s.includes("water")) return "💧";
    if (s.includes("milk")) return "🥛";
    if (s.includes("cookie") || s.includes("cake") || s.includes("candy")) return "🍪";
    if (s.includes("lunch") || s.includes("dinner") || s.includes("breakfast") || s.includes("food") || s.includes("eat") || s.includes("ate")) return "🍽️";
    if (s.includes("cat") || s.includes("lion") || s.includes("cheetah")) return "🐱";
    if (s.includes("dog") || s.includes("puppy")) return "🐶";
    if (s.includes("bird") || s.includes("giraffe") || s.includes("mouse") || s.includes("zoo")) return "🐾";
    if (s.includes("spider")) return "🕷️";
    if (s.includes("soccer")) return "⚽";
    if (s.includes("baseball")) return "⚾";
    if (s.includes("sport") || s.includes("win") || s.includes("won")) return "🏅";
    if (s.includes("swim") || s.includes("swam") || s.includes("pool") || s.includes("beach")) return "🏊";
    if (s.includes("bike")) return "🚲";
    if (s.includes("run") || s.includes("ran") || s.includes("fast")) return "🏃";
    if (s.includes("draw") || s.includes("picture") || s.includes("paint")) return "🎨";
    if (s.includes("dance")) return "💃";
    if (s.includes("sing") || s.includes("sang") || s.includes("music") || s.includes("song") || s.includes("piano")) return "🎵";
    if (s.includes("movie") || s.includes("cartoon") || s.includes("tv")) return "🎬";
    if (s.includes("game") || s.includes("puzzle")) return "🎮";
    if (s.includes("cook") || s.includes("bake")) return "👩‍🍳";
    if (s.includes("clean")) return "🧹";
    if (s.includes("book") || s.includes("read") || s.includes("library") || s.includes("study")) return "📚";
    if (s.includes("pencil") || s.includes("notebook") || s.includes("write") || s.includes("wrote")) return "✏️";
    if (s.includes("backpack") || s.includes("bag") || s.includes("box")) return "🎒";
    if (s.includes("shoe") || s.includes("coat") || s.includes("dress")) return "👟";
    if (s.includes("park") || s.includes("outside") || s.includes("walk") || s.includes("mountain")) return "🌳";
    if (s.includes("school") || s.includes("class") || s.includes("english") || s.includes("math")) return "🏫";
    if (s.includes("home") || s.includes("room") || s.includes("bed") || s.includes("window")) return "🏠";
    if (s.includes("camp") || s.includes("museum") || s.includes("bus") || s.includes("car")) return "⛺";
    if (s.includes("rain") || s.includes("storm") || s.includes("umbrella")) return "🌧️";
    if (s.includes("snow") || s.includes("winter") || s.includes("cold")) return "⛄";
    if (s.includes("summer") || s.includes("sunny") || s.includes("hot")) return "☀️";
    if (s.includes("spring") || s.includes("flower") || s.includes("rose")) return "🌸";
    if (s.includes("birthday") || s.includes("present") || s.includes("gift") || s.includes("party")) return "🎁";
    if (s.includes("friend") || s.includes("together") || s.includes("play")) return "🤝";
    if (s.includes("sleep") || s.includes("tired") || s.includes("rest")) return "😴";
    if (s.includes("happy") || s.includes("smile") || s.includes("laugh") || s.includes("proud")) return "😊";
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

  // === Stepper Wizard Control (4 Compact Steps) ===
  function setActiveStep(stepNum, shouldScroll = false) {
    currentStep = Math.max(1, Math.min(4, stepNum));
    document.querySelectorAll(".step-panel").forEach((panel) => {
      const pStep = parseInt(panel.dataset.step, 10);
      panel.classList.toggle("hidden", pStep !== currentStep);
    });
    document.querySelectorAll(".step-tab-btn").forEach((btn) => {
      const bStep = parseInt(btn.dataset.step, 10);
      btn.classList.toggle("active", bStep === currentStep);
    });
    if (shouldScroll && lessonCard) {
      lessonCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function setupStepperEvents() {
    document.querySelectorAll(".step-tab-btn").forEach((btn) => {
      btn.onclick = () => {
        const target = parseInt(btn.dataset.step, 10);
        if (!Number.isNaN(target)) setActiveStep(target, false);
      };
    });
    document.querySelectorAll("[data-goto-step]").forEach((btn) => {
      btn.onclick = () => {
        const target = parseInt(btn.dataset.gotoStep, 10);
        if (!Number.isNaN(target)) setActiveStep(target, true);
      };
    });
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

      const lessonObj = allLessons.find((l) => l.day === day);
      const shortTopic = (lessonObj && lessonObj.shortTopic) ? lessonObj.shortTopic : (lessonObj ? lessonObj.title.slice(0, 8) : "");
      const compactState = completed
        ? `✅ ${savedDate ? formatShortDate(savedDate) : "완료"}`
        : day === nextIncompleteDay
        ? "🔥 오늘"
        : "🔒 대기";

      btn.innerHTML = `
        <span class="day-num">${day}일차</span>
        <span class="day-topic">${shortTopic}</span>
        <span class="day-state">${compactState}</span>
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

    renderTodayTopicBanner();
    renderCompletedSummary();
  }

  function renderTodayTopicBanner() {
    const bannerTextEl = document.getElementById('today-topic-text');
    const bannerFocusEl = document.getElementById('today-topic-focus');
    if (!bannerTextEl || !bannerFocusEl) return;
    const curDay = currentLessonIndex + 1;
    const data = getLessonData(curDay);
    bannerTextEl.textContent = `${data.day}일차 · ${data.title}`;
    bannerFocusEl.textContent = `핵심: ${data.focus}`;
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

  if (completedDateBadge) {
    completedDateBadge.onclick = () => {
      const day = currentLessonIndex + 1;
      if (!isDayCompleted(day)) return;
      const currentIso = progress.completedDates[day] || getTodayIsoString();
      const input = window.prompt(
        `${day}일차 완료 날짜를 입력해 주세요 (예: 2026-12-04):`,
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
        "심화 난이도를 선택하면 시제 변형, 질문·부정문, 긴 문장이 함께 나옵니다. 4~7일차 동안 유지됩니다.";
      basicBtn.textContent = "아니요, 현재 난이도 유지";
      advBtn.textContent = "네, 심화 난이도로 학습 🔥";
    } else {
      const prevDiff = progress.difficulty.days4to7 || "basic";
      if (prevDiff === "advanced") {
        titleEl.textContent = "🌟 8일차부터도 지금 레벨의 문제를 계속 풀까요?";
        descEl.textContent =
          "심화 난이도를 유지하면 더 길고 자연스러운 확장 문장을 계속 연습합니다.";
        basicBtn.textContent = "기본 난이도로 낮추기";
        advBtn.textContent = "네, 지금 심화 레벨 유지 🔥";
      } else {
        titleEl.textContent = "🌟 8일차부터는 더 복잡한 문장에 도전해 볼까요?";
        descEl.textContent =
          "심화 난이도로 바꾸면 긴 문장과 다양한 시제·의문사가 들어간 표현을 연습할 수 있어요.";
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

  // === Review Mode ===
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
        "👏 어제 문장 복습을 마쳤어요! 이제 1단계 듣기 연습부터 시작해 볼까요?";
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
    answerHidden = day >= 27;

    setActiveStep(1, false);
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
    renderQuizSentencePills(data, record);
    if (rebuildQuiz) {
      createQuiz(currentSentence);
    }
    renderWritingSection(data, record);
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
    const writingCount = (record.writings || []).length;
    const writingDone = writingCount >= 1 ? 1 : 0;

    const totalCompleted = listenedCount + solvedCount + writingDone;
    const maxTotal = totalSentences * 2 + 1;
    const pct = Math.min(100, Math.round((totalCompleted / maxTotal) * 100));

    if (listenStatEl) {
      listenStatEl.textContent = `🔊 듣기: ${listenedCount}/${totalSentences}`;
      listenStatEl.classList.toggle("done", listenedCount === totalSentences);
    }
    if (quizStatEl) {
      quizStatEl.textContent = `🧩 퀴즈: ${solvedCount}/${totalSentences}`;
      quizStatEl.classList.toggle("done", solvedCount === totalSentences);
    }
    if (writingStatEl) {
      writingStatEl.textContent = `✍️ 라이팅: ${writingDone}/1`;
      writingStatEl.classList.toggle("done", writingDone === 1);
    }
    if (dailyProgressBar) dailyProgressBar.style.width = pct + "%";
    if (dailyProgressText) {
      dailyProgressText.textContent = `달성률 ${pct}% (${totalCompleted}/${maxTotal})`;
    }

    // Update stepper tab statuses
    const s1 = document.getElementById("step-status-1");
    const s2 = document.getElementById("step-status-2");
    const s3 = document.getElementById("step-status-3");
    const s4 = document.getElementById("step-status-4");
    const tab1 = document.querySelector('.step-tab-btn[data-step="1"]');
    const tab2 = document.querySelector('.step-tab-btn[data-step="2"]');
    const tab3 = document.querySelector('.step-tab-btn[data-step="3"]');
    const tab4 = document.querySelector('.step-tab-btn[data-step="4"]');

    if (s1) s1.textContent = `${listenedCount}/${totalSentences}`;
    if (s2) s2.textContent = `${solvedCount}/${totalSentences}`;
    if (s3) s3.textContent = writingDone ? "완료 ✅" : "0/1";
    if (s4) s4.textContent = isDayCompleted(data.day) ? "완료 ⭐" : `${pct}%`;

    if (tab1) tab1.classList.toggle("step-done", listenedCount === totalSentences);
    if (tab2) tab2.classList.toggle("step-done", solvedCount === totalSentences);
    if (tab3) tab3.classList.toggle("step-done", writingDone === 1);
    if (tab4) tab4.classList.toggle("step-done", isDayCompleted(data.day));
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
        answerHidden = currentDay >= 27;
        statusEl.textContent = `${idx + 1}번 문장을 선택했어요.`;
        renderFullLesson(true);
      };
      sentenceChoices.appendChild(btn);
    });
  }

  function renderQuizSentencePills(data, record) {
    if (!quizSentencePills) return;
    quizSentencePills.innerHTML = "";
    data.sentences.forEach((sen, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-pill-btn";
      const solved = record.solved.includes(idx);
      if (idx === currentSentenceIndex) btn.classList.add("active");
      if (solved) btn.classList.add("solved");
      btn.textContent = solved ? `${idx + 1}번 ✅` : `${idx + 1}번`;
      btn.onclick = () => {
        currentSentenceIndex = idx;
        renderFullLesson(true);
      };
      quizSentencePills.appendChild(btn);
    });
  }

  // === Audio (Step 1) ===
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
        addPetExp(2, "🔊 영어 문장을 들어서 펫이 +2 EXP 자랐어요!");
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
    u.rate = 0.76;
    u.onstart = () => {
      statusEl.textContent = "🔊 영어 문장을 끝까지 듣고 있어요...";
    };
    u.onend = () => {
      statusEl.textContent = "✔️ 끝까지 듣기 완료! 이제 큰 소리로 따라 말해 보세요.";
      if (!record.listened.includes(currentSentenceIndex)) {
        record.listened.push(currentSentenceIndex);
        addStars(1);
        addPetExp(2, "🔊 영어 문장을 끝까지 들어서 펫이 +2 EXP 자랐어요!");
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

  // === Quiz Logic (Step 2) ===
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
    if (words.includes("can")) d.push("can't", "do");
    if (words.includes("may")) d.push("can", "do");
    if (words.includes("will")) d.push("won't", "did");
    if (words.includes("am")) d.push("is", "are");
    if (words.includes("is")) d.push("am", "are");
    if (words.includes("are")) d.push("is", "am");
    if (words.includes("was")) d.push("were", "is");
    if (words.includes("were")) d.push("was", "are");
    if (words.includes("than")) d.push("then");
    if (words.includes("because")) d.push("but", "and");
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

    const uniqueD = [...new Set([...customD, ...autoD])].filter(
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
      quizCombo += 1;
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
        addPetExp(4, `🧩 퀴즈 정답! 펫이 신나서 춤을 춰요! (+4 EXP)`);
        saveProgress();
        quizFeedback.textContent =
          comboBonus > 0
            ? `🎉 정답입니다! ${quizCombo}연속 콤보 보너스까지 (+3⭐)!`
            : "🎉 정답입니다! 영어 블록을 정확하게 조립했어요! (+2⭐)";
      } else {
        quizFeedback.textContent = "🎉 정답입니다! 정말 잘했어요!";
      }
      quizFeedback.className = "quiz-feedback correct";
      playEffect("correct");
      updateProgressUI(data, record);
      createSentenceButtons(data, record);
      renderQuizSentencePills(data, record);
      updateCompletionArea(data, record);
    } else {
      quizCombo = 0;
      const comboEl = document.getElementById("combo-pill");
      if (comboEl) comboEl.style.display = "none";
      quizFeedback.textContent =
        "아직 문장이 정확하지 않아요. 주어와 동사·시제·어순을 다시 확인해 볼까요? 🤔";
      quizFeedback.className = "quiz-feedback incorrect";
      playEffect("wrong");
    }
  };

  resetQuizBtn.onclick = () => {
    const data = getLessonData(currentLessonIndex + 1);
    createQuiz(data.sentences[currentSentenceIndex]);
  };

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

  // === Step 3: Writing & Rule-Based Grammar Checker ===
  function renderWritingSection(data, record) {
    if (writingPatternText) {
      writingPatternText.textContent = `오늘의 핵심 패턴: ${data.focus}`;
    }
    if (writingExampleText && data.sentences && data.sentences[0]) {
      writingExampleText.textContent = `예시: ${data.sentences[0].english} (${data.sentences[0].korean})`;
    }
    if (savedWritingList) {
      const list = record.writings || [];
      if (list.length === 0) {
        savedWritingList.innerHTML = `<p style="margin:6px 0 0;font-size:14.5px;color:#6B7280;">아직 등록된 내 문장이 없어요. 오늘 배운 패턴으로 1문장 이상 직접 써 보세요!</p>`;
      } else {
        savedWritingList.innerHTML = list
          .map(
            (sentence, idx) => `
          <div class="saved-writing-item">
            <span>✅ ${idx + 1}. ${escapeHtml(sentence)}</span>
            <button type="button" class="small-link-btn" data-speak-writing="${idx}">🔊 듣기</button>
          </div>`
          )
          .join("");
        savedWritingList.querySelectorAll("[data-speak-writing]").forEach((b) => {
          b.onclick = () => {
            const idx = parseInt(b.dataset.speakWriting, 10);
            speakEnglish(list[idx]);
          };
        });
      }
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function speakEnglish(text) {
    if (!text || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.78;
    window.speechSynthesis.speak(u);
  }

  function analyzeEnglishGrammar(rawInput, lessonData) {
    const text = (rawInput || "").trim().replace(/\s+/g, " ");
    const issues = [];
    const tips = [];

    if (!text) {
      return {
        valid: false,
        issues: ["영어 문장을 먼저 입력해 주세요!"],
        tips: []
      };
    }

    if (/[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(text)) {
      issues.push("한글이 섞여 있어요. 영어로 문장을 써 보세요!");
    }

    const wordsRaw = text.split(" ");
    const words = wordsRaw.map((w) => w.replace(/^[("'“]+|[.,?!)"'”]+$/g, ""));
    const lowerWords = words.map((w) => w.toLowerCase());

    if (words.length < 2) {
      issues.push("단어가 너무 적어요. '주어 + 동사'가 들어간 완전한 문장으로 써 보세요! (예: I can swim.)");
    }

    // 1. Capitalization check
    if (/^[a-z]/.test(text)) {
      issues.push(
        `문장의 첫 글자는 대문자로 시작해야 해요! ('${text[0]}...' → '${text[0].toUpperCase()}...')`
      );
    }

    // Standalone lowercase 'i'
    if (/(^|\s)i(\s|[.,?!]|$)/.test(text)) {
      issues.push("나를 뜻하는 'I'는 문장 어디에 있든 항상 대문자 'I'로 써야 해요!");
    }

    // 2. Ending punctuation & Question mark check
    const lastChar = text[text.length - 1];
    const questionStarters = [
      "do", "does", "did", "can", "may", "will", "would", "are", "is", "was", "were",
      "what", "where", "when", "who", "why", "how", "which"
    ];
    const startsLikeQuestion = questionStarters.includes(lowerWords[0]) &&
      !(lowerWords[0] === "what" && lowerWords[1] === "a");

    if (![".", "?", "!"].includes(lastChar)) {
      if (startsLikeQuestion) {
        issues.push("질문하는 문장이므로 끝에 물음표(?)를 붙여 주세요!");
      } else {
        issues.push("문장 끝에 마침표(.)나 느낌표(!)를 붙여 주세요!");
      }
    } else if (startsLikeQuestion && lastChar !== "?") {
      issues.push(`'${words[0]}'로 시작하는 질문 문장에는 마침표 대신 물음표(?)를 써야 해요!`);
    } else if (!startsLikeQuestion && lastChar === "?" && !lowerWords.includes("or")) {
      issues.push("질문 문장이 아닌 것 같아요. 평서문 끝에는 마침표(.)를 써 주세요!");
    }

    // 3. Irregular past tense typos & spelling mistakes
    const typoMap = {
      goed: "went (go의 불규칙 과거형)",
      eated: "ate (eat의 불규칙 과거형)",
      seed: "saw (see의 불규칙 과거형)",
      maked: "made (make의 불규칙 과거형)",
      buyed: "bought (buy의 불규칙 과거형)",
      comed: "came (come의 불규칙 과거형)",
      runned: "ran (run의 불규칙 과거형)",
      swimmed: "swam (swim의 불규칙 과거형)",
      drinked: "drank (drink의 불규칙 과거형)",
      writed: "wrote (write의 불규칙 과거형)",
      haved: "had (have의 불규칙 과거형)",
      readed: "read (read의 과거형은 모양이 같아요)",
      gived: "gave (give의 불규칙 과거형)",
      taked: "took (take의 불규칙 과거형)",
      singed: "sang (sing의 불규칙 과거형)",
      drawed: "drew (draw의 불규칙 과거형)",
      sleeped: "slept (sleep의 불규칙 과거형)",
      studyed: "studied (자음+y는 ied로 바꿔요)",
      tryed: "tried (자음+y는 ied로 바꿔요)",
      cryed: "cried (자음+y는 ied로 바꿔요)",
      stoped: "stopped (자음 p를 한 번 더 써요)",
      planed: "planned (자음 n을 한 번 더 써요)",
      makeing: "making (e를 빼고 -ing를 붙여요)",
      writeing: "writing (e를 빼고 -ing를 붙여요)",
      comeing: "coming (e를 빼고 -ing를 붙여요)",
      danceing: "dancing (e를 빼고 -ing를 붙여요)",
      smileing: "smiling (e를 빼고 -ing를 붙여요)",
      haveing: "having (e를 빼고 -ing를 붙여요)",
      swiming: "swimming (자음 m을 한 번 더 써요)",
      runing: "running (자음 n을 한 번 더 써요)",
      siting: "sitting (자음 t를 한 번 더 써요)",
      gooder: "better (good의 비교급은 불규칙이에요)",
      goodest: "best (good의 최상급은 불규칙이에요)",
      badder: "worse (bad의 비교급은 불규칙이에요)",
      baddest: "worst (bad의 최상급은 불규칙이에요)",
      biger: "bigger (자음 g를 한 번 더 써요)",
      bigest: "biggest (자음 g를 한 번 더 써요)",
      hoter: "hotter (자음 t를 한 번 더 써요)",
      hotest: "hottest (자음 t를 한 번 더 써요)",
      easyer: "easier (y를 i로 바꾸고 -er을 붙여요)",
      heavyer: "heavier (y를 i로 바꾸고 -er을 붙여요)",
      happyer: "happier (y를 i로 바꾸고 -er을 붙여요)",
      interestinger: "more interesting (긴 형용사는 앞에 more를 써요)",
      excitinger: "more exciting (긴 형용사는 앞에 more를 써요)",
      deliciouser: "more delicious (긴 형용사는 앞에 more를 써요)",
      beautifuler: "more beautiful (긴 형용사는 앞에 more를 써요)",
      difficulter: "more difficult (긴 형용사는 앞에 more를 써요)"
    };

    lowerWords.forEach((w) => {
      if (typoMap[w]) {
        issues.push(`'${w}'는 틀린 형태예요 → '${typoMap[w]}'로 고쳐 써 보세요!`);
      }
    });

    // 4. Subject-Verb Agreement & Be-verb matching
    const joinedLower = " " + lowerWords.join(" ") + " ";

    if (/\b(i)\s+(is|are|were)\b/.test(joinedLower)) {
      issues.push("주어가 'I'일 때 be동사는 'am'(과거는 'was')을 써야 해요!");
    }
    if (/\b(he|she|it)\s+(am|are|were)\b/.test(joinedLower)) {
      issues.push("주어가 'He / She / It'일 때 be동사는 'is'(과거는 'was')를 써야 해요!");
    }
    if (/\b(you|we|they)\s+(am|is|was)\b/.test(joinedLower)) {
      issues.push("주어가 'You / We / They'일 때 be동사는 'are'(과거는 'were')를 써야 해요!");
    }
    if (/\b(i|you|we|they)\s+(likes|wants|plays|reads|eats|goes|swims|draws|cooks|has|does|doesn't)\b/.test(joinedLower)) {
      issues.push("주어가 'I / You / We / They'일 때는 현재형 동사에 -s를 붙이지 않아요! (예: I like, They want)");
    }
    if (/(?:^|\s)(he|she|it)\s+(like|want|play|read|eat|go|swim|draw|cook|have|do|don't)\b/.test(joinedLower)) {
      // Make sure it's not after Does/Did/Can/May/Will/would
      if (!/^(does|did|can|may|will|would)\b/.test(lowerWords[0])) {
        issues.push("주어가 한 사람(He / She / It)일 때는 현재형 동사에 -s를 붙여야 해요! (예: She likes..., He wants..., She doesn't...)");
      }
    }

    // 5. Do / Does / Did & Modal Verbs + Base Verb rule
    if (/^(do)\s+(he|she|it)\b/.test(lowerWords.join(" "))) {
      issues.push("'He / She / It'에게 질문할 때는 'Do'가 아니라 'Does'를 써야 해요!");
    }
    if (/^(does)\s+(i|you|we|they)\b/.test(lowerWords.join(" "))) {
      issues.push("'I / You / We / They'에게 질문할 때는 'Does'가 아니라 'Do'를 써야 해요!");
    }

    const nonBaseAfterAux = /\b(do|does|did|don't|doesn't|didn't)\s+(?:you|i|he|she|we|they|it\s+)?(likes|liked|wants|wanted|played|went|ate|saw|made|bought|came|ran|swam|drank|wrote|studied|reading|playing|going|swimming)\b/;
    if (nonBaseAfterAux.test(joinedLower)) {
      issues.push("'do / does / did (또는 don't / doesn't / didn't)' 뒤에는 과거형이나 -s를 붙이지 않고 반드시 동사원형을 써야 해요! (예: Did you like..., She didn't go...)");
    }

    if (/\b(can|can't|cannot|may|will|won't|would)\s+to\b/.test(joinedLower)) {
      issues.push("조동사(can, may, will 등) 바로 뒤에는 'to'를 쓰지 않고 동사원형을 바로 써야 해요! (예: I can to swim ❌ → I can swim ⭕)");
    }
    if (/\b(can|can't|cannot|may|will|won't)\s+(?:you|i|he|she|we|they|it\s+)?(likes|liked|wants|wanted|plays|played|swims|swam|reads|goes|went|eats|ate|draws|cooks|helps|rains|snows|is|are|was|were|swimming|playing|reading)\b/.test(joinedLower)) {
      issues.push("조동사(can, may, will) 뒤에는 주어와 상관없이 항상 동사원형(be, swim, play 등)을 써야 해요!");
    }

    // 6. want + to + base verb & be going to
    if (/\b(want|wants|wanted)\s+(read|play|swim|draw|eat|go|make|cook|sing|dance|sleep|watch|buy|visit|study|run|walk)\b/.test(joinedLower)) {
      issues.push("'want' 뒤에 행동(동사)이 올 때는 중간에 'to'를 꼭 넣어야 해요! (예: I want to play.)");
    }
    if (/\bto\s+(reading|playing|swimming|drawing|eating|going|making|cooking|likes|wants|played|went|ate|visited|studied)\b/.test(joinedLower)) {
      issues.push("'to' 뒤에는 -ing나 -s, 과거형이 아니라 동사원형을 써야 해요! (예: want to read, going to play)");
    }
    if (/\b(i|he|she|we|they|you)\s+going\s+to\b/.test(joinedLower)) {
      issues.push("'be going to' 미래형은 주어 뒤에 be동사(am / is / are)가 꼭 필요해요! (예: I am going to read.)");
    }

    // 7. Present Continuous checks (missing be-verb before -ing, or be + base verb)
    if (/^(i|he|she|we|they|you)\s+(reading|playing|swimming|drawing|eating|cooking|studying|running|making|writing|singing|dancing|watching|sleeping|resting|wearing|smiling|drinking|cleaning|walking)\b/.test(lowerWords.join(" "))) {
      issues.push("현재진행형(~하고 있다)은 주어 뒤에 be동사(am / is / are)를 꼭 함께 써야 해요! (예: I am reading.)");
    }
    if (/\b(am|is|are|isn't|aren't)\s+(read|play|swim|draw|eat|cook|study|run|make|write|sing|dance|watch|sleep|rest|wear|smile|drink|clean|walk)\b/.test(joinedLower)) {
      issues.push("be동사(am / is / are) 뒤에 동작을 쓸 때는 동사에 '-ing'를 붙여 현재진행형으로 만들어야 해요! (예: I am playing.)");
    }

    // 8. Comparative / Superlative checks
    if (/\bmore\s+\w+er\b/.test(joinedLower)) {
      issues.push("이미 '-er'이 붙은 비교급 앞에는 'more'를 중복해서 쓰지 않아요! (예: more taller ❌ → taller ⭕)");
    }
    if (/\bmost\s+\w+est\b/.test(joinedLower)) {
      issues.push("이미 '-est'가 붙은 최상급 앞에는 'most'를 중복해서 쓰지 않아요! (예: most tallest ❌ → the tallest ⭕)");
    }
    if (/\b(\w+er|better|worse|more\s+\w+)\s+then\b/.test(joinedLower)) {
      issues.push("두 대상을 비교할 때는 'then(그때)'이 아니라 'than(~보다)'을 써야 해요!");
    }
    const superlativeMatch = joinedLower.match(/\b(tallest|biggest|fastest|smallest|longest|coldest|hottest|kindest|youngest|brightest|sweetest|funniest|cheapest|oldest|highest|best|worst)\b/);
    if (superlativeMatch && !/\b(the|my|your|his|her|our|their)\s+(most\s+)?(tallest|biggest|fastest|smallest|longest|coldest|hottest|kindest|youngest|brightest|sweetest|funniest|cheapest|oldest|highest|best|worst)\b/.test(joinedLower)) {
      issues.push(`최상급 '${superlativeMatch[1]}' 앞에는 보통 'the'를 함께 써요! (예: the ${superlativeMatch[1]})`);
    }

    // 9. Because clause completeness
    const becauseIdx = lowerWords.indexOf("because");
    if (becauseIdx !== -1 && lowerWords.length - becauseIdx <= 2) {
      issues.push("'because' 뒤에는 '주어 + 동사'가 들어간 완전한 이유 문장을 써 주세요! (예: because it is fun.)");
    }

    // 10. Yesterday + present tense gentle check
    if (/\b(yesterday|last\s+night|last\s+week)\b/.test(joinedLower)) {
      if (/\b(i|he|she|we|they|you)\s+(go|eat|see|play|study|make|buy|swim|run|drink|am|is|are)\b/.test(joinedLower) && !/\b(did|didn't)\b/.test(joinedLower)) {
        issues.push("'yesterday(어제)' 같은 과거 시간 표현이 있을 때는 동사도 과거형(went, played, was 등)으로 써야 해요!");
      }
    }

    // Check if today's focus keyword was used (as a friendly tip, not blocking if grammatically valid)
    const focusLower = (lessonData.focus || "").toLowerCase();
    if (focusLower.includes("because") && !lowerWords.includes("because")) {
      tips.push("💡 팁: 오늘의 핵심 표현인 'because'를 넣어서 이유까지 써 보면 더욱 좋아요!");
    } else if (focusLower.includes("can") && !lowerWords.some((w) => ["can", "can't", "cannot"].includes(w))) {
      tips.push("💡 팁: 오늘 배운 'can / can't'를 넣어서 문장을 만들어 보세요!");
    } else if (focusLower.includes("may") && !lowerWords.includes("may")) {
      tips.push("💡 팁: 오늘 배운 'may'를 넣어서 문장을 만들어 보세요!");
    } else if (focusLower.includes("will") && !lowerWords.some((w) => ["will", "won't"].includes(w)) && !focusLower.includes("going to")) {
      tips.push("💡 팁: 오늘 배운 'will / won't'를 사용해 문장을 만들어 보세요!");
    }

    return {
      valid: issues.length === 0,
      cleaned: text,
      issues,
      tips
    };
  }

  if (checkWritingBtn) {
    checkWritingBtn.onclick = () => {
      const data = getLessonData(currentLessonIndex + 1);
      const record = getLessonRecord(data.day);
      const raw = writingInput ? writingInput.value : "";
      const result = analyzeEnglishGrammar(raw, data);

      if (!grammarFeedbackBox) return;
      grammarFeedbackBox.classList.add("show");

      if (result.valid) {
        grammarFeedbackBox.classList.remove("error");
        grammarFeedbackBox.classList.add("ok");
        const isFirstWriting = record.writings.length === 0;
        if (!record.writings.includes(result.cleaned)) {
          record.writings.push(result.cleaned);
          saveProgress();
        }
        if (isFirstWriting) {
          addStars(3);
          addPetExp(6, "✍️ 멋진 영어 문장을 직접 썼어요! (+3⭐ / +6 EXP)");
        }
        playEffect("correct");
        const tipHtml =
          result.tips.length > 0
            ? `<div style="margin-top:6px;font-size:14.5px;color:#047857;">${result.tips.join("<br>")}</div>`
            : "";
        grammarFeedbackBox.innerHTML =
          `<strong>🎉 완벽해요! 문법적으로 자연스러운 영어 문장입니다! ${isFirstWriting ? "(+3⭐)" : ""}</strong>` +
          `<div style="margin-top:4px;">내 문장: <em>"${escapeHtml(result.cleaned)}"</em></div>` +
          tipHtml;
        if (writingInput) writingInput.value = "";
        updateProgressUI(data, record);
        renderWritingSection(data, record);
        updateCompletionArea(data, record);
      } else {
        grammarFeedbackBox.classList.remove("ok");
        grammarFeedbackBox.classList.add("error");
        playEffect("wrong");
        const listItems = result.issues.map((msg) => `<li>${escapeHtml(msg)}</li>`).join("");
        grammarFeedbackBox.innerHTML =
          `<strong>🔍 문법을 조금 고쳐 볼까요? 아래 이유를 확인해 보세요!</strong>` +
          `<ul class="grammar-issue-list">${listItems}</ul>`;
      }
    };
  }

  if (listenWritingBtn) {
    listenWritingBtn.onclick = () => {
      const txt = writingInput ? writingInput.value.trim() : "";
      if (!txt) {
        if (grammarFeedbackBox) {
          grammarFeedbackBox.className = "grammar-feedback-box show error";
          grammarFeedbackBox.innerHTML = "먼저 영어 문장을 입력하면 발음을 들려드릴게요!";
        }
        return;
      }
      speakEnglish(txt);
    };
  }

  // === Step 4: Completion Check & Next Day Transition ===
  function updateCompletionArea(data, record) {
    const totalSentences = data.sentences.length;
    const missingListen = [];
    const missingQuiz = [];

    for (let i = 0; i < totalSentences; i++) {
      if (!record.listened.includes(i)) missingListen.push(`${i + 1}번`);
      if (!record.solved.includes(i)) missingQuiz.push(`${i + 1}번`);
    }
    const missingWriting = (record.writings || []).length === 0;

    const completed = isDayCompleted(data.day);
    const savedIso = progress.completedDates[data.day];
    const fullDateText = savedIso ? formatFullKoreanDate(savedIso) : "";

    if (completed) {
      const nextCourseHtml =
        data.day === TOTAL_DAYS && courseData.nextCourseUrl
          ? `<a href="${courseData.nextCourseUrl}" class="next-course-btn">🚀 다음 개월차로 이동하기 ➡️</a>`
          : "";
      completionReqs.innerHTML = `<div class="req-ready-box">✅ <strong>이미 완료된 일차입니다!</strong><br>🗓️ 완료한 날: <strong>${fullDateText || "완료 기록됨"}</strong>${nextCourseHtml}</div>`;
      completeLessonBtn.disabled = true;
      completeLessonBtn.textContent = `${data.day}일차 학습 완료됨 ⭐ (${savedIso ? formatShortDate(savedIso) : "완료"})`;
      completionMessage.textContent =
        data.day === TOTAL_DAYS && courseData.nextCourseUrl
          ? "이번 개월차 30일 학습을 모두 마쳤어요! 위 버튼을 눌러 다음 개월차로 이동해 보세요."
          : "언제든 문장을 다시 듣고 퀴즈·라이팅을 복습할 수 있어요.";
    } else if (missingListen.length === 0 && missingQuiz.length === 0 && !missingWriting) {
      completionReqs.innerHTML =
        `<div class="req-ready-box">🎉 <strong>듣기(5/5), 퀴즈(5/5), 내 문장 만들기(라이팅)까지 모두 완료했어요!</strong><br>아래 버튼을 누르면 오늘 날짜(${formatFullKoreanDate(getTodayIsoString())})로 완료 기록이 저장됩니다.</div>`;
      completeLessonBtn.disabled = false;
      completeLessonBtn.textContent = `🎉 ${data.day}일차 학습 완료하기 (+10⭐)`;
      completionMessage.textContent =
        data.day === TOTAL_DAYS && courseData.nextCourseUrl
          ? "완료 버튼을 누르면 오늘 완료 날짜가 기록되고 다음 개월차로 이동합니다."
          : "완료 버튼을 누르면 오늘 완료 날짜가 기록되고 다음 학습으로 이동합니다.";
    } else {
      const reasons = [];
      if (missingListen.length > 0) {
        reasons.push(
          `🔊 1단계 듣기 미완료 (${missingListen.length}개): <b>${missingListen.join(", ")}</b>`
        );
      }
      if (missingQuiz.length > 0) {
        reasons.push(
          `🧩 2단계 블록 퀴즈 미완료 (${missingQuiz.length}개): <b>${missingQuiz.join(", ")}</b>`
        );
      }
      if (missingWriting) {
        reasons.push(
          `✍️ 3단계 내 문장 만들기(라이팅): <b>1문장 이상 작성 후 문법 검사 통과 필요</b>`
        );
      }
      completionReqs.innerHTML =
        `<div class="req-missing-box"><div>⚠️ <b>아직 완료 버튼을 누를 수 없어요:</b></div>` +
        `<div style="margin-top:6px;line-height:1.6;">${reasons.join("<br>")}</div></div>`;
      completeLessonBtn.disabled = true;
      completeLessonBtn.textContent =
        "1~3단계 학습을 먼저 완료해 주세요";
      completionMessage.textContent = "";
    }
  }

  function updateCourseNavBadges() {
    document.querySelectorAll(".course-nav-link[data-course]").forEach((link) => {
      const cid = link.dataset.course;
      try {
        const saved = JSON.parse(
          localStorage.getItem(`english-pattern-${cid}-progress-v4`) || "null"
        );
        if (saved && Array.isArray(saved.completedDays) && saved.completedDays.length >= 30) {
          link.classList.add("completed");
          if (!link.dataset.badged) {
            link.textContent = `${link.textContent} ✅`;
            link.dataset.badged = "1";
          }
        }
      } catch (e) {}
    });
  }

  completeLessonBtn.onclick = () => {
    const day = currentLessonIndex + 1;
    const data = getLessonData(day);
    const record = getLessonRecord(day);

    if (
      record.listened.length < data.sentences.length ||
      record.solved.length < data.sentences.length ||
      (record.writings || []).length === 0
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
      addPetExp(15, `🎊 ${day}일차 학습 완료! 별 10개와 펫 경험치 +15 EXP를 획득했어요!`);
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
    updateCourseNavBadges();
    renderPetSystem();

    if (completedDateBadge) {
      completedDateBadge.style.display = "inline-flex";
      completedDateBadge.textContent = `🗓️ ${formatShortDate(todayIso)} 완료 ✏️`;
    }

    if (courseId === "month2" && day === TOTAL_DAYS) {
      const msg =
        "🎊 2개월차 완주 축하합니다! 이제 별 상점에서 새로운 펫 캐릭터로 바꿀 수 있어요! 잠시 후 3개월차로 이동합니다...";
      statusEl.textContent = msg;
      completionMessage.textContent = msg;
    } else if (day === TOTAL_DAYS && courseData.nextCourseUrl) {
      const msg = `🎊 ${courseData.courseName || ""} 완주 축하합니다! 잠시 후 다음 개월차로 이동합니다...`;
      statusEl.textContent = msg;
      completionMessage.textContent = msg;
    } else {
      const msg = `🎊 축하합니다! ${day}일차 학습 완료 (${formatFullKoreanDate(todayIso)})! 잠시 후 다음 학습으로 이동합니다...`;
      statusEl.textContent = msg;
      completionMessage.textContent = msg;
    }

    setTimeout(() => {
      if (day === TOTAL_DAYS) {
        if (courseData.nextCourseUrl) {
          window.location.href = courseData.nextCourseUrl;
        } else {
          const msg =
            "🏆 6개월차 30일 학습까지 전체 과정을 모두 완료했습니다! 정말 대단해요!";
          statusEl.textContent = msg;
          completionMessage.textContent = msg;
          lessonCard.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else {
        currentLessonIndex = day;
        displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
        startLessonFlow(true);
      }
    }, 2000);
  };

  // === Previous / Next Navigation ===
  function updateNavigationButtons() {
    prevBtn.disabled = currentLessonIndex === 0;
    const nextDay = currentLessonIndex + 2;
    if (nextDay > TOTAL_DAYS && courseData.nextCourseUrl) {
      nextBtn.textContent = "다음 개월차 🚀";
      nextBtn.disabled = false;
    } else {
      nextBtn.textContent = "다음 일차 ➡️";
      nextBtn.disabled = nextDay > TOTAL_DAYS || !isDayUnlocked(nextDay);
    }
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
    if (nextDay > TOTAL_DAYS && courseData.nextCourseUrl) {
      window.location.href = courseData.nextCourseUrl;
      return;
    }
    if (nextDay <= TOTAL_DAYS && isDayUnlocked(nextDay)) {
      currentLessonIndex++;
      displayedWeekIndex = Math.floor(currentLessonIndex / DAYS_PER_WEEK);
      startLessonFlow(true);
    }
  };

  // === Pet Raising, Character Switcher & Star Shop Gamification System ===
  let currentShopTab = "snacks";

  const PET_SPECIES = {
    dragon: {
      id: "dragon",
      name: "별빛 드래곤",
      cost: 0,
      desc: "기본 파트너 · 전설의 황금신룡으로 진화!",
      stages: [
        { level: 1, minExp: 0, title: "1단계 · 신비한 알", emoji: "🥚", quotes: ["따뜻하게 품어 주세요!", "영어 문장을 들으면 알이 꿈틀거려요!", "오늘도 같이 공부해요!"] },
        { level: 2, minExp: 30, title: "2단계 · 아기 별빛용", emoji: "🐣", quotes: ["삐약! 영어 소리가 정말 좋아요!", "간식을 주면 쑥쑥 자라요!", "오늘도 같이 패턴 연습해요!"] },
        { level: 3, minExp: 80, title: "3단계 · 날개 단 푸른용", emoji: "🦕", quotes: ["이제 작은 날개로 날 수 있어요!", "퀴즈를 맞히면 힘이 솟아나요!", "멋진 모자를 씌워 주세요!"] },
        { level: 4, minExp: 160, title: "4단계 · 불꽃 수호용", emoji: "🦖", quotes: ["크아앙! 어려운 문장도 문제없어요!", "내 문장 만들기 실력이 쑥쑥 늘어요!", "오늘도 별을 모아 볼까요?"] },
        { level: 5, minExp: 260, title: "5단계 · 전설의 드래곤", emoji: "🐉", quotes: ["전설의 영어 파트너가 되었어요!", "당신은 최고의 영어 마스터예요!", "우주 끝까지 함께 날아가요!"] },
        { level: 6, minExp: 400, title: "6단계 · 은하수 황금신룡", emoji: "🐲", quotes: ["우주 최강의 패턴 마스터 드래곤!", "매일 꾸준히 공부한 기적이에요!", "영원히 함께 영어 모험을 떠나요!"] }
      ]
    },
    cat: {
      id: "cat",
      name: "우주 고양이",
      cost: 15,
      desc: "도도하고 영리한 고양이 · 백수의 왕 사자/호랑이로 진화!",
      stages: [
        { level: 1, minExp: 0, title: "1단계 · 포근한 바구니", emoji: "🧺", quotes: ["야옹~ 바구니 속에서 기다려요!", "영어 듣기 소리가 포근해요!"] },
        { level: 2, minExp: 30, title: "2단계 · 아기 고양이", emoji: "🐱", quotes: ["야옹! 오늘 문장도 멋져요!", "간식 먹으면 금방 자라요!"] },
        { level: 3, minExp: 80, title: "3단계 · 호기심 냥이", emoji: "🐈", quotes: ["사뿐사뿐 영어 산책 중이에요!", "퀴즈 콤보 정말 대단해요!"] },
        { level: 4, minExp: 160, title: "4단계 · 밤하늘 흑표냥", emoji: "🐈‍⬛", quotes: ["반짝이는 눈으로 문법을 꿰뚫어요!", "라이팅 실력이 대단해요!"] },
        { level: 5, minExp: 260, title: "5단계 · 용맹한 황금사자", emoji: "🦁", quotes: ["어흥! 영어 왕국의 수호자예요!", "정말 자랑스러운 파트너예요!"] },
        { level: 6, minExp: 400, title: "6단계 · 신비한 은하백호", emoji: "🐯", quotes: ["전설의 백호로 진화 완료!", "모든 문법을 정복했어요!"] }
      ]
    },
    dog: {
      id: "dog",
      name: "용감한 강아지",
      cost: 15,
      desc: "충직한 단짝 강아지 · 전설의 여우/늑대로 진화!",
      stages: [
        { level: 1, minExp: 0, title: "1단계 · 보물 뼈다귀", emoji: "🦴", quotes: ["멍멍! 곧 만날 수 있어요!", "열심히 공부하면 깨어나요!"] },
        { level: 2, minExp: 30, title: "2단계 · 아기 강아지", emoji: "🐶", quotes: ["멍멍! 같이 공부해서 신나요!", "꼬리가 살랑살랑 흔들려요!"] },
        { level: 3, minExp: 80, title: "3단계 · 산책 댕댕이", emoji: "🐕", quotes: ["오늘도 활기차게 영어 산책!", "목소리 크게 따라 말해 봐요!"] },
        { level: 4, minExp: 160, title: "4단계 · 멋쟁이 푸들", emoji: "🐩", quotes: ["우아하게 영어 문장을 써 봐요!", "방 꾸미기 정말 예뻐요!"] },
        { level: 5, minExp: 260, title: "5단계 · 은빛 설원늑대", emoji: "🐺", quotes: ["아우우~! 어떤 퀴즈도 거뜬해요!", "꾸준함이 최고의 힘이에요!"] },
        { level: 6, minExp: 400, title: "6단계 · 황금빛 구미여우", emoji: "🦊", quotes: ["지혜로운 황금여우로 완성!", "영어가 술술 나오네요!"] }
      ]
    },
    ocean: {
      id: "ocean",
      name: "바다 수호자",
      cost: 20,
      desc: "시원한 바다 친구 · 돌고래와 대왕고래로 진화!",
      stages: [
        { level: 1, minExp: 0, title: "1단계 · 반짝 진주조개", emoji: "🐚", quotes: ["파도 소리와 함께 영어를 들어요!", "조개 속에 누가 있을까요?"] },
        { level: 2, minExp: 30, title: "2단계 · 알록달록 열대어", emoji: "🐠", quotes: ["첨벙첨벙! 영어가 즐거워요!", "별을 모아 바다를 넓혀요!"] },
        { level: 3, minExp: 80, title: "3단계 · 통통 복어", emoji: "🐡", quotes: ["동글동글 귀여운 바다 탐험가!", "퀴즈 정답 멋져요!"] },
        { level: 4, minExp: 160, title: "4단계 · 파도타기 돌고래", emoji: "🐬", quotes: ["끼이익! 높이 점프해 볼까요?", "라이팅 문장이 정말 자연스러워요!"] },
        { level: 5, minExp: 260, title: "5단계 · 푸른 대왕고래", emoji: "🐳", quotes: ["넓은 바다처럼 실력이 커졌어요!", "정말 멋진 영어 항해예요!"] },
        { level: 6, minExp: 400, title: "6단계 · 심해의 전설상어", emoji: "🦈", quotes: ["바다 최강의 영어 수호자!", "어떤 문장도 두렵지 않아요!"] }
      ]
    },
    unicorn: {
      id: "unicorn",
      name: "별빛 유니콘",
      cost: 25,
      desc: "환상적인 숲의 정령 · 신비한 유니콘과 공작으로 진화!",
      stages: [
        { level: 1, minExp: 0, title: "1단계 · 빛나는 별씨앗", emoji: "🌟", quotes: ["별빛이 모여들고 있어요!", "환상적인 친구가 곧 태어나요!"] },
        { level: 2, minExp: 30, title: "2단계 · 숲속 아기토끼", emoji: "🐇", quotes: ["깡총깡총! 오늘도 힘내요!", "영어가 점점 쉬워져요!"] },
        { level: 3, minExp: 80, title: "3단계 · 황금뿔 사슴", emoji: "🦌", quotes: ["숲속의 평화로운 영어 시간!", "차근차근 잘하고 있어요!"] },
        { level: 4, minExp: 160, title: "4단계 · 바람의 백마", emoji: "🐎", quotes: ["바람을 가르며 달려가요!", "3~6개월차 문법도 척척!"] },
        { level: 5, minExp: 260, title: "5단계 · 무지개 유니콘", emoji: "🦄", quotes: ["마법처럼 영어가 술술 나와요!", "최고의 파트너를 만났어요!"] },
        { level: 6, minExp: 400, title: "6단계 · 천상의 빛공작", emoji: "🦚", quotes: ["찬란하게 빛나는 영어 마스터!", "정말 눈부신 성장입니다!"] }
      ]
    },
    phoenix: {
      id: "phoenix",
      name: "전설의 불사조",
      cost: 30,
      desc: "하늘을 지배하는 전설 · 불사조로 궁극 진화!",
      stages: [
        { level: 1, minExp: 0, title: "1단계 · 황금빛 알", emoji: "🥚", quotes: ["뜨거운 열정이 느껴져요!", "전설의 날개가 깨어나고 있어요!"] },
        { level: 2, minExp: 30, title: "2단계 · 아기 병아리", emoji: "🐥", quotes: ["삐약삐약! 하늘을 꿈꿔요!", "매일 조금씩 날갯짓해요!"] },
        { level: 3, minExp: 80, title: "3단계 · 파랑새", emoji: "🐦", quotes: ["행복한 영어 노래를 불러요!", "듣기와 퀴즈 모두 완벽해요!"] },
        { level: 4, minExp: 160, title: "4단계 · 지혜의 올빼미", emoji: "🦉", quotes: ["숨겨진 문법까지 꿰뚫는 지혜!", "직접 만든 문장이 훌륭해요!"] },
        { level: 5, minExp: 260, title: "5단계 · 하늘의 황금독수리", emoji: "🦅", quotes: ["드높은 하늘에서 세상을 봐요!", "멈추지 않는 도전자네요!"] },
        { level: 6, minExp: 400, title: "6단계 · 불멸의 불사조", emoji: "🐦‍🔥", quotes: ["전설의 불사조로 궁극 진화!", "6개월 영어 여정의 진정한 영웅!"] }
      ]
    }
  };

  const PET_COLORS = [
    { id: "default", name: "기본 컬러", filter: "none" },
    { id: "pink", name: "벚꽃 핑크", filter: "hue-rotate(300deg) saturate(1.3)" },
    { id: "emerald", name: "에메랄드", filter: "hue-rotate(90deg) saturate(1.2)" },
    { id: "gold", name: "황금빛", filter: "hue-rotate(35deg) saturate(1.6) brightness(1.08)" },
    { id: "violet", name: "오로라 퍼플", filter: "hue-rotate(220deg) saturate(1.35)" },
    { id: "ice", name: "아이스 블루", filter: "hue-rotate(165deg) saturate(1.25)" }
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
      species: "dragon",
      ownedSpecies: ["dragon"],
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
      todayExpDate: null,
      todayExp: 0,
      panelExpanded: true,
      shopOpen: true
    };
    try {
      const raw = JSON.parse(localStorage.getItem(PET_STATE_KEY) || "null");
      if (!raw || typeof raw !== "object") return def;
      return {
        ...def,
        ...raw,
        species: PET_SPECIES[raw.species] ? raw.species : "dragon",
        ownedSpecies: Array.isArray(raw.ownedSpecies)
          ? [...new Set(["dragon", ...raw.ownedSpecies])]
          : ["dragon"],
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

  function spendStars(cost) {
    if (userStars < cost) return false;
    userStars -= cost;
    localStorage.setItem(STARS_KEY, String(userStars));
    updateScoreboard();
    return true;
  }

  function getActiveSpecies() {
    return PET_SPECIES[petState.species] || PET_SPECIES.dragon;
  }

  function getPetStageInfo(exp) {
    const stages = getActiveSpecies().stages;
    let current = stages[0];
    let next = stages[1] || null;
    for (let i = 0; i < stages.length; i++) {
      if (exp >= stages[i].minExp) {
        current = stages[i];
        next = stages[i + 1] || null;
      }
    }
    return { current, next };
  }

  function addPetExp(amount, customMsg) {
    const beforeStage = getPetStageInfo(petState.exp).current.level;
    const todayIso = getTodayIsoString();
    if (petState.todayExpDate !== todayIso) {
      petState.todayExpDate = todayIso;
      petState.todayExp = 0;
    }
    petState.todayExp = (petState.todayExp || 0) + amount;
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
    const colorObj =
      PET_COLORS[petState.colorIndex % PET_COLORS.length] || PET_COLORS[0];

    const miniAvatar = document.getElementById("pet-mini-avatar");
    const miniName = document.getElementById("pet-mini-name");
    const miniStage = document.getElementById("pet-mini-stage");
    const miniExpFill = document.getElementById("pet-mini-exp-fill");
    const miniExpPct = document.getElementById("pet-mini-exp-pct");
    const togglePanelBtn = document.getElementById("toggle-pet-panel-btn");
    const petBodyCollapse = document.getElementById("pet-body-collapse");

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

    if (miniAvatar) {
      miniAvatar.textContent = cur.emoji;
      miniAvatar.style.filter = colorObj.filter;
    }
    if (miniName) miniName.textContent = petState.name;
    if (miniStage) miniStage.textContent = cur.title;

    if (stageTagEl) stageTagEl.textContent = cur.title;
    if (nameBtnEl) nameBtnEl.textContent = `🐾 ${petState.name} ✏️`;
    if (headerPetBtn) {
      headerPetBtn.innerHTML = `<span class="emoji-icon">${cur.emoji}</span> <span>내 펫·별상점</span>`;
    }

    if (petBodyCollapse && togglePanelBtn) {
      petBodyCollapse.style.display = petState.panelExpanded ? "block" : "none";
      togglePanelBtn.textContent = petState.panelExpanded
        ? "펫 방 접기 ▲"
        : "펫 방·별상점 열기 ▼";
    }

    if (roomStageEl) {
      roomStageEl.className = `pet-room-stage ${petState.roomTheme || "theme-meadow"}`;
    }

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

    let pct = 100;
    if (nxt) {
      const spanExp = nxt.minExp - cur.minExp;
      const gained = petState.exp - cur.minExp;
      pct = Math.min(100, Math.max(0, Math.round((gained / spanExp) * 100)));
      if (expTextEl) {
        expTextEl.textContent = `성장 경험치: ${petState.exp} EXP (다음 진화까지 ${nxt.minExp - petState.exp} EXP)`;
      }
      if (expSubEl) expSubEl.textContent = `${pct}%`;
    } else {
      if (expTextEl) expTextEl.textContent = `🌟 최고 단계 달성! 총 ${petState.exp} EXP`;
      if (expSubEl) expSubEl.textContent = `MAX`;
    }
    if (expFillEl) expFillEl.style.width = `${pct}%`;
    if (miniExpFill) miniExpFill.style.width = `${pct}%`;
    if (miniExpPct) miniExpPct.textContent = nxt ? `${pct}%` : "MAX";

    const todayIso = getTodayIsoString();
    if (dailyGiftBtn) {
      if (petState.lastDailyGiftDate === todayIso) {
        dailyGiftBtn.textContent = "🎁 출석완료";
        dailyGiftBtn.classList.remove("reward-ready");
        dailyGiftBtn.disabled = true;
      } else {
        dailyGiftBtn.textContent = "🎁 출석선물 (+3⭐)";
        dailyGiftBtn.classList.add("reward-ready");
        dailyGiftBtn.disabled = false;
      }
    }

    if (shopPanel) {
      shopPanel.style.display = "block";
    }

    renderStep4PetReport(cur, nxt, pct, colorObj);
    const giftDot = document.getElementById("pet-tab-gift-dot");
    if (giftDot) {
      giftDot.style.display = petState.lastDailyGiftDate === todayIso ? "none" : "inline-block";
    }
    renderShopItems();
  }

  function renderStep4PetReport(cur, nxt, pct, colorObj) {
    const avatarEl = document.getElementById("report-pet-avatar");
    const stageEl = document.getElementById("report-pet-stage");
    const todayEl = document.getElementById("report-today-exp");
    const fillEl = document.getElementById("report-exp-fill");
    const remEl = document.getElementById("report-pet-remaining");
    const shopBtn = document.getElementById("report-go-shop-btn");

    const todayIso = getTodayIsoString();
    const todayGained = petState.todayExpDate === todayIso ? (petState.todayExp || 0) : 0;

    if (avatarEl) {
      avatarEl.textContent = cur.emoji;
      avatarEl.style.filter = colorObj.filter;
    }
    if (stageEl) {
      stageEl.innerHTML = `<strong>${escapeHtml(petState.name)}</strong> · ${cur.title} (${petState.exp} EXP)`;
    }
    if (todayEl) {
      todayEl.textContent = todayGained > 0 ? `오늘 +${todayGained} EXP 성장!` : "오늘도 쑥쑥 키워요!";
    }
    if (fillEl) {
      fillEl.style.width = `${pct}%`;
    }
    if (remEl) {
      if (nxt) {
        const remain = Math.max(0, nxt.minExp - petState.exp);
        remEl.innerHTML = `다음 단계 <strong>[${nxt.title}]</strong>까지 <strong>${remain} EXP</strong> 더 키우면 진화해요!`;
      } else {
        remEl.innerHTML = `🏆 최고 단계에 도달했어요! 별 상점에서 새 캐릭터나 아이템을 구경해 보세요.`;
      }
    }
    if (shopBtn) {
      shopBtn.textContent = `🛍️ 모은 별(⭐ ${userStars}개)로 내 펫·상점 가기`;
    }
  }

  function switchMainView(viewName) {
    const studyPanel = document.getElementById("study-view-panel");
    const petPanel = document.getElementById("pet-view-panel");
    const studyTab = document.getElementById("tab-btn-study");
    const petTab = document.getElementById("tab-btn-pet");

    const isPet = viewName === "pet";
    if (studyPanel) studyPanel.classList.toggle("hidden", isPet);
    if (petPanel) petPanel.classList.toggle("hidden", !isPet);
    if (studyTab) studyTab.classList.toggle("active", !isPet);
    if (petTab) petTab.classList.toggle("active", isPet);

    if (isPet) {
      renderPetSystem();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderShopItems() {
    const grid = document.getElementById("shop-items-grid");
    const lockBanner = document.getElementById("species-lock-banner");
    if (!grid) return;
    grid.innerHTML = "";

    document.querySelectorAll(".shop-tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === currentShopTab);
    });

    if (lockBanner) {
      lockBanner.style.display = "none";
    }

    if (currentShopTab === "species") {
      const unlocked = isCharacterSwitchUnlocked();
      const m2Done = getMonth2CompletedCount();
      if (lockBanner) {
        lockBanner.style.display = "block";
        if (unlocked) {
          lockBanner.innerHTML =
            "✨ <strong>캐릭터 변경 해금 완료!</strong> 학습 진도와 아이템은 그대로 유지하면서 모은 별(⭐)로 새로운 펫 캐릭터를 입양하고 언제든 바꿀 수 있어요!";
        } else {
          lockBanner.innerHTML =
            `🔒 <strong>2개월차 30일 학습을 모두 완료하면 캐릭터 변경이 열려요!</strong><br>현재 2개월차 진행률: <b>${m2Done} / 30일 완료</b> (학습 기록은 그대로 유지됩니다)`;
        }
      }

      Object.values(PET_SPECIES).forEach((sp) => {
        const card = document.createElement("div");
        card.className = "shop-item-card";
        const owned = petState.ownedSpecies.includes(sp.id);
        const active = petState.species === sp.id;
        if (active) card.classList.add("equipped");
        else if (owned) card.classList.add("owned");

        const evoPreview = sp.stages.map((st) => st.emoji).join("→");
        let btnText = `⭐ ${sp.cost}개로 입양`;
        let btnClass = "shop-buy-btn";
        let disabled = !unlocked || (!owned && userStars < sp.cost);

        if (active) {
          btnText = "✔️ 현재 키우는 중";
          btnClass = "shop-buy-btn equipped-mode";
          disabled = true;
        } else if (owned) {
          btnText = "이 캐릭터로 바꾸기";
          btnClass = "shop-buy-btn equip-mode";
          disabled = false;
        } else if (!unlocked) {
          btnText = `🔒 2개월차 완료 후 (⭐${sp.cost})`;
          disabled = true;
        }

        card.innerHTML = `
          <div class="shop-item-emoji">${sp.stages[4].emoji}</div>
          <p class="shop-item-name"><strong>${sp.name}</strong></p>
          <div class="species-evo-preview">${evoPreview}</div>
          <p class="shop-item-desc">${sp.desc}</p>
          <button type="button" class="${btnClass}" ${disabled ? "disabled" : ""}>${btnText}</button>
        `;

        card.querySelector("button").onclick = () => {
          if (!owned) {
            if (!unlocked || !spendStars(sp.cost)) return;
            petState.ownedSpecies.push(sp.id);
            showConfetti();
            playEffect("complete");
          } else {
            playEffect("correct");
          }
          petState.species = sp.id;
          petState.name = sp.name;
          savePetState();
          setPetSpeech(`🎉 안녕! 새로운 파트너 [${sp.name}]이에요! 학습 진도는 그대로 이어져요!`);
          renderPetSystem();
        };

        grid.appendChild(card);
      });
      return;
    }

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
        card.querySelector("button").onclick = () => {
          if (!spendStars(item.cost)) return;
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
            if (!spendStars(item.cost)) return;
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
            if (!spendStars(item.cost)) return;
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
            if (!spendStars(item.cost)) return;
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
    const studyTab = document.getElementById("tab-btn-study");
    const petTab = document.getElementById("tab-btn-pet");
    const scoreboardBtn = document.getElementById("scoreboard-btn");
    const reportShopBtn = document.getElementById("report-go-shop-btn");

    if (studyTab) studyTab.onclick = () => switchMainView("study");
    if (petTab) petTab.onclick = () => switchMainView("pet");
    if (scoreboardBtn) scoreboardBtn.onclick = () => switchMainView("pet");
    if (reportShopBtn) reportShopBtn.onclick = () => switchMainView("pet");

    const avatarWrap = document.getElementById("pet-avatar-wrap");
    const nameBtn = document.getElementById("pet-name-btn");
    const dailyGiftBtn = document.getElementById("pet-daily-gift-btn");
    const toggleShopBtn = document.getElementById("toggle-shop-btn");
    const togglePanelBtn = document.getElementById("toggle-pet-panel-btn");
    const colorBtn = document.getElementById("pet-color-btn");
    const headerPetBtn = document.getElementById("header-pet-btn");
    const petZoneCard = document.getElementById("pet-zone-card");

    if (headerPetBtn && petZoneCard) {
      headerPetBtn.onclick = () => {
        petState.panelExpanded = true;
        petState.shopOpen = true;
        savePetState();
        renderPetSystem();
        petZoneCard.scrollIntoView({ behavior: "smooth", block: "start" });
      };
    }

    if (togglePanelBtn) {
      togglePanelBtn.onclick = () => {
        petState.panelExpanded = !petState.panelExpanded;
        savePetState();
        renderPetSystem();
      };
    }

    // Pet tap only shows a cute speech bubble — NO EXP gain!
    if (avatarWrap) {
      avatarWrap.onclick = () => {
        const curStage = getPetStageInfo(petState.exp).current;
        const randomQuote =
          curStage.quotes[Math.floor(Math.random() * curStage.quotes.length)];
        playEffect("tap");
        setPetSpeech(`💬 "${randomQuote}"`);
      };
    }

    if (nameBtn) {
      nameBtn.onclick = () => {
        const nextName = window.prompt(
          "펫의 새 이름을 지어 주세요 (2~10자):",
          petState.name
        );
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
          setPetSpeech(
            "🎨 신비한 색깔 물약은 ⭐ 2개가 필요해요! 문장을 연습해 별을 모아 보세요."
          );
          playEffect("wrong");
          return;
        }
        spendStars(2);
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
    updateCourseNavBadges();
    setupStepperEvents();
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
