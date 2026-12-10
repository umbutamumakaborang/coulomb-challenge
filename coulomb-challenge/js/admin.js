import { supabase, isSupabaseConfigured } from "./config.js";
import { QUESTIONS } from "./questions.js";

const TOPIC_BY_SESSION = Object.fromEntries(
  QUESTIONS.map((q) => [q.sessionNumber, q.topic])
);

const DEFAULT_QUIZ_SETTINGS = {
  quiz_title: "COULOMB CHALLENGE",
  quiz_subtitle: "Tantangan Seru Hukum Coulomb - Fisika Kelas XII SMA",
  time_per_question: 15
};

const adminState = {
  isVerifiedAdmin: false,
  adminEmail: "",
  activeTab: "results",
  allResults: [],
  displayedResults: [],
  searchQuery: "",
  sortBy: "newest",
  isLoadingResults: false,
  pendingDeleteRow: null,
  isDeleting: false,
  quizSettingsId: null,
  quizSettings: { ...DEFAULT_QUIZ_SETTINGS },
  quizQuestions: [],
  isLoadingQuizConfig: false,
  isSavingSettings: false,
  isSavingQuestions: false
};

// Elemen DOM Utama
const themeToggleBtn = document.getElementById("theme-toggle");
const btnLogout = document.getElementById("btn-logout");
const liveAnnouncer = document.getElementById("live-announcer");

const viewChecking = document.getElementById("view-checking");
const viewLogin = document.getElementById("view-login");
const viewDashboard = document.getElementById("view-dashboard");

const loginForm = document.getElementById("login-form");
const adminEmailInput = document.getElementById("admin-email");
const adminPasswordInput = document.getElementById("admin-password");
const loginErrorEl = document.getElementById("login-error");
const btnLogin = document.getElementById("btn-login");

const adminAccountInfo = document.getElementById("admin-account-info");
const resultsToolbarActions = document.getElementById("results-toolbar-actions");
const btnRefresh = document.getElementById("btn-refresh");
const btnExportCsv = document.getElementById("btn-export-csv");

const tabBtnResults = document.getElementById("tab-btn-results");
const tabBtnManage = document.getElementById("tab-btn-manage");
const tabPanelResults = document.getElementById("tab-panel-results");
const tabPanelManage = document.getElementById("tab-panel-manage");

const btnReloadQuizConfig = document.getElementById("btn-reload-quiz-config");
const settingsStatusBanner = document.getElementById("settings-status-banner");
const settingsForm = document.getElementById("settings-form");
const settingQuizTitleInput = document.getElementById("setting-quiz-title");
const settingQuizSubtitleInput = document.getElementById("setting-quiz-subtitle");
const settingTimeInput = document.getElementById("setting-time-per-question");
const btnSaveSettings = document.getElementById("btn-save-settings");

const questionsGlobalStatus = document.getElementById("questions-global-status");
const questionsEditorList = document.getElementById("questions-editor-list");
const btnSaveAllQuestions = document.getElementById("btn-save-all-questions");
const btnSaveAllQuestionsBottom = document.getElementById("btn-save-all-questions-bottom");

const statUniqueStudents = document.getElementById("stat-unique-students");
const statTotalAttempts = document.getElementById("stat-total-attempts");
const statAvgScore = document.getElementById("stat-avg-score");
const statMaxScore = document.getElementById("stat-max-score");
const statMinScore = document.getElementById("stat-min-score");

const searchInput = document.getElementById("search-student");
const sortSelect = document.getElementById("sort-results");
const btnClearSearch = document.getElementById("btn-clear-search");

const tableStateBox = document.getElementById("table-state-box");
const tableStateTitle = document.getElementById("table-state-title");
const tableStateDesc = document.getElementById("table-state-desc");
const tableCard = document.getElementById("table-card");
const resultsTbody = document.getElementById("results-tbody");

// Elemen Modal Detail
const detailDialog = document.getElementById("detail-dialog");
const btnCloseDetailTop = document.getElementById("btn-close-detail-top");
const btnCloseDetailBottom = document.getElementById("btn-close-detail-bottom");
const detailMetaContainer = document.getElementById("detail-meta-container");
const detailStateBox = document.getElementById("detail-state-box");
const detailStateText = document.getElementById("detail-state-text");
const detailAnswersContainer = document.getElementById("detail-answers-container");

// Elemen Modal Hapus
const deleteDialog = document.getElementById("delete-dialog");
const deleteDialogMessage = document.getElementById("delete-dialog-message");
const deleteDialogError = document.getElementById("delete-dialog-error");
const btnCancelDelete = document.getElementById("btn-cancel-delete");
const btnConfirmDelete = document.getElementById("btn-confirm-delete");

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
    // Abaikan jika localStorage dibatasi browser.
  }
  syncThemeButton();
});

function announce(message) {
  liveAnnouncer.textContent = "";
  requestAnimationFrame(() => {
    liveAnnouncer.textContent = message;
  });
}

function setActiveView(viewName) {
  viewChecking.hidden = viewName !== "checking";
  viewLogin.hidden = viewName !== "login";
  viewDashboard.hidden = !(viewName === "dashboard" && adminState.isVerifiedAdmin);
  btnLogout.hidden = !(viewName === "dashboard" && adminState.isVerifiedAdmin);
}

function showLoginError(message) {
  if (!message) {
    loginErrorEl.textContent = "";
    loginErrorEl.hidden = true;
    return;
  }
  loginErrorEl.textContent = message;
  loginErrorEl.hidden = false;
}

function formatDateTime(isoString) {
  if (!isoString) return "-";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(dt);
}

function calculateDurationSeconds(startedAt, finishedAt) {
  if (!startedAt || !finishedAt) return 0;
  const startMs = new Date(startedAt).getTime();
  const endMs = new Date(finishedAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 0;
  return Math.max(0, Math.round((endMs - startMs) / 1000));
}

function getRowDurationSeconds(row) {
  return calculateDurationSeconds(row.started_at, row.finished_at || row.created_at);
}

function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (sec < 60) {
    return `${sec} dtk`;
  }
  const minutes = Math.floor(sec / 60);
  const remSeconds = sec % 60;
  return remSeconds > 0 ? `${minutes} mnt ${remSeconds} dtk` : `${minutes} mnt`;
}

async function verifyAdminProfile(user) {
  if (!user || !supabase) return { ok: false, reason: "Sesi pengguna tidak ditemukan." };

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      reason: `Gagal memverifikasi tabel profiles: ${error.message}`
    };
  }

  if (!profile || profile.role !== "admin") {
    return {
      ok: false,
      reason: "Akses ditolak: Akun ini tidak memiliki role = 'admin' pada tabel profiles."
    };
  }

  return { ok: true, email: profile.email || user.email || "" };
}

async function checkInitialSession() {
  setActiveView("checking");

  if (!isSupabaseConfigured || !supabase) {
    adminState.isVerifiedAdmin = false;
    setActiveView("login");
    showLoginError(
      "Konfigurasi Supabase belum diisi di js/config.js. Masukkan SUPABASE_URL dan SUPABASE_ANON_KEY terlebih dahulu."
    );
    btnLogin.disabled = true;
    return;
  }

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) {
      adminState.isVerifiedAdmin = false;
      setActiveView("login");
      return;
    }

    const check = await verifyAdminProfile(data.session.user);
    if (!check.ok) {
      await supabase.auth.signOut();
      adminState.isVerifiedAdmin = false;
      setActiveView("login");
      showLoginError(check.reason);
      return;
    }

    enterAdminDashboard(check.email);
  } catch (err) {
    adminState.isVerifiedAdmin = false;
    setActiveView("login");
    showLoginError(
      `Terjadi kendala saat memeriksa sesi: ${err && err.message ? err.message : "Tidak diketahui"}`
    );
  }
}

function enterAdminDashboard(email) {
  adminState.isVerifiedAdmin = true;
  adminState.adminEmail = email;
  adminAccountInfo.textContent = email ? `Login sebagai: ${email}` : "Login sebagai Admin";
  showLoginError("");
  setActiveView("dashboard");
  switchDashboardTab(adminState.activeTab);
  fetchGameResults();
  fetchQuizConfig();
}

function updateSummaryStats() {
  const rows = adminState.allResults;
  const totalAttempts = rows.length;

  const uniqueNames = new Set(
    rows
      .map((r) => (r.student_name || "").trim().toLowerCase())
      .filter((name) => name.length > 0)
  );

  statUniqueStudents.textContent = String(uniqueNames.size);
  statTotalAttempts.textContent = String(totalAttempts);

  if (totalAttempts === 0) {
    statAvgScore.textContent = "-";
    statMaxScore.textContent = "-";
    statMinScore.textContent = "-";
    btnExportCsv.disabled = true;
    return;
  }

  let sum = 0;
  let max = -Infinity;
  let min = Infinity;

  rows.forEach((r) => {
    const s = Number(r.total_score) || 0;
    sum += s;
    if (s > max) max = s;
    if (s < min) min = s;
  });

  const avg = sum / totalAttempts;
  statAvgScore.textContent = Number.isInteger(avg)
    ? String(avg)
    : avg.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  statMaxScore.textContent = String(max);
  statMinScore.textContent = String(min);
}

function showTableState(mode, title, description) {
  tableCard.hidden = true;
  tableStateBox.hidden = false;
  tableStateBox.className = mode === "error" ? "state-box is-error" : "state-box";
  tableStateTitle.textContent = title;
  tableStateDesc.textContent = description;
}

function applyFilterAndSort() {
  const keyword = adminState.searchQuery.trim().toLowerCase();
  btnClearSearch.hidden = keyword.length === 0;

  const filtered = adminState.allResults.filter((row) => {
    if (!keyword) return true;
    return (row.student_name || "").toLowerCase().includes(keyword);
  });

  filtered.sort((a, b) => {
    const timeA = new Date(a.finished_at || a.created_at || 0).getTime();
    const timeB = new Date(b.finished_at || b.created_at || 0).getTime();
    const durA = getRowDurationSeconds(a);
    const durB = getRowDurationSeconds(b);

    if (adminState.sortBy === "highest") {
      const diff = (Number(b.total_score) || 0) - (Number(a.total_score) || 0);
      return diff !== 0 ? diff : timeB - timeA;
    }
    if (adminState.sortBy === "lowest") {
      const diff = (Number(a.total_score) || 0) - (Number(b.total_score) || 0);
      return diff !== 0 ? diff : timeB - timeA;
    }
    if (adminState.sortBy === "fastest") {
      const durDiff = durA - durB;
      return durDiff !== 0 ? durDiff : timeB - timeA;
    }
    if (adminState.sortBy === "highest_fastest") {
      const scoreDiff = (Number(b.total_score) || 0) - (Number(a.total_score) || 0);
      if (scoreDiff !== 0) return scoreDiff;
      const durDiff = durA - durB;
      return durDiff !== 0 ? durDiff : timeB - timeA;
    }
    return timeB - timeA;
  });

  adminState.displayedResults = filtered;
  btnExportCsv.disabled = filtered.length === 0;
  renderResultsTable();
}

function renderResultsTable() {
  resultsTbody.innerHTML = "";

  if (adminState.allResults.length === 0) {
    showTableState(
      "empty",
      "Belum Ada Hasil Permainan",
      "Tabel akan terisi secara otomatis setelah siswa menyelesaikan 5 sesi permainan di halaman utama."
    );
    return;
  }

  if (adminState.displayedResults.length === 0) {
    showTableState(
      "empty",
      "Nama Siswa Tidak Ditemukan",
      `Tidak ada hasil permainan yang cocok dengan pencarian "${adminState.searchQuery.trim()}". Tekan tombol Reset Pencarian untuk menampilkan seluruh data.`
    );
    return;
  }

  tableStateBox.hidden = true;
  tableCard.hidden = false;

  adminState.displayedResults.forEach((row, index) => {
    const tr = document.createElement("tr");

    const tdNo = document.createElement("td");
    tdNo.className = "num-cell";
    tdNo.textContent = String(index + 1);

    const tdName = document.createElement("td");
    tdName.style.fontWeight = "700";
    tdName.textContent = row.student_name || "-";

    const s1 = document.createElement("td");
    s1.className = "num-cell";
    s1.textContent = String(row.session_1_score ?? 0);

    const s2 = document.createElement("td");
    s2.className = "num-cell";
    s2.textContent = String(row.session_2_score ?? 0);

    const s3 = document.createElement("td");
    s3.className = "num-cell";
    s3.textContent = String(row.session_3_score ?? 0);

    const s4 = document.createElement("td");
    s4.className = "num-cell";
    s4.textContent = String(row.session_4_score ?? 0);

    const s5 = document.createElement("td");
    s5.className = "num-cell";
    s5.textContent = String(row.session_5_score ?? 0);

    const tdTotal = document.createElement("td");
    const totalPill = document.createElement("span");
    totalPill.className = "total-pill";
    totalPill.textContent = String(row.total_score ?? 0);
    tdTotal.appendChild(totalPill);

    const tdDuration = document.createElement("td");
    tdDuration.className = "num-cell";
    tdDuration.textContent = formatDuration(getRowDurationSeconds(row));

    const tdSummary = document.createElement("td");
    tdSummary.className = "num-cell";
    tdSummary.textContent = `${row.correct_count ?? 0} / ${row.wrong_count ?? 0} / ${row.unanswered_count ?? 0}`;

    const tdDate = document.createElement("td");
    tdDate.className = "num-cell";
    tdDate.textContent = formatDateTime(row.finished_at || row.created_at);

    const tdActions = document.createElement("td");
    const actionWrap = document.createElement("div");
    actionWrap.className = "row-actions";

    const btnDetail = document.createElement("button");
    btnDetail.type = "button";
    btnDetail.className = "btn btn-outline btn-compact";
    btnDetail.textContent = "Detail";
    btnDetail.setAttribute("aria-label", `Lihat detail jawaban ${row.student_name}`);
    btnDetail.addEventListener("click", () => openDetailModal(row));

    const btnDelete = document.createElement("button");
    btnDelete.type = "button";
    btnDelete.className = "btn btn-danger btn-compact";
    btnDelete.textContent = "Hapus";
    btnDelete.setAttribute("aria-label", `Hapus hasil ${row.student_name}`);
    btnDelete.addEventListener("click", () => openDeleteModal(row));

    actionWrap.append(btnDetail, btnDelete);
    tdActions.appendChild(actionWrap);

    tr.append(tdNo, tdName, s1, s2, s3, s4, s5, tdTotal, tdDuration, tdSummary, tdDate, tdActions);
    resultsTbody.appendChild(tr);
  });
}

async function fetchGameResults() {
  if (!adminState.isVerifiedAdmin || !supabase || adminState.isLoadingResults) return;

  adminState.isLoadingResults = true;
  btnRefresh.disabled = true;
  showTableState("loading", "Memuat Data Nilai...", "Mengambil rekap hasil permainan dari tabel game_results.");

  try {
    const { data, error } = await supabase
      .from("game_results")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    adminState.allResults = Array.isArray(data) ? data : [];
    updateSummaryStats();
    applyFilterAndSort();
    announce(`Data berhasil dimuat: ${adminState.allResults.length} percobaan.`);
  } catch (err) {
    showTableState(
      "error",
      "Gagal Memuat Data Hasil Permainan",
      `Pastikan kebijakan RLS tabel game_results sudah dijalankan di Supabase (${err && err.message ? err.message : "Error tidak diketahui"}). Tekan tombol Muat Ulang Data untuk mencoba lagi.`
    );
  } finally {
    adminState.isLoadingResults = false;
    btnRefresh.disabled = false;
  }
}

function createMetaItem(label, value) {
  const box = document.createElement("div");
  box.className = "detail-meta-item";

  const lbl = document.createElement("span");
  lbl.className = "detail-meta-label";
  lbl.textContent = label;

  const val = document.createElement("span");
  val.className = "detail-meta-val";
  val.textContent = value;

  box.append(lbl, val);
  return box;
}

async function openDetailModal(row) {
  detailMetaContainer.innerHTML = "";
  detailAnswersContainer.innerHTML = "";

  const durationSec = getRowDurationSeconds(row);

  detailMetaContainer.append(
    createMetaItem("Nama Siswa", row.student_name || "-"),
    createMetaItem("Tanggal Pengerjaan", formatDateTime(row.finished_at || row.created_at)),
    createMetaItem("Durasi Pengerjaan", formatDuration(durationSec)),
    createMetaItem("Total Skor", `${row.total_score ?? 0} / 100`)
  );

  detailStateBox.className = "state-box";
  detailStateText.textContent = "Memuat rincian jawaban Sesi 1 s.d. Sesi 5...";
  detailStateBox.hidden = false;

  if (!detailDialog.open) {
    detailDialog.showModal();
  }

  try {
    const { data, error } = await supabase
      .from("game_answers")
      .select("*")
      .eq("result_id", row.id)
      .order("session_number", { ascending: true });

    if (error) {
      throw error;
    }

    const answers = Array.isArray(data) ? data : [];
    if (answers.length === 0) {
      detailStateText.textContent = "Rincian jawaban tidak ditemukan pada tabel game_answers untuk percobaan ini.";
      return;
    }

    detailStateBox.hidden = true;

    answers.forEach((ans) => {
      const card = document.createElement("div");
      card.className = `detail-answer-card ${ans.is_correct ? "is-ok" : "is-err"}`;

      const head = document.createElement("div");
      head.className = "detail-answer-head";

      const sessionTitle = document.createElement("span");
      const topic = TOPIC_BY_SESSION[ans.session_number] || "";
      sessionTitle.textContent = topic
        ? `Sesi ${ans.session_number}: ${topic}`
        : `Sesi ${ans.session_number}`;

      const sessionScore = document.createElement("span");
      sessionScore.textContent = `${ans.score ?? 0} Poin`;

      head.append(sessionTitle, sessionScore);

      const meta = document.createElement("div");
      meta.className = "detail-answer-meta";

      const chosenText =
        ans.is_timeout || !ans.selected_answer
          ? "Jawaban Siswa: Waktu Habis"
          : `Jawaban Siswa: ${ans.selected_answer}`;

      const keyText = `Kunci Jawaban: ${ans.correct_answer || "-"}`;

      const statusText = ans.is_timeout
        ? "Status: Waktu Habis (Salah)"
        : ans.is_correct
        ? "Status: Benar"
        : "Status: Salah";

      [chosenText, keyText, statusText].forEach((txt) => {
        const span = document.createElement("span");
        span.textContent = txt;
        meta.appendChild(span);
      });

      card.append(head, meta);
      detailAnswersContainer.appendChild(card);
    });
  } catch (err) {
    detailStateBox.className = "state-box is-error";
    detailStateText.textContent = `Gagal memuat rincian jawaban: ${err && err.message ? err.message : "Error tidak diketahui"}`;
    detailStateBox.hidden = false;
  }
}

function openDeleteModal(row) {
  adminState.pendingDeleteRow = row;
  deleteDialogMessage.textContent = `Apakah Anda yakin ingin menghapus data hasil permainan atas nama "${row.student_name}" (Total Skor: ${row.total_score})? Seluruh rincian jawaban sesi pada percobaan ini juga akan ikut terhapus secara permanen.`;
  deleteDialogError.hidden = true;
  deleteDialogError.textContent = "";
  btnConfirmDelete.disabled = false;

  if (!deleteDialog.open) {
    deleteDialog.showModal();
  }
}

async function confirmDeleteRow() {
  const row = adminState.pendingDeleteRow;
  if (!row || adminState.isDeleting || !supabase) return;

  adminState.isDeleting = true;
  btnConfirmDelete.disabled = true;
  btnCancelDelete.disabled = true;
  deleteDialogError.hidden = true;

  try {
    const { error } = await supabase
      .from("game_results")
      .delete()
      .eq("id", row.id);

    if (error) {
      throw error;
    }

    adminState.allResults = adminState.allResults.filter((item) => item.id !== row.id);
    adminState.pendingDeleteRow = null;
    deleteDialog.close();

    updateSummaryStats();
    applyFilterAndSort();
    announce(`Data milik ${row.student_name} berhasil dihapus.`);
  } catch (err) {
    deleteDialogError.textContent = `Gagal menghapus data: ${err && err.message ? err.message : "Error tidak diketahui"}`;
    deleteDialogError.hidden = false;
  } finally {
    adminState.isDeleting = false;
    btnConfirmDelete.disabled = false;
    btnCancelDelete.disabled = false;
  }
}

function escapeCsvCell(value, delimiter = ";") {
  const str = String(value ?? "");
  if (str.includes('"') || str.includes(delimiter) || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function exportDisplayedResultsToCsv() {
  const rows = adminState.displayedResults;
  if (rows.length === 0) return;

  const delimiter = ";";
  const headers = [
    "No",
    "Nama Siswa",
    "Sesi 1",
    "Sesi 2",
    "Sesi 3",
    "Sesi 4",
    "Sesi 5",
    "Total Skor",
    "Jumlah Benar",
    "Jumlah Salah",
    "Tidak Dijawab",
    "Durasi (Detik)",
    "Waktu Mulai",
    "Waktu Selesai"
  ];

  const lines = [headers.map((h) => escapeCsvCell(h, delimiter)).join(delimiter)];

  rows.forEach((row, index) => {
    const durationSec = getRowDurationSeconds(row);
    const cells = [
      index + 1,
      row.student_name || "",
      row.session_1_score ?? 0,
      row.session_2_score ?? 0,
      row.session_3_score ?? 0,
      row.session_4_score ?? 0,
      row.session_5_score ?? 0,
      row.total_score ?? 0,
      row.correct_count ?? 0,
      row.wrong_count ?? 0,
      row.unanswered_count ?? 0,
      durationSec,
      formatDateTime(row.started_at),
      formatDateTime(row.finished_at || row.created_at)
    ];
    lines.push(cells.map((c) => escapeCsvCell(c, delimiter)).join(delimiter));
  });

  // Sertakan UTF-8 BOM (\uFEFF) agar Microsoft Excel langsung membaca kolom & karakter dengan tepat
  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const now = new Date();
  const dateStamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;

  const link = document.createElement("a");
  link.href = url;
  link.download = `rekap-coulomb-challenge-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  announce(`Berhasil mengunduh ${rows.length} baris rekap CSV.`);
}

// Navigasi Tab Dashboard Admin
function switchDashboardTab(tabName) {
  const isManage = tabName === "manage";
  adminState.activeTab = isManage ? "manage" : "results";

  tabBtnResults.classList.toggle("is-active", !isManage);
  tabBtnResults.setAttribute("aria-selected", String(!isManage));
  tabBtnManage.classList.toggle("is-active", isManage);
  tabBtnManage.setAttribute("aria-selected", String(isManage));

  tabPanelResults.hidden = isManage;
  tabPanelManage.hidden = !isManage;
  if (resultsToolbarActions) {
    resultsToolbarActions.hidden = isManage;
  }
}

function setNotice(el, mode, message) {
  if (!el) return;
  if (!message) {
    el.hidden = true;
    el.textContent = "";
    el.className = "admin-notice";
    return;
  }
  el.className = `admin-notice is-${mode}`;
  el.textContent = message;
  el.hidden = false;
}

function buildFallbackQuestionRows() {
  return QUESTIONS.map((q) => ({
    id: null,
    session_number: q.sessionNumber,
    session_title: q.topic,
    question_text: q.question,
    option_a: q.options.A,
    option_b: q.options.B,
    option_c: q.options.C,
    option_d: q.options.D,
    correct_answer: q.correctAnswer,
    explanation: q.explanation
  }));
}

function syncTopicsFromQuestions() {
  adminState.quizQuestions.forEach((q) => {
    if (q.session_number && q.session_title) {
      TOPIC_BY_SESSION[q.session_number] = q.session_title;
    }
  });
}

function populateSettingsForm() {
  settingQuizTitleInput.value = adminState.quizSettings.quiz_title || "";
  settingQuizSubtitleInput.value = adminState.quizSettings.quiz_subtitle || "";
  settingTimeInput.value = String(adminState.quizSettings.time_per_question ?? 15);
}

function createEditorField({ id, label, type = "text", value = "", required = true }) {
  const wrap = document.createElement("div");
  wrap.className = "form-field";

  const lbl = document.createElement("label");
  lbl.className = "field-label";
  lbl.htmlFor = id;
  lbl.textContent = label;

  let inputEl;
  if (type === "textarea") {
    inputEl = document.createElement("textarea");
    inputEl.className = "textarea-input";
    inputEl.value = value;
  } else if (type === "select") {
    inputEl = document.createElement("select");
    inputEl.className = "select-input";
    ["A", "B", "C", "D"].forEach((optKey) => {
      const opt = document.createElement("option");
      opt.value = optKey;
      opt.textContent = `Pilihan ${optKey}`;
      inputEl.appendChild(opt);
    });
    inputEl.value = ["A", "B", "C", "D"].includes(value) ? value : "A";
  } else {
    inputEl = document.createElement("input");
    inputEl.type = "text";
    inputEl.className = "text-input";
    inputEl.value = value;
  }

  inputEl.id = id;
  if (required) {
    inputEl.required = true;
  }

  wrap.append(lbl, inputEl);
  return { wrap, inputEl };
}

function renderQuestionEditors() {
  questionsEditorList.innerHTML = "";

  adminState.quizQuestions.forEach((q) => {
    const sNum = q.session_number;
    const card = document.createElement("article");
    card.className = "question-editor-card";
    card.dataset.sessionNumber = String(sNum);

    const head = document.createElement("div");
    head.className = "question-editor-head";

    const badge = document.createElement("span");
    badge.className = "question-editor-badge";
    badge.textContent = `Sesi ${sNum}`;

    const btnSaveSingle = document.createElement("button");
    btnSaveSingle.type = "button";
    btnSaveSingle.className = "btn btn-primary btn-compact";
    btnSaveSingle.textContent = "Simpan Soal Sesi Ini";
    btnSaveSingle.id = `btn-save-question-${sNum}`;

    head.append(badge, btnSaveSingle);

    const cardNotice = document.createElement("div");
    cardNotice.id = `question-status-${sNum}`;
    cardNotice.className = "admin-notice";
    cardNotice.setAttribute("role", "status");
    cardNotice.setAttribute("aria-live", "polite");
    cardNotice.hidden = true;

    const metaGrid = document.createElement("div");
    metaGrid.className = "question-meta-grid";
    const fTitle = createEditorField({
      id: `q-${sNum}-title`,
      label: "Judul Materi Sesi",
      value: q.session_title || ""
    });
    const fAnswer = createEditorField({
      id: `q-${sNum}-answer`,
      label: "Kunci Jawaban",
      type: "select",
      value: q.correct_answer || "A"
    });
    metaGrid.append(fTitle.wrap, fAnswer.wrap);

    const fQuestion = createEditorField({
      id: `q-${sNum}-text`,
      label: "Teks Pertanyaan",
      type: "textarea",
      value: q.question_text || ""
    });

    const optGrid = document.createElement("div");
    optGrid.className = "question-options-grid";
    const fOptA = createEditorField({ id: `q-${sNum}-a`, label: "Pilihan A", value: q.option_a || "" });
    const fOptB = createEditorField({ id: `q-${sNum}-b`, label: "Pilihan B", value: q.option_b || "" });
    const fOptC = createEditorField({ id: `q-${sNum}-c`, label: "Pilihan C", value: q.option_c || "" });
    const fOptD = createEditorField({ id: `q-${sNum}-d`, label: "Pilihan D", value: q.option_d || "" });
    optGrid.append(fOptA.wrap, fOptB.wrap, fOptC.wrap, fOptD.wrap);

    const fExplanation = createEditorField({
      id: `q-${sNum}-explanation`,
      label: "Pembahasan",
      type: "textarea",
      value: q.explanation || ""
    });

    btnSaveSingle.addEventListener("click", () => {
      saveSingleQuestion(sNum);
    });

    card.append(head, cardNotice, metaGrid, fQuestion.wrap, optGrid, fExplanation.wrap);
    questionsEditorList.appendChild(card);
  });
}

async function fetchQuizConfig() {
  if (!adminState.isVerifiedAdmin || !supabase || adminState.isLoadingQuizConfig) return;

  adminState.isLoadingQuizConfig = true;
  if (btnReloadQuizConfig) btnReloadQuizConfig.disabled = true;
  setNotice(settingsStatusBanner, "info", "Memuat pengaturan kuis dari database...");
  setNotice(questionsGlobalStatus, "info", "Memuat daftar soal dari database...");

  try {
    const [settingsRes, questionsRes] = await Promise.all([
      supabase.from("quiz_settings").select("*").limit(1).maybeSingle(),
      supabase
        .from("quiz_questions")
        .select("*")
        .order("session_number", { ascending: true })
        .limit(5)
    ]);

    if (settingsRes.error) {
      throw settingsRes.error;
    }
    if (questionsRes.error) {
      throw questionsRes.error;
    }

    if (settingsRes.data) {
      adminState.quizSettingsId = settingsRes.data.id ?? null;
      adminState.quizSettings = {
        quiz_title: settingsRes.data.quiz_title || DEFAULT_QUIZ_SETTINGS.quiz_title,
        quiz_subtitle: settingsRes.data.quiz_subtitle || DEFAULT_QUIZ_SETTINGS.quiz_subtitle,
        time_per_question: Number(settingsRes.data.time_per_question) || DEFAULT_QUIZ_SETTINGS.time_per_question
      };
    } else {
      adminState.quizSettingsId = null;
      adminState.quizSettings = { ...DEFAULT_QUIZ_SETTINGS };
    }

    const fallbackRows = buildFallbackQuestionRows();
    const dbRows = Array.isArray(questionsRes.data) ? questionsRes.data : [];
    const bySession = new Map(dbRows.map((row) => [Number(row.session_number), row]));

    adminState.quizQuestions = [1, 2, 3, 4, 5].map((sNum) => {
      const dbRow = bySession.get(sNum);
      if (dbRow) {
        return {
          id: dbRow.id ?? null,
          session_number: sNum,
          session_title: dbRow.session_title || "",
          question_text: dbRow.question_text || "",
          option_a: dbRow.option_a || "",
          option_b: dbRow.option_b || "",
          option_c: dbRow.option_c || "",
          option_d: dbRow.option_d || "",
          correct_answer: String(dbRow.correct_answer || "A").toUpperCase(),
          explanation: dbRow.explanation || ""
        };
      }
      return fallbackRows[sNum - 1];
    });

    syncTopicsFromQuestions();
    populateSettingsForm();
    renderQuestionEditors();
    setNotice(settingsStatusBanner, "", "");
    setNotice(questionsGlobalStatus, "", "");
  } catch (err) {
    const msg = err && err.message ? err.message : "Error tidak diketahui";
    setNotice(settingsStatusBanner, "error", `Gagal memuat pengaturan kuis: ${msg}`);
    setNotice(questionsGlobalStatus, "error", `Gagal memuat soal kuis: ${msg}`);
    if (adminState.quizQuestions.length === 0) {
      adminState.quizQuestions = buildFallbackQuestionRows();
      populateSettingsForm();
      renderQuestionEditors();
    }
  } finally {
    adminState.isLoadingQuizConfig = false;
    if (btnReloadQuizConfig) btnReloadQuizConfig.disabled = false;
  }
}

async function saveQuizSettings() {
  if (!adminState.isVerifiedAdmin || !supabase || adminState.isSavingSettings) return;

  const quizTitle = settingQuizTitleInput.value.trim();
  const quizSubtitle = settingQuizSubtitleInput.value.trim();
  const rawTime = Number(settingTimeInput.value);

  if (!quizTitle) {
    setNotice(settingsStatusBanner, "error", "Judul Kuis tidak boleh kosong.");
    settingQuizTitleInput.focus();
    return;
  }
  if (!quizSubtitle) {
    setNotice(settingsStatusBanner, "error", "Subjudul Kuis tidak boleh kosong.");
    settingQuizSubtitleInput.focus();
    return;
  }
  if (!Number.isInteger(rawTime) || rawTime < 5 || rawTime > 120) {
    setNotice(
      settingsStatusBanner,
      "error",
      "Durasi waktu per soal harus berupa bilangan bulat antara 5 hingga 120 detik."
    );
    settingTimeInput.focus();
    return;
  }

  adminState.isSavingSettings = true;
  btnSaveSettings.disabled = true;
  btnSaveSettings.textContent = "Menyimpan...";
  setNotice(settingsStatusBanner, "info", "Menyimpan pengaturan kuis ke database...");

  const payload = {
    quiz_title: quizTitle,
    quiz_subtitle: quizSubtitle,
    time_per_question: rawTime
  };

  try {
    let savedData;
    if (adminState.quizSettingsId !== null) {
      const { data, error } = await supabase
        .from("quiz_settings")
        .update(payload)
        .eq("id", adminState.quizSettingsId)
        .select()
        .single();
      if (error) throw error;
      savedData = data;
    } else {
      const { data, error } = await supabase
        .from("quiz_settings")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      savedData = data;
    }

    if (savedData && savedData.id !== undefined) {
      adminState.quizSettingsId = savedData.id;
    }
    adminState.quizSettings = payload;
    setNotice(settingsStatusBanner, "success", "Pengaturan umum kuis berhasil disimpan.");
    announce("Pengaturan umum kuis berhasil disimpan.");
  } catch (err) {
    const msg = err && err.message ? err.message : "Error tidak diketahui";
    setNotice(settingsStatusBanner, "error", `Gagal menyimpan pengaturan kuis: ${msg}`);
  } finally {
    adminState.isSavingSettings = false;
    btnSaveSettings.disabled = false;
    btnSaveSettings.textContent = "Simpan Pengaturan";
  }
}

function readQuestionPayloadFromDom(sessionNumber) {
  const titleEl = document.getElementById(`q-${sessionNumber}-title`);
  const textEl = document.getElementById(`q-${sessionNumber}-text`);
  const optAEl = document.getElementById(`q-${sessionNumber}-a`);
  const optBEl = document.getElementById(`q-${sessionNumber}-b`);
  const optCEl = document.getElementById(`q-${sessionNumber}-c`);
  const optDEl = document.getElementById(`q-${sessionNumber}-d`);
  const answerEl = document.getElementById(`q-${sessionNumber}-answer`);
  const explanationEl = document.getElementById(`q-${sessionNumber}-explanation`);

  const payload = {
    session_number: sessionNumber,
    session_title: titleEl.value.trim(),
    question_text: textEl.value.trim(),
    option_a: optAEl.value.trim(),
    option_b: optBEl.value.trim(),
    option_c: optCEl.value.trim(),
    option_d: optDEl.value.trim(),
    correct_answer: String(answerEl.value || "").trim().toUpperCase(),
    explanation: explanationEl.value.trim()
  };

  const checks = [
    [!payload.session_title, "Judul Materi Sesi wajib diisi.", titleEl],
    [!payload.question_text, "Teks Pertanyaan wajib diisi.", textEl],
    [!payload.option_a, "Pilihan A wajib diisi.", optAEl],
    [!payload.option_b, "Pilihan B wajib diisi.", optBEl],
    [!payload.option_c, "Pilihan C wajib diisi.", optCEl],
    [!payload.option_d, "Pilihan D wajib diisi.", optDEl],
    [!["A", "B", "C", "D"].includes(payload.correct_answer), "Kunci Jawaban harus A, B, C, atau D.", answerEl],
    [!payload.explanation, "Pembahasan wajib diisi.", explanationEl]
  ];

  for (const [invalid, message, focusEl] of checks) {
    if (invalid) {
      return { valid: false, error: message, focusEl };
    }
  }

  return { valid: true, payload };
}

async function upsertQuestionRow(questionObj, payload) {
  if (questionObj && questionObj.id !== null && questionObj.id !== undefined) {
    const { data, error } = await supabase
      .from("quiz_questions")
      .update(payload)
      .eq("id", questionObj.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from("quiz_questions")
    .upsert(payload, { onConflict: "session_number" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

async function saveSingleQuestion(sessionNumber) {
  if (!adminState.isVerifiedAdmin || !supabase || adminState.isSavingQuestions) return;

  const statusEl = document.getElementById(`question-status-${sessionNumber}`);
  const btn = document.getElementById(`btn-save-question-${sessionNumber}`);
  const validation = readQuestionPayloadFromDom(sessionNumber);

  if (!validation.valid) {
    setNotice(statusEl, "error", validation.error);
    validation.focusEl.focus();
    return;
  }

  const index = adminState.quizQuestions.findIndex((q) => q.session_number === sessionNumber);
  const existing = index >= 0 ? adminState.quizQuestions[index] : null;

  adminState.isSavingQuestions = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Menyimpan...";
  }
  setNotice(statusEl, "info", `Menyimpan soal Sesi ${sessionNumber}...`);

  try {
    const saved = await upsertQuestionRow(existing, validation.payload);
    if (index >= 0) {
      adminState.quizQuestions[index] = {
        ...validation.payload,
        id: saved && saved.id !== undefined ? saved.id : existing.id
      };
    }
    syncTopicsFromQuestions();
    setNotice(statusEl, "success", `Soal Sesi ${sessionNumber} berhasil disimpan.`);
    announce(`Soal Sesi ${sessionNumber} berhasil disimpan.`);
  } catch (err) {
    const msg = err && err.message ? err.message : "Error tidak diketahui";
    setNotice(statusEl, "error", `Gagal menyimpan soal Sesi ${sessionNumber}: ${msg}`);
  } finally {
    adminState.isSavingQuestions = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Simpan Soal Sesi Ini";
    }
  }
}

async function saveAllQuestions() {
  if (!adminState.isVerifiedAdmin || !supabase || adminState.isSavingQuestions) return;

  const validatedItems = [];
  for (const q of adminState.quizQuestions) {
    const sNum = q.session_number;
    const statusEl = document.getElementById(`question-status-${sNum}`);
    const validation = readQuestionPayloadFromDom(sNum);
    if (!validation.valid) {
      setNotice(statusEl, "error", validation.error);
      setNotice(
        questionsGlobalStatus,
        "error",
        `Periksa kembali isian pada Sesi ${sNum}: ${validation.error}`
      );
      validation.focusEl.focus();
      return;
    }
    setNotice(statusEl, "", "");
    validatedItems.push({ existing: q, payload: validation.payload });
  }

  adminState.isSavingQuestions = true;
  btnSaveAllQuestions.disabled = true;
  btnSaveAllQuestionsBottom.disabled = true;
  btnSaveAllQuestions.textContent = "Menyimpan Semua...";
  btnSaveAllQuestionsBottom.textContent = "Menyimpan Semua...";
  setNotice(questionsGlobalStatus, "info", "Menyimpan seluruh soal Sesi 1 s.d. Sesi 5...");

  try {
    for (let i = 0; i < validatedItems.length; i += 1) {
      const { existing, payload } = validatedItems[i];
      const saved = await upsertQuestionRow(existing, payload);
      adminState.quizQuestions[i] = {
        ...payload,
        id: saved && saved.id !== undefined ? saved.id : existing.id
      };
      const statusEl = document.getElementById(`question-status-${payload.session_number}`);
      setNotice(statusEl, "success", `Soal Sesi ${payload.session_number} tersimpan.`);
    }

    syncTopicsFromQuestions();
    setNotice(questionsGlobalStatus, "success", "Seluruh 5 soal (Sesi 1 s.d. Sesi 5) berhasil disimpan.");
    announce("Seluruh 5 soal berhasil disimpan.");
  } catch (err) {
    const msg = err && err.message ? err.message : "Error tidak diketahui";
    setNotice(questionsGlobalStatus, "error", `Gagal menyimpan semua perubahan: ${msg}`);
  } finally {
    adminState.isSavingQuestions = false;
    btnSaveAllQuestions.disabled = false;
    btnSaveAllQuestionsBottom.disabled = false;
    btnSaveAllQuestions.textContent = "Simpan Semua Perubahan";
    btnSaveAllQuestionsBottom.textContent = "Simpan Semua Perubahan";
  }
}

// Event Listeners Tab & Kelola Soal/Pengaturan
tabBtnResults.addEventListener("click", () => switchDashboardTab("results"));
tabBtnManage.addEventListener("click", () => switchDashboardTab("manage"));
btnReloadQuizConfig.addEventListener("click", () => fetchQuizConfig());
settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveQuizSettings();
});
btnSaveAllQuestions.addEventListener("click", () => saveAllQuestions());
btnSaveAllQuestionsBottom.addEventListener("click", () => saveAllQuestions());

// Event Listeners Login & Logout
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!isSupabaseConfigured || !supabase) {
    showLoginError("Isi SUPABASE_URL dan SUPABASE_ANON_KEY di js/config.js terlebih dahulu.");
    return;
  }

  const email = adminEmailInput.value.trim();
  const password = adminPasswordInput.value;

  if (!email || !password) {
    showLoginError("Email dan password wajib diisi.");
    if (!email) adminEmailInput.focus();
    else adminPasswordInput.focus();
    return;
  }

  showLoginError("");
  btnLogin.disabled = true;
  btnLogin.textContent = "MEMVERIFIKASI...";

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const msg =
        error.message && error.message.toLowerCase().includes("invalid login credentials")
          ? "Email atau password yang Anda masukkan salah."
          : `Gagal masuk: ${error.message}`;
      showLoginError(msg);
      return;
    }

    const check = await verifyAdminProfile(data.user);
    if (!check.ok) {
      await supabase.auth.signOut();
      adminState.isVerifiedAdmin = false;
      showLoginError(check.reason);
      return;
    }

    adminPasswordInput.value = "";
    enterAdminDashboard(check.email);
  } catch (err) {
    showLoginError(
      `Terjadi kesalahan jaringan saat login: ${err && err.message ? err.message : "Tidak diketahui"}`
    );
  } finally {
    btnLogin.disabled = false;
    btnLogin.textContent = "MASUK";
  }
});

btnLogout.addEventListener("click", async () => {
  if (supabase) {
    await supabase.auth.signOut();
  }
  adminState.isVerifiedAdmin = false;
  adminState.adminEmail = "";
  adminState.allResults = [];
  adminState.displayedResults = [];
  resultsTbody.innerHTML = "";
  setActiveView("login");
  adminEmailInput.focus();
  announce("Anda telah keluar dari sesi admin.");
});

// Event Listeners Filter, Sort, Refresh, CSV, & Modal
searchInput.addEventListener("input", () => {
  adminState.searchQuery = searchInput.value;
  applyFilterAndSort();
});

btnClearSearch.addEventListener("click", () => {
  searchInput.value = "";
  adminState.searchQuery = "";
  applyFilterAndSort();
  searchInput.focus();
});

sortSelect.addEventListener("change", () => {
  adminState.sortBy = sortSelect.value;
  applyFilterAndSort();
});

btnRefresh.addEventListener("click", () => {
  fetchGameResults();
});

btnExportCsv.addEventListener("click", () => {
  exportDisplayedResultsToCsv();
});

btnCloseDetailTop.addEventListener("click", () => detailDialog.close());
btnCloseDetailBottom.addEventListener("click", () => detailDialog.close());

detailDialog.addEventListener("click", (event) => {
  if (event.target === detailDialog) {
    detailDialog.close();
  }
});

btnCancelDelete.addEventListener("click", () => {
  adminState.pendingDeleteRow = null;
  deleteDialog.close();
});

btnConfirmDelete.addEventListener("click", () => {
  confirmDeleteRow();
});

deleteDialog.addEventListener("click", (event) => {
  if (event.target === deleteDialog && !adminState.isDeleting) {
    adminState.pendingDeleteRow = null;
    deleteDialog.close();
  }
});

// Inisialisasi
syncThemeButton();
checkInitialSession();
