/* ============================================================
   Gym Companion — logika aplikasi (vanilla JS)
   Bagian:
     1. Konstanta & state
     2. Pemuatan data (JSON)
     3. Deteksi hari
     4. Logika GIF lokal
     5. Render: Hari Ini / Latihan / Makan
     6. Checklist harian + "Selesai" per gerakan (localStorage)
     7. Navigasi tab
     8. Service worker
     9. Init
   ============================================================ */

/* ---------- 1. Konstanta & state ---------- */
// Index getDay() 0..6 -> nama hari (Inggris untuk cocok dengan key workouts.json)
const DAY_KEYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// Nama hari dalam Bahasa Indonesia untuk tampilan
const DAY_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

let workouts = null; // dari data/workouts.json
let meals = null;    // dari data/meals.json

/* ---------- 2. Pemuatan data ---------- */
// Ambil kedua file JSON. Service worker menyajikannya dari cache saat offline.
async function loadData() {
  const [w, m] = await Promise.all([
    fetch("data/workouts.json").then((r) => r.json()),
    fetch("data/meals.json").then((r) => r.json()),
  ]);
  workouts = w;
  meals = m;
}

/* ---------- 3. Deteksi hari ---------- */
function getTodayKey() {
  return DAY_KEYS[new Date().getDay()]; // mis. "Monday"
}
function getTodayNameID() {
  return DAY_ID[new Date().getDay()];   // mis. "Senin"
}

// Kunci localStorage harian, mis. "2026-06-22"
function getDateKey() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Tanggal lengkap untuk header, mis. "Senin, 22 Jun 2026"
function formatHeaderDate() {
  const d = new Date();
  return `${getTodayNameID()}, ${d.toLocaleDateString("id-ID", {
    day: "numeric", month: "short", year: "numeric",
  })}`;
}

/* ---------- 4. Logika GIF lokal ---------- */
// Ubah nama gerakan menjadi slug berkas, mis. "Barbell Bench Press" -> "barbell-bench-press"
function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Tentukan path GIF LOKAL untuk satu gerakan.
// - Jika field "gif" berisi path lokal (bukan http), pakai itu (tanpa "/" depan).
// - Jika kosong atau berupa URL eksternal (http/https), abaikan -> turunkan dari nama.
//   Ini menjamin TIDAK PERNAH hotlink ke sumber eksternal.
function gifPath(ex) {
  const g = (ex.gif || "").trim();
  if (g && !/^https?:/i.test(g)) {
    return g.replace(/^\/+/, ""); // "/assets/gifs/x.gif" -> "assets/gifs/x.gif"
  }
  return "assets/gifs/" + slugify(ex.name) + ".gif";
}

// Bangun blok GIF: autoplay + loop bawaan format .gif, tanpa suara.
function buildGifHtml(ex) {
  const src = gifPath(ex);
  return `<div class="gif-wrap">
      <img src="${src}" alt="Gerakan ${ex.name}" loading="lazy"
           onerror="this.style.display='none'">
    </div>`;
}

/* ---------- 5a. Render: Hari Ini ---------- */
function renderToday() {
  const day = workouts[getTodayKey()];

  const card = document.getElementById("today-workout");
  card.classList.toggle("rest", !!day.rest);
  if (day.rest) {
    card.innerHTML = `
      <div class="focus">Hari Istirahat</div>
      <div class="meta">Pulihkan tenaga, cukupi hidrasi & makan.</div>`;
  } else {
    card.innerHTML = `
      <div class="focus">${day.focus}</div>
      <div class="muscles">${day.muscles}</div>
      <div class="meta">${day.exercises.length} gerakan hari ini</div>
      <button class="go-workout" id="go-workout">Lihat latihan lengkap →</button>`;
    document.getElementById("go-workout").addEventListener("click", () => {
      activeDayFilter = getTodayKey();
      switchTab("workout");
      renderWorkout();
    });
  }

  renderTimeline(document.getElementById("today-meals"));
  renderProteinTotal(document.getElementById("today-protein-total"));
}

/* ---------- 5b. Render: Latihan (semua hari) ---------- */
let activeDayFilter = "ALL";

const WEEK_DAYS = [
  { key: "Monday", id: "Senin" },
  { key: "Tuesday", id: "Selasa" },
  { key: "Wednesday", id: "Rabu" },
  { key: "Thursday", id: "Kamis" },
  { key: "Friday", id: "Jumat" },
  { key: "Saturday", id: "Sabtu" },
  { key: "Sunday", id: "Minggu" }
];

function renderWorkout() {
  const heading = document.getElementById("workout-heading");
  const wrap = document.getElementById("workout-cards");
  const pillsWrap = document.getElementById("day-pills");
  const todayKey = getTodayKey();

  heading.textContent = "Jadwal Latihan Mingguan";

  // Render filter pills
  if (pillsWrap) {
    pillsWrap.innerHTML = "";

    const allBtn = document.createElement("button");
    allBtn.className = `day-pill ${activeDayFilter === "ALL" ? "active" : ""}`;
    allBtn.textContent = "Semua Hari";
    allBtn.addEventListener("click", () => {
      activeDayFilter = "ALL";
      renderWorkout();
    });
    pillsWrap.appendChild(allBtn);

    WEEK_DAYS.forEach((d) => {
      const isToday = d.key === todayKey;
      const btn = document.createElement("button");
      let cls = `day-pill ${activeDayFilter === d.key ? "active" : ""}`;
      if (isToday) cls += " is-today-pill";
      btn.className = cls;
      btn.textContent = isToday ? `${d.id} ⭐` : d.id;
      btn.addEventListener("click", () => {
        activeDayFilter = d.key;
        renderWorkout();
      });
      pillsWrap.appendChild(btn);
    });
  }

  wrap.innerHTML = "";
  const doneState = loadDoneState();

  WEEK_DAYS.forEach((d) => {
    if (activeDayFilter !== "ALL" && activeDayFilter !== d.key) return;

    const dayData = workouts[d.key];
    if (!dayData) return;

    const isToday = d.key === todayKey;
    const isRest = !!dayData.rest;

    const block = document.createElement("div");
    block.className = `day-block ${isToday ? "is-today" : ""} ${isRest ? "rest" : ""}`;
    if (isToday || activeDayFilter === d.key) {
      block.classList.add("open");
    }

    const todayBadge = isToday ? `<span class="today-tag">Hari Ini</span>` : "";
    const metaText = isRest ? "Rest & Recovery" : `${dayData.focus} · ${dayData.exercises.length} gerakan`;

    block.innerHTML = `
      <button class="day-head">
        <div class="day-name">
          <span>${d.id}${todayBadge}</span>
          <small>${metaText}</small>
        </div>
        <span class="chev">▼</span>
      </button>
      <div class="day-body"></div>
    `;

    const headBtn = block.querySelector(".day-head");
    headBtn.addEventListener("click", () => {
      block.classList.toggle("open");
    });

    const bodyDiv = block.querySelector(".day-body");
    if (isRest) {
      bodyDiv.innerHTML = `<div class="rest-note">Hari Istirahat 😴 Pulihkan tenaga, cukupi hidrasi & makan.</div>`;
    } else {
      dayData.exercises.forEach((ex, i) => {
        bodyDiv.appendChild(buildExerciseCard(ex, i, doneState, d.key));
      });
    }

    wrap.appendChild(block);
  });
}

// Kunci unik per gerakan per hari, mis. "Friday-0".
// (Sebelumnya pakai nama gerakan, sehingga Chest Press Senin & Jumat ikut tercentang bersamaan.)
function exKey(dayKey, index) {
  return `${dayKey}-${index}`;
}

// Bangun satu kartu gerakan dengan log set + tombol "Selesai".
function buildExerciseCard(ex, index, doneState, dayKey) {
  const key = exKey(dayKey, index);
  const el = document.createElement("div");
  el.className = "exercise";
  const isDone = !!doneState[key];
  if (isDone) el.classList.add("done");

  // Catatan teknik (cue) ditampilkan hanya jika ada
  const cueHtml = ex.cue ? `<div class="ex-cue">${ex.cue}</div>` : "";

  el.innerHTML = `
    <div class="ex-name">${ex.name}</div>
    ${buildGifHtml(ex)}
    <div class="ex-stats">
      <div class="stat"><b>${ex.sets}</b><span>Set × Repetisi</span></div>
      <div class="stat"><b>${ex.restTime}</b><span>Istirahat</span></div>
      <div class="stat"><b>${ex.tempo}</b><span>Tempo</span></div>
    </div>
    ${cueHtml}
    ${buildLogHtml(ex, key)}
    <button class="done-btn">${isDone ? "✓ Selesai" : "Selesai"}</button>`;

  // Simpan log tiap kali input berubah
  el.querySelectorAll(".set-row input").forEach((input) => {
    input.addEventListener("input", () => saveSetLog(el, ex, key));
  });

  // Toggle status selesai
  const btn = el.querySelector(".done-btn");
  btn.addEventListener("click", () => {
    const state = loadDoneState();
    const now = !state[key];
    state[key] = now;
    saveDoneState(state);
    el.classList.toggle("done", now);
    btn.textContent = now ? "✓ Selesai" : "Selesai";
    if (dayKey === getTodayKey()) syncWorkoutChecklist();
  });

  return el;
}

/* ---------- 5b-2. Log beban & repetisi (progressive overload) ---------- */
// Ambil jumlah set dari teks, mis. "3 × 8–12" -> 3
function parseSetCount(setsText) {
  const n = parseInt(String(setsText), 10);
  return Number.isFinite(n) && n > 0 ? n : 3;
}

function loadLog(dateKey) {
  try {
    return JSON.parse(localStorage.getItem(`log-${dateKey}`) || "{}");
  } catch (e) {
    return {};
  }
}

// Cari log terakhir (sebelum hari ini) untuk gerakan dengan nama yang sama
function findLastLog(name) {
  const today = getDateKey();
  const keys = Object.keys(localStorage)
    .filter((k) => k.startsWith("log-") && k.slice(4) < today)
    .sort()
    .reverse();
  for (const k of keys) {
    const log = loadLog(k.slice(4));
    const entry = Object.values(log).find(
      (e) => e && e.name === name && e.sets && e.sets.some((s) => s.kg || s.reps)
    );
    if (entry) return { date: k.slice(4), sets: entry.sets };
  }
  return null;
}

function formatLastLog(last) {
  const sets = last.sets
    .filter((s) => s.kg || s.reps)
    .map((s) => `${s.kg || 0}kg×${s.reps || 0}`)
    .join(", ");
  const [y, m, d] = last.date.split("-").map(Number);
  const tgl = new Date(y, m - 1, d).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  return `Terakhir (${tgl}): ${sets}`;
}

function buildLogHtml(ex, key) {
  const count = parseSetCount(ex.sets);
  const saved = (loadLog(getDateKey())[key] || {}).sets || [];
  const last = findLastLog(ex.name);
  const isTimed = /detik/i.test(ex.sets);

  let rows = "";
  for (let i = 0; i < count; i++) {
    const s = saved[i] || {};
    rows += `
      <div class="set-row">
        <span class="set-no">Set ${i + 1}</span>
        <input type="number" inputmode="decimal" min="0" step="0.5" placeholder="kg"
               data-field="kg" data-set="${i}" value="${s.kg ?? ""}">
        <input type="number" inputmode="numeric" min="0" step="1" placeholder="${isTimed ? "detik" : "reps"}"
               data-field="reps" data-set="${i}" value="${s.reps ?? ""}">
      </div>`;
  }

  const lastHtml = last
    ? `<div class="last-log">${formatLastLog(last)}</div>`
    : `<div class="last-log muted">Belum ada catatan sebelumnya</div>`;

  return `<div class="set-log">${lastHtml}${rows}</div>`;
}

function saveSetLog(el, ex, key) {
  const dateKey = getDateKey();
  const log = loadLog(dateKey);
  const sets = [];
  el.querySelectorAll(".set-row").forEach((row) => {
    const kg = row.querySelector('[data-field="kg"]').value;
    const reps = row.querySelector('[data-field="reps"]').value;
    sets.push({ kg: kg === "" ? null : Number(kg), reps: reps === "" ? null : Number(reps) });
  });
  log[key] = { name: ex.name, sets };
  localStorage.setItem(`log-${dateKey}`, JSON.stringify(log));
}

/* ---------- 5c. Render: Makan ---------- */
function renderTimeline(container) {
  container.innerHTML = "";
  meals.meals.forEach((meal) => {
    const el = document.createElement("div");
    el.className = "meal";

    const tags = [];
    if (meal.protein) tags.push(`<span class="tag protein">${meal.protein}g protein</span>`);
    if (meal.whey && meal.whey !== "—") tags.push(`<span class="tag whey">Whey: ${meal.whey}</span>`);
    if (meal.creatine && meal.creatine.taken)
      tags.push(`<span class="tag creatine">Creatine ${meal.creatine.grams}g</span>`);

    el.innerHTML = `
      <div class="meal-head">
        <span class="meal-time">${meal.time}</span>
        <span class="meal-name">${meal.name}</span>
      </div>
      <div class="meal-foods">${meal.foods.join(" · ")}</div>
      <div class="meal-tags">${tags.join("")}</div>`;
    container.appendChild(el);
  });
}

// Jumlahkan protein semua makan, bandingkan dengan target.
function renderProteinTotal(container) {
  const total = meals.meals.reduce((sum, m) => sum + (m.protein || 0), 0);
  const target = meals.proteinTarget;
  const hit = total >= target;
  container.className = "protein-total" + (hit ? " hit" : "");
  container.innerHTML = `
    <div class="pt-num">${total}g / ${target}g</div>
    <div class="pt-label">Total Protein Harian</div>
    <div class="pt-badge">${hit ? "✓ Target tercapai" : `${target - total}g lagi`}</div>`;
}

function renderMeals() {
  renderTimeline(document.getElementById("meals-timeline"));
  renderProteinTotal(document.getElementById("meals-protein-total"));
}

/* ---------- 6. Checklist harian + status "Selesai" per gerakan ---------- */
const CHK_IDS = ["chk-workout", "chk-protein", "chk-creatine"];

// -- Checklist 3 item --
function loadChecklist() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(`checklist-${getDateKey()}`) || "{}");
  } catch (e) {}
  CHK_IDS.forEach((id) => {
    document.getElementById(id).checked = !!saved[id];
  });
}
function initChecklist() {
  CHK_IDS.forEach((id) => {
    document.getElementById(id).addEventListener("change", saveChecklist);
  });
}
function saveChecklist() {
  const state = {};
  CHK_IDS.forEach((id) => (state[id] = document.getElementById(id).checked));
  localStorage.setItem(`checklist-${getDateKey()}`, JSON.stringify(state));
}

// -- Status "Selesai" per gerakan (reset otomatis tiap hari via tanggal) --
function loadDoneState() {
  try {
    return JSON.parse(localStorage.getItem(`done-${getDateKey()}`) || "{}");
  } catch (e) {
    return {};
  }
}
function saveDoneState(state) {
  localStorage.setItem(`done-${getDateKey()}`, JSON.stringify(state));
}

// Centang "Latihan selesai" otomatis jika semua gerakan hari ini sudah ditandai.
function syncWorkoutChecklist() {
  const day = workouts[getTodayKey()];
  if (!day || day.rest || !day.exercises.length) return;
  const state = loadDoneState();
  const allDone = day.exercises.every((_, i) => state[exKey(getTodayKey(), i)]);
  document.getElementById("chk-workout").checked = allDone;
  saveChecklist();
}

/* ---------- 7. Navigasi tab ---------- */
const TAB_TITLES = { today: "Hari Ini", workout: "Latihan", meals: "Makan" };

function switchTab(tab) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById(`view-${tab}`).classList.add("active");
  document.querySelectorAll(".nav-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.tab === tab)
  );
  document.getElementById("header-title").textContent = TAB_TITLES[tab];
  window.scrollTo({ top: 0 });
}

function initNav() {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
}

/* ---------- 8. Service worker ---------- */
function registerSW() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("service-worker.js").then((reg) => {
        reg.update();
      }).catch((err) =>
        console.warn("Registrasi SW gagal:", err)
      );
    });
  }
}

/* ---------- 9. Init ---------- */
// Render ulang semua tampilan yang bergantung pada tanggal
function renderAll() {
  document.getElementById("header-date").textContent = formatHeaderDate();
  renderToday();
  renderWorkout();
  renderMeals();
  loadChecklist();
}

// Jika aplikasi dibiarkan terbuka melewati tengah malam, ganti ke hari baru
// saat aplikasi dibuka kembali (tab/PWA kembali terlihat).
let renderedDateKey = null;
function watchDayChange() {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !workouts) return;
    if (getDateKey() !== renderedDateKey) {
      renderedDateKey = getDateKey();
      activeDayFilter = "ALL";
      renderAll();
    }
  });
}

async function init() {
  document.getElementById("header-date").textContent = formatHeaderDate();
  try {
    await loadData();
    renderedDateKey = getDateKey();
    initChecklist();
    renderAll();
    watchDayChange();
  } catch (err) {
    document.getElementById("content").innerHTML =
      `<p style="padding:20px;color:#ff9078">⚠️ Gagal memuat data. ${err}</p>`;
  }
  initNav();
}

registerSW();
document.addEventListener("DOMContentLoaded", init);
