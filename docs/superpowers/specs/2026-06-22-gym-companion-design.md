# Personal Gym Companion — Design Spec

**Date:** 2026-06-22
**Owner:** personal use (single user)
**Status:** Approved design, pending spec review

## 1. Purpose

A mobile-first, dark-mode PWA used daily at the gym on a smartphone. It answers two
questions instantly on open — *what do I train today?* and *what do I eat today?* —
plus shows exercise GIFs during rest and tracks protein / whey / creatine intake.

Optimized for **execution, not education**: large fonts, high contrast, big touch
targets, one-handed use, fast load, no long text.

## 2. Scope

In scope:
- Auto-detect current weekday and show today's workout + meal plan on open.
- Weekly 5-day training split with per-exercise cards (name, GIF, sets×reps, rest, tempo, one cue).
- Daily Ramadan meal timeline with protein/whey/creatine per meal and a daily protein total vs target.
- A 3-item daily checklist persisted in localStorage, auto-resetting per day.
- Installable, offline-capable PWA.

Out of scope (YAGNI):
- Backend, accounts, sync, history/analytics, editing data inside the UI
  (data is edited by hand in JSON files).

## 3. Tech & Structure

Vanilla HTML/CSS/JS — no framework, no build step. Pure client-side. Data lives in two
hand-editable JSON files.

```
index.html              single page, three tab views
manifest.json           PWA install metadata
service-worker.js       offline cache: app shell + JSON, GIFs cached on first view
/css/styles.css         dark theme, mobile-first, large touch targets
/js/script.js           day detection, rendering, checklist, tab navigation
/data/workouts.json     7-day split (5 train + 2 rest)
/data/meals.json        Ramadan meal timeline + protein/whey/creatine + daily target
/assets/icons/          app icons (192x192, 512x512)
```

## 4. Navigation & Views

Sticky bottom nav, three tabs, ≥48px tap targets:

- **Today** — auto-selected via `new Date().getDay()`. Shows: today's workout focus +
  exercise count, today's meal timeline, and the 3-item checklist. Rest days show a clear
  "Rest Day" state with the meal plan still visible.
- **Workout** — full week as a day list; tapping a day expands its exercise cards. Today
  is highlighted and expanded by default.
- **Meals** — today's meal timeline with the daily protein total footer.

## 5. Weekly Split (Mon–Sun)

| Day | Focus | Type |
|-----|-------|------|
| Monday | Push (chest / shoulders / triceps) | Train |
| Tuesday | Pull (back / biceps) | Train |
| Wednesday | Legs (quads / hamstrings / calves) | Train |
| Thursday | Rest | Rest |
| Friday | Upper body | Train |
| Saturday | Lower body | Train |
| Sunday | Rest | Rest |

## 6. Exercise Card

Each exercise renders a card with clear visual separation:
- Exercise name — big and bold
- Animated GIF — autoplay, loop (it's a `.gif`, loops natively)
- Sets × reps (e.g. `4 × 8–10`)
- Rest time (e.g. `90s`)
- Tempo (e.g. `3–1–1`)
- One short form cue (e.g. "chest up")

## 7. Meal Timeline (Ramadan, fed evening training)

Order reflects the user's actual day: **Sahur → Buka → evening training (fed) →
post-workout meal**.

| Time | Meal | Notes |
|------|------|-------|
| ~04:00 | Sahur (pre-dawn) | Protein + 1 scoop whey |
| ~18:00 | Buka / Iftar (break fast) | Protein + 5g creatine |
| ~19:30–20:30 | Evening training (fed) | — |
| ~21:00 | Post-workout meal | Protein + 1 scoop whey |

Each meal entry carries: time, name, food list, protein grams, whey amount
(grams/scoop), creatine (boolean + grams). Daily total protein targets **150g**; the
Meals footer sums protein across meals and shows a ✓ / highlight when the target is met.

Whey: 1 scoop Sahur + 1 scoop post-workout. Creatine: 5g at Buka.

## 8. Checklist & State

Three checkboxes: **Workout completed**, **Protein target achieved**, **Creatine taken**.
State stored in `localStorage` under a date key `checklist-YYYY-MM-DD`. On load, the app
reads today's key; a new day naturally has no stored state, so checkboxes start fresh each
day while persisting across reloads within the same day.

## 9. GIF Strategy (hybrid)

`workouts.json` holds external GIF URLs. The service worker uses a runtime cache: each GIF
is fetched from network the first time it's viewed online, then served from cache offline
afterward. If a URL fails to load, the card shows a clean fallback ("tap to add GIF")
instead of a broken-image icon — keeping the layout intact.

## 10. PWA / Offline

- `manifest.json`: name, short_name, `display: standalone`, dark theme/background colors,
  icons (192, 512), start_url.
- `service-worker.js`: precache the app shell (HTML, CSS, JS, both JSON files, icons) on
  install for instant offline load; runtime-cache GIFs on first fetch. Cache versioning via
  a `CACHE_NAME` constant bumped on changes; old caches cleared on `activate`.
- Registered from `script.js`. Supports Add to Home Screen / standalone app experience.

## 11. Visual / UX

- Dark background (~`#111`), high-contrast text.
- Base font ≥16–18px; exercise names noticeably larger/bold.
- Buttons / tap targets ≥48px height.
- Flexbox/Grid layout, vertical scroll, one-hand reachable bottom nav.
- Sample data ships populated and realistic so the app is usable on day one.

## 12. Code Quality

- Well-commented so the owner can edit later, especially the JSON shape and the day→data
  mapping.
- `script.js` organized into small focused functions: data loading, day detection,
  render-today, render-workout, render-meals, checklist, tab nav, SW registration.

## 13. Data Shapes

`workouts.json` — object keyed by weekday name:
```json
{
  "Monday": {
    "focus": "Push",
    "muscles": "Chest · Shoulders · Triceps",
    "rest": false,
    "exercises": [
      {
        "name": "Barbell Bench Press",
        "gif": "https://.../bench.gif",
        "sets": "4 × 8–10",
        "restTime": "90s",
        "tempo": "3–1–1",
        "cue": "Chest up, drive through heels"
      }
    ]
  },
  "Thursday": { "focus": "Rest", "rest": true, "exercises": [] }
}
```

`meals.json` — daily plan with target and meal list:
```json
{
  "proteinTarget": 150,
  "meals": [
    {
      "time": "04:00",
      "name": "Sahur",
      "foods": ["Oats", "Eggs", "Greek yogurt"],
      "protein": 45,
      "whey": "1 scoop (24g)",
      "creatine": { "taken": false, "grams": 0 }
    }
  ]
}
```
(Meals are shared across all days for v1; per-day meals are a future extension.)
```
