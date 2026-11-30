/* ============================================================
   Gym Companion — Service Worker
   - Precache app shell (HTML/CSS/JS/JSON/ikon) untuk boot offline.
   - Precache SEMUA GIF lokal yang dirujuk workouts.json (path
     diturunkan dari nama gerakan, sama persis dengan logika di
     script.js -> gifPath/slugify).
   - Runtime cache untuk GIF apa pun yang belum tercakup.
   File app shell selalu diambil network-first dengan revalidasi
   (cache: "no-cache"), jadi perubahan HTML/CSS/JS/JSON langsung
   terlihat saat online tanpa perlu menaikkan versi manual.
   Naikkan VERSION hanya jika ingin membersihkan cache lama.
   ============================================================ */

const VERSION = "v7";
const CACHE_NAME = `gym-companion-${VERSION}`;
const GIF_CACHE = `gym-gifs-${VERSION}`;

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
    // GIF: cache-first (jika ok), lalu network, lalu simpan untuk offline berikutnya.
    event.respondWith(
      caches.open(GIF_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached && cached.ok) return cached;
        try {
          const res = await fetch(req);
          if (res && res.status === 200) cache.put(req, res.clone());
          return res;
        } catch (e) {
          return (cached && cached.ok) ? cached : Response.error();
        }
      })
    );
    return;
  }

  // Shell & lainnya: network-first (selalu revalidasi ke server),
  // fallback ke cache jika offline
  const sameOrigin = url.origin === self.location.origin;
  event.respondWith(
    fetch(req, sameOrigin ? { cache: "no-cache" } : undefined)
      .then((res) => {
        if (res && res.status === 200 && sameOrigin) {
          const resClone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
