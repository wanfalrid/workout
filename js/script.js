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
// Jika berkas tidak ada/gagal -> tampilkan placeholder "GIF akan ditambahkan".
function buildGifHtml(ex) {
  const src = gifPath(ex);
  const placeholder = `<div class="gif-placeholder">🎬 GIF akan ditambahkan</div>`;
  return `<div class="gif-wrap">
      <img src="${src}" alt="Gerakan ${ex.name}" loading="lazy"
           onerror="this.parentNode.innerHTML='${placeholder.replace(/'/g, "\\'")}'">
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
    document.getElementById("go-workout").addEventListener("click", () => switchTab("workout"));
  }

  renderTimeline(document.getElementById("today-meals"));
  renderProteinTotal(document.getElementById("today-protein-total"));
}

/* ---------- 5b. Render: Latihan (hari ini) ---------- */
function renderWorkout() {
  const day = workouts[getTodayKey()];
  const heading = document.getElementById("workout-heading");
  const wrap = document.getElementById("workout-cards");

  heading.textContent = `Latihan Hari Ini – ${getTodayNameID()}`;
  wrap.innerHTML = "";

  if (day.rest) {
    wrap.innerHTML = `<div class="summary-card rest">
        <div class="focus">Hari Istirahat 😴</div>
        <div class="meta">Tidak ada latihan terjadwal. Fokus pemulihan.</div>
      </div>`;
    return;
  }

  const doneState = loadDoneState();
  day.exercises.forEach((ex, i) => wrap.appendChild(buildExerciseCard(ex, i, doneState)));
}

// Bangun satu kartu gerakan dengan tombol "Selesai".
function buildExerciseCard(ex, index, doneState) {
  const el = document.createElement("div");
  el.className = "exercise";
  const isDone = !!doneState[ex.name];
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
    <button class="done-btn" data-name="${ex.name}">${isDone ? "✓ Selesai" : "Selesai"}</button>`;

  // Toggle status selesai
  const btn = el.querySelector(".done-btn");
  btn.addEventListener("click", () => {
    const state = loadDoneState();
    const now = !state[ex.name];
    state[ex.name] = now;
    saveDoneState(state);
    el.classList.toggle("done", now);
    btn.textContent = now ? "✓ Selesai" : "Selesai";
  });

  return el;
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
  const saved = JSON.parse(localStorage.getItem(`checklist-${getDateKey()}`) || "{}");
  CHK_IDS.forEach((id) => {
    const box = document.getElementById(id);
    box.checked = !!saved[id];
    box.addEventListener("change", saveChecklist);
  });
}
function saveChecklist() {
  const state = {};
  CHK_IDS.forEach((id) => (state[id] = document.getElementById(id).checked));
  localStorage.setItem(`checklist-${getDateKey()}`, JSON.stringify(state));
}

// -- Status "Selesai" per gerakan (reset otomatis tiap hari via tanggal) --
function loadDoneState() {
  return JSON.parse(localStorage.getItem(`done-${getDateKey()}`) || "{}");
}
function saveDoneState(state) {
  localStorage.setItem(`done-${getDateKey()}`, JSON.stringify(state));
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
      navigator.serviceWorker.register("service-worker.js").catch((err) =>
        console.warn("Registrasi SW gagal:", err)
      );
    });
  }
}

/* ---------- 9. Init ---------- */
async function init() {
  document.getElementById("header-date").textContent = formatHeaderDate();
  try {
    await loadData();
    renderToday();
    renderWorkout();
    renderMeals();
    loadChecklist();
  } catch (err) {
    document.getElementById("content").innerHTML =
      `<p style="padding:20px;color:#ff9078">⚠️ Gagal memuat data. ${err}</p>`;
  }
  initNav();
}

registerSW();
document.addEventListener("DOMContentLoaded", init);
