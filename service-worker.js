/* ============================================================
   Gym Companion — Service Worker
   - Precache app shell (HTML/CSS/JS/JSON/ikon) untuk boot offline.
   - Precache SEMUA GIF lokal yang dirujuk workouts.json (path
     diturunkan dari nama gerakan, sama persis dengan logika di
     script.js -> gifPath/slugify).
   - Runtime cache untuk GIF apa pun yang belum tercakup.
   Naikkan versi CACHE_NAME tiap kali file di-cache berubah.
   ============================================================ */

const CACHE_NAME = "gym-companion-v2";
const GIF_CACHE = "gym-gifs-v2";

// App shell — semua yang dibutuhkan agar bisa jalan offline.
const APP_SHELL = [
  "index.html",
  "manifest.json",
  "css/styles.css",
  "js/script.js",
  "data/workouts.json",
  "data/meals.json",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
];

// Slugify identik dengan script.js: "Barbell Bench Press" -> "barbell-bench-press"
function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// Path GIF lokal identik dengan script.js -> gifPath()
function gifPathFor(ex) {
  const g = (ex.gif || "").trim();
  if (g && !/^https?:/i.test(g)) return g.replace(/^\/+/, "");
  return "assets/gifs/" + slugify(ex.name) + ".gif";
}

// Baca workouts.json -> daftar semua path GIF lokal yang diharapkan.
async function gifUrlsFromWorkouts() {
  try {
    const res = await fetch("data/workouts.json");
    const data = await res.json();
    const urls = new Set();
    for (const key of Object.keys(data)) {
      const day = data[key];
      if (!day || !Array.isArray(day.exercises)) continue;
      day.exercises.forEach((ex) => urls.add(gifPathFor(ex)));
    }
    return [...urls];
  } catch (e) {
    return [];
  }
}

// ---- Install: precache shell + semua GIF lokal ----
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(CACHE_NAME);
      await Promise.allSettled(APP_SHELL.map((url) => shell.add(url)));

      const gifCache = await caches.open(GIF_CACHE);
      const gifs = await gifUrlsFromWorkouts();
      // allSettled: GIF yang belum ada (404) diabaikan tanpa menggagalkan install.
      await Promise.allSettled(gifs.map((url) => gifCache.add(url)));
    })()
  );
  self.skipWaiting();
});

// ---- Activate: hapus cache versi lama ----
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== GIF_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ---- Fetch ----
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  const isGif = url.pathname.endsWith(".gif");

  if (isGif) {
    // GIF: cache-first, lalu network, lalu simpan untuk offline berikutnya.
    event.respondWith(
      caches.open(GIF_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res && res.status === 200) cache.put(req, res.clone());
          return res;
        } catch (e) {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Shell & lainnya: cache-first, fallback network, refresh cache di belakang.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && url.origin === self.location.origin) {
            caches.open(CACHE_NAME).then((cache) => cache.put(req, res.clone()));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
