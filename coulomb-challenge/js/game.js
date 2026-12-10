import { supabase, isSupabaseConfigured } from "./config.js";
import { QUESTIONS as FALLBACK_QUESTIONS } from "./questions.js";

const DEFAULT_SETTINGS = {
  quizTitle: "COULOMB CHALLENGE",
  quizSubtitle: "Tantangan Seru Hukum Coulomb - Fisika Kelas XII SMA",
  timePerQuestion: 15
};
const POINTS_PER_CORRECT = 20;
const OPTION_KEYS = ["A", "B", "C", "D"];

const state = {
  studentName: "",
  startedAt: null,
  currentIndex: 0,
  totalScore: 0,
  sessionDuration: DEFAULT_SETTINGS.timePerQuestion,
  timeLeft: DEFAULT_SETTINGS.timePerQuestion,
  timerId: null,
  isLocked: false,
  isSubmitting: false,
  hasSubmitted: false,
  answers: [],
  questions: [...FALLBACK_QUESTIONS],
  settings: { ...DEFAULT_SETTINGS },
  isLoadingQuizData: true
};

// Elemen DOM
const themeToggleBtn = document.getElementById("theme-toggle");
const liveAnnouncer = document.getElementById("live-announcer");

const screenStart = document.getElementById("screen-start");
const screenQuiz = document.getElementById("screen-quiz");
const screenResult = document.getElementById("screen-result");

const startForm = document.getElementById("start-form");
const studentNameInput = document.getElementById("student-name");
const studentNameError = document.getElementById("student-name-error");
const btnStart = document.getElementById("btn-start");

const appMainTitleEl = document.getElementById("app-main-title");
const appMainSubtitleEl = document.getElementById("app-main-subtitle");
const ruleTimerBadgeEl = document.getElementById("rule-timer-badge");
const ruleTimerTitleEl = document.getElementById("rule-timer-title");

const sessionIndicator = document.getElementById("session-indicator");
const liveScoreEl = document.getElementById("live-score");
const sessionTrackEl = document.getElementById("session-track");
const timerPanel = document.getElementById("timer-panel");
const timerValueEl = document.getElementById("timer-value");
const timerBarFill = document.getElementById("timer-bar-fill");
const quizTopicEl = document.getElementById("quiz-topic");
const quizQuestionEl = document.getElementById("quiz-question-text");
const optionsContainer = document.getElementById("options-container");
const feedbackPanel = document.getElementById("feedback-panel");
const feedbackStatusEl = document.getElementById("feedback-status");
const feedbackExplanationEl = document.getElementById("feedback-explanation");
const btnNext = document.getElementById("btn-next");

const saveBanner = document.getElementById("save-banner");
const saveStatusText = document.getElementById("save-status-text");
const btnRetrySave = document.getElementById("btn-retry-save");
const resultStudentName = document.getElementById("result-student-name");
const resultTotalScore = document.getElementById("result-total-score");
const resultPredicate = document.getElementById("result-predicate");
const resultMotivation = document.getElementById("result-motivation");
const resultCorrectCount = document.getElementById("result-correct-count");
const resultWrongCount = document.getElementById("result-wrong-count");
const resultUnansweredCount = document.getElementById("result-unanswered-count");
const resultSessionsList = document.getElementById("result-sessions-list");
const btnPlayAgain = document.getElementById("btn-play-again");

function syncThemeButton() {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  const isDark = current === "dark";
  themeToggleBtn.setAttribute("aria-pressed", String(isDark));
  themeToggleBtn.textContent = isDark ? "Mode Terang" : "Mode Gelap";
}

themeToggleBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") || "light";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem("coulomb_theme", next);
  } catch (_) {
    // Abaikan jika penyimpanan lokal dibatasi browser.
  }
  syncThemeButton();
});

function announce(message) {
  liveAnnouncer.textContent = "";
  requestAnimationFrame(() => {
    liveAnnouncer.textContent = message;
  });
}

function stopTimer() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function showScreen(target) {
  screenStart.hidden = target !== "start";
  screenQuiz.hidden = target !== "quiz";
  screenResult.hidden = target !== "result";
}

function validateStudentName(rawValue) {
  const normalized = rawValue.trim().replace(/\s+/g, " ");
  if (normalized.length === 0) {
    return { valid: false, error: "Nama siswa tidak boleh kosong atau berisi spasi saja." };
  }
  if (normalized.length < 2) {
    return { valid: false, error: "Nama siswa minimal terdiri dari 2 karakter." };
  }
  if (normalized.length > 60) {
    return { valid: false, error: "Nama siswa maksimal terdiri dari 60 karakter." };
  }
  return { valid: true, value: normalized };
}

function setNameError(message) {
  if (message) {
    studentNameInput.setAttribute("aria-invalid", "true");
    studentNameError.textContent = message;
    studentNameError.hidden = false;
  } else {
    studentNameInput.removeAttribute("aria-invalid");
    studentNameError.textContent = "";
    studentNameError.hidden = true;
  }
}

function updateTrackNodes() {
  const nodes = sessionTrackEl.querySelectorAll(".track-node");
  nodes.forEach((node, idx) => {
    node.className = "track-node";
    if (idx < state.answers.length) {
      node.classList.add(state.answers[idx].is_correct ? "is-correct" : "is-wrong");
    } else if (idx === state.currentIndex) {
      node.classList.add("is-current");
    }
  });
}

function updateTimerUI() {
  timerValueEl.textContent = `${state.timeLeft} detik`;
  const duration = Math.max(1, state.sessionDuration);
  const ratio = Math.max(0, Math.min(100, (state.timeLeft / duration) * 100));
  timerBarFill.style.width = `${ratio}%`;

  // Efek peringatan merah & berdenyut saat sisa waktu <= 5 detik selama soal masih aktif
  if (!state.isLocked && state.timeLeft <= 5) {
    timerPanel.classList.add("is-urgent");
  } else {
    timerPanel.classList.remove("is-urgent");
  }
}

function startSessionTimer() {
  stopTimer();
  state.timeLeft = state.sessionDuration;
  updateTimerUI();

  state.timerId = setInterval(() => {
    state.timeLeft -= 1;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      stopTimer();
      handleTimeout();
      return;
    }
    updateTimerUI();
  }, 1000);
}

function renderSession() {
  stopTimer();
  state.isLocked = false;

  const q = state.questions[state.currentIndex];
  const totalSessions = state.questions.length;

  sessionIndicator.textContent = `Sesi ${q.sessionNumber}/${totalSessions}`;
  liveScoreEl.textContent = `Skor: ${state.totalScore}`;
  quizTopicEl.textContent = `Sesi ${q.sessionNumber}: ${q.topic}`;
  quizQuestionEl.textContent = q.question;

  feedbackPanel.hidden = true;
  feedbackPanel.className = "feedback-panel";
  btnNext.hidden = true;
  btnNext.textContent =
    state.currentIndex === totalSessions - 1 ? "LIHAT HASIL AKHIR" : "LANJUTKAN";

  optionsContainer.innerHTML = "";
  OPTION_KEYS.forEach((key) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn stage-fade";
    btn.dataset.option = key;

    const keyBadge = document.createElement("span");
    keyBadge.className = "option-key";
    keyBadge.textContent = key;

    const textSpan = document.createElement("span");
    textSpan.textContent = q.options[key];

    btn.append(keyBadge, textSpan);
    btn.addEventListener("click", () => handleSelectAnswer(key));
    optionsContainer.appendChild(btn);
  });

  updateTrackNodes();
  startSessionTimer();

  const firstOption = optionsContainer.querySelector("button");
  if (firstOption) {
    firstOption.focus();
  }
}

function lockOptions(selectedKey, correctKey) {
  const buttons = optionsContainer.querySelectorAll(".option-btn");
  buttons.forEach((btn) => {
    btn.disabled = true;
    const key = btn.dataset.option;
    if (key === correctKey) {
      btn.classList.add("is-correct");
    } else if (selectedKey && key === selectedKey) {
      btn.classList.add("is-wrong");
    } else {
      btn.classList.add("is-muted");
    }
  });
}

function showSessionFeedback({ statusText, explanation, isCorrect }) {
  feedbackStatusEl.textContent = statusText;
  feedbackExplanationEl.textContent = explanation;
  feedbackPanel.className = `feedback-panel ${isCorrect ? "is-correct" : "is-wrong"}`;
  feedbackPanel.hidden = false;
  btnNext.hidden = false;
  btnNext.focus();
}

function handleSelectAnswer(selectedKey) {
  if (state.isLocked) return;
  state.isLocked = true;
  stopTimer();
  timerPanel.classList.remove("is-urgent");

  const q = state.questions[state.currentIndex];
  const isCorrect = selectedKey === q.correctAnswer;
  const earned = isCorrect ? POINTS_PER_CORRECT : 0;
  state.totalScore += earned;

  state.answers.push({
    session_number: q.sessionNumber,
    topic: q.topic,
    selected_answer: selectedKey,
    correct_answer: q.correctAnswer,
    is_timeout: false,
    is_correct: isCorrect,
    score: earned
  });

  liveScoreEl.textContent = `Skor: ${state.totalScore}`;
  lockOptions(selectedKey, q.correctAnswer);
  updateTrackNodes();

  const statusText = isCorrect
    ? `BENAR (+${POINTS_PER_CORRECT} Poin)`
    : `SALAH (0 Poin) - Kunci Jawaban: ${q.correctAnswer}`;

  showSessionFeedback({
    statusText,
    explanation: q.explanation,
    isCorrect
  });
  announce(`${statusText}. ${q.explanation}`);
}

function handleTimeout() {
  if (state.isLocked) return;
  state.isLocked = true;
  stopTimer();
  updateTimerUI();
  timerPanel.classList.remove("is-urgent");

  const q = state.questions[state.currentIndex];

  state.answers.push({
    session_number: q.sessionNumber,
    topic: q.topic,
    selected_answer: null,
    correct_answer: q.correctAnswer,
    is_timeout: true,
    is_correct: false,
    score: 0
  });

  lockOptions(null, q.correctAnswer);
  updateTrackNodes();

  const statusText = `Waktu Habis! (0 Poin) - Kunci Jawaban: ${q.correctAnswer}`;
  showSessionFeedback({
    statusText,
    explanation: q.explanation,
    isCorrect: false
  });
  announce(`${statusText}. ${q.explanation}`);
}

function getPredicateAndMotivation(score) {
  if (score >= 80) {
    return {
      predicate: "Ahli Hukum Coulomb!",
      motivation:
        "Penguasaan konsep gaya listrik, pengaruh besar muatan, dan kuadrat jarakmu sudah sangat tajam. Pertahankan ketelitian ini pada materi medan dan potensial listrik!"
    };
  }
  if (score >= 60) {
    return {
      predicate: "Hebat!",
      motivation:
        "Sebagian besar konsep Hukum Coulomb sudah kamu pahami dengan baik. Tinjau kembali sesi yang masih keliru agar skormu mencapai sempurna."
    };
  }
  if (score >= 40) {
    return {
      predicate: "Cukup Baik!",
      motivation:
        "Dasar interaksi muatan sudah mulai dikuasai, namun masih perlu latihan pada hubungan jarak kuadrat dan besar muatan. Coba mainkan sekali lagi!"
    };
  }
  return {
    predicate: "Terus Berlatih!",
    motivation:
      "Jangan berkecil hati. Pelajari kembali pembahasan singkat di tiap sesi mengenai hubungan muatan dan jarak pada Hukum Coulomb, lalu uji kemampuanmu lagi."
  };
}

function setSaveBannerState(mode, message, allowRetry = false) {
  saveBanner.className = `save-banner is-${mode}`;
  saveStatusText.textContent = message;
  btnRetrySave.hidden = !allowRetry;
}

async function submitResultToDatabase() {
  if (state.isSubmitting || state.hasSubmitted) return;

  if (!isSupabaseConfigured || !supabase) {
    setSaveBannerState(
      "error",
      "Supabase belum dikonfigurasi di js/config.js. Skor tampil di layar, tetapi belum tersimpan ke database.",
      false
    );
    return;
  }

  state.isSubmitting = true;
  btnRetrySave.disabled = true;
  setSaveBannerState("saving", "Menyimpan hasil ke database...", false);

  const payloadAnswers = state.answers.map((item) => ({
    session_number: item.session_number,
    selected_answer: item.selected_answer,
    correct_answer: item.correct_answer,
    is_timeout: item.is_timeout
  }));

  try {
    const { error } = await supabase.rpc("submit_coulomb_game", {
      p_student_name: state.studentName,
      p_started_at: state.startedAt,
      p_answers: payloadAnswers
    });

    if (error) {
      throw error;
    }

    state.hasSubmitted = true;
    setSaveBannerState("saved", "Hasil berhasil tersimpan!", false);
  } catch (err) {
    const detail = err && err.message ? ` (${err.message})` : "";
    setSaveBannerState(
      "error",
      `Gagal menyimpan hasil ke database${detail}. Periksa koneksi internet lalu coba simpan ulang.`,
      true
    );
  } finally {
    state.isSubmitting = false;
    btnRetrySave.disabled = false;
  }
}

function renderFinalResult() {
  stopTimer();
  showScreen("result");

  const correctCount = state.answers.filter((a) => a.is_correct).length;
  const unansweredCount = state.answers.filter((a) => a.is_timeout || a.selected_answer === null).length;
  const wrongCount = state.answers.length - correctCount - unansweredCount;

  const { predicate, motivation } = getPredicateAndMotivation(state.totalScore);

  resultStudentName.textContent = `Nama Siswa: ${state.studentName}`;
  resultTotalScore.textContent = `${state.totalScore} / 100`;
  resultPredicate.textContent = predicate;
  resultMotivation.textContent = motivation;

  resultCorrectCount.textContent = String(correctCount);
  resultWrongCount.textContent = String(wrongCount);
  resultUnansweredCount.textContent = String(unansweredCount);

  resultSessionsList.innerHTML = "";
  state.answers.forEach((ans) => {
    const li = document.createElement("li");
    li.className = "session-score-row";

    const titleSpan = document.createElement("span");
    titleSpan.className = "session-score-title";
    const statusLabel = ans.is_timeout
      ? "Waktu Habis"
      : ans.is_correct
      ? `Benar (${ans.selected_answer})`
      : `Salah (${ans.selected_answer}, Kunci: ${ans.correct_answer})`;
    titleSpan.textContent = `Sesi ${ans.session_number} (${ans.topic}) - ${statusLabel}`;

    const scoreSpan = document.createElement("span");
    scoreSpan.className = `session-score-val ${ans.score > 0 ? "is-ok" : "is-zero"}`;
    scoreSpan.textContent = `${ans.score} Poin`;

    li.append(titleSpan, scoreSpan);
    resultSessionsList.appendChild(li);
  });

  announce(`Permainan selesai. Total skor ${state.totalScore} dari 100. Predikat: ${predicate}`);
  submitResultToDatabase();
}

function resetGameForNewAttempt() {
  stopTimer();
  state.startedAt = null;
  state.currentIndex = 0;
  state.totalScore = 0;
  state.timeLeft = state.sessionDuration;
  state.isLocked = false;
  state.isSubmitting = false;
  state.hasSubmitted = false;
  state.answers = [];

  setNameError("");
  showScreen("start");
  studentNameInput.focus();
}

// Event Listeners
studentNameInput.addEventListener("input", () => {
  if (studentNameInput.getAttribute("aria-invalid") === "true") {
    setNameError("");
  }
});

startForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const check = validateStudentName(studentNameInput.value);
  if (!check.valid) {
    setNameError(check.error);
    studentNameInput.focus();
    return;
  }

  setNameError("");
  stopTimer();
  state.studentName = check.value;
  state.startedAt = new Date().toISOString();
  state.currentIndex = 0;
  state.totalScore = 0;
  state.answers = [];
  state.isLocked = false;
  state.isSubmitting = false;
  state.hasSubmitted = false;

  showScreen("quiz");
  renderSession();
});

btnNext.addEventListener("click", () => {
  if (state.currentIndex < state.questions.length - 1) {
    state.currentIndex += 1;
    renderSession();
  } else {
    renderFinalResult();
  }
});

btnRetrySave.addEventListener("click", () => {
  submitResultToDatabase();
});

btnPlayAgain.addEventListener("click", () => {
  resetGameForNewAttempt();
});

function applyQuizSettingsToUI() {
  const { quizTitle, quizSubtitle, timePerQuestion } = state.settings;
  state.sessionDuration = timePerQuestion;
  state.timeLeft = timePerQuestion;

  if (appMainTitleEl) {
    appMainTitleEl.textContent = quizTitle;
  }
  if (appMainSubtitleEl) {
    appMainSubtitleEl.textContent = quizSubtitle;
  }
  document.title = `${quizTitle} - ${quizSubtitle}`;

  if (ruleTimerBadgeEl) {
    ruleTimerBadgeEl.textContent = `${timePerQuestion} dtk`;
  }
  if (ruleTimerTitleEl) {
    ruleTimerTitleEl.textContent = `${timePerQuestion} Detik per Soal`;
  }
  if (timerValueEl) {
    timerValueEl.textContent = `${timePerQuestion} detik`;
  }
}

function normalizeQuestionRow(row) {
  if (!row) return null;
  const sessionNumber = Number(row.session_number);
  const correctAnswer = String(row.correct_answer || "").trim().toUpperCase();
  if (!Number.isInteger(sessionNumber) || sessionNumber < 1 || sessionNumber > 5) return null;
  if (!OPTION_KEYS.includes(correctAnswer)) return null;

  const topic = String(row.session_title || "").trim();
  const question = String(row.question_text || "").trim();
  const optA = String(row.option_a || "").trim();
  const optB = String(row.option_b || "").trim();
  const optC = String(row.option_c || "").trim();
  const optD = String(row.option_d || "").trim();
  const explanation = String(row.explanation || "").trim();

  if (!topic || !question || !optA || !optB || !optC || !optD) return null;

  return {
    sessionNumber,
    topic,
    question,
    options: { A: optA, B: optB, C: optC, D: optD },
    correctAnswer,
    explanation: explanation || "-"
  };
}

async function loadQuizDataFromDatabase() {
  state.isLoadingQuizData = true;
  if (btnStart) {
    btnStart.disabled = true;
    btnStart.textContent = "MEMUAT DATA KUIS...";
  }

  try {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error("Supabase belum dikonfigurasi.");
    }

    const [settingsRes, questionsRes] = await Promise.all([
      supabase.from("quiz_settings").select("quiz_title, quiz_subtitle, time_per_question").limit(1).maybeSingle(),
      supabase
        .from("quiz_questions")
        .select("session_number, session_title, question_text, option_a, option_b, option_c, option_d, correct_answer, explanation")
        .order("session_number", { ascending: true })
        .limit(5)
    ]);

    if (!settingsRes.error && settingsRes.data) {
      const s = settingsRes.data;
      const parsedTime = Number(s.time_per_question);
      const validTime =
        Number.isInteger(parsedTime) && parsedTime >= 5 && parsedTime <= 120
          ? parsedTime
          : DEFAULT_SETTINGS.timePerQuestion;

      state.settings = {
        quizTitle: String(s.quiz_title || "").trim() || DEFAULT_SETTINGS.quizTitle,
        quizSubtitle: String(s.quiz_subtitle || "").trim() || DEFAULT_SETTINGS.quizSubtitle,
        timePerQuestion: validTime
      };
    }

    if (!questionsRes.error && Array.isArray(questionsRes.data) && questionsRes.data.length === 5) {
      const normalized = questionsRes.data.map(normalizeQuestionRow).filter(Boolean);
      if (normalized.length === 5) {
        state.questions = normalized;
      } else {
        state.questions = [...FALLBACK_QUESTIONS];
      }
    } else {
      state.questions = [...FALLBACK_QUESTIONS];
    }
  } catch (err) {
    console.warn("Gagal memuat data kuis dari Supabase, menggunakan fallback lokal:", err);
    state.settings = { ...DEFAULT_SETTINGS };
    state.questions = [...FALLBACK_QUESTIONS];
  } finally {
    applyQuizSettingsToUI();
    state.isLoadingQuizData = false;
    if (btnStart) {
      btnStart.disabled = false;
      btnStart.textContent = "MULAI BERMAIN";
    }
  }
}

// Inisialisasi awal
syncThemeButton();
showScreen("start");
applyQuizSettingsToUI();
loadQuizDataFromDatabase();
