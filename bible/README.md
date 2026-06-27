# Verse Keeper ✝

A small, private phone app for **memorizing and meditating on Bible verses**.
It's a Progressive Web App (PWA) — it runs in your phone's browser and can be
added to your home screen so it behaves like a normal app, works offline, and
keeps all of your data **only on your device**.

## What it does

- **Store verses** in the format you asked for: **Topic → Reference → Text**.
- **Retrieve verse text automatically** from a reference (e.g. `John 3:16` or
  `Psalm 23:1-4`) so you don't have to type it.
- **Hashtag categories** — tag a verse `#faith #hope #comfort` and filter to see
  every verse in a category.
- **Search** across topics, references, text, and tags.
- **Meditate** mode — a calm, full-screen flashcard with reveal / hide / first-letter
  hints and shuffle, to dwell on one verse at a time.
- **Play** mode — four memory games with scoring:
  - 🧠 **Recite from memory** (self-graded)
  - ⌨️ **Type it out** (auto-scored word-by-word)
  - 🔀 **Match the reference** (multiple choice)
  - 🧩 **Unscramble** (tap the words back into order)
  - Run a session over *all* verses or just one hashtag deck, and get a final score.
- **Journal** — a secondary place for notes/reflections, optionally linked to a verse.
  Each verse also has its own note field.
- **Backup / restore** — export everything to a file, import on a new phone.

Handles ~100 verses comfortably (and far more).

## Translations

- **KJV is the default** — the King James Version is **public domain**, so it's free
  and fetched on demand from [bible-api.com](https://bible-api.com) (no account needed).
- **WEB** (World English Bible) and **BBE** (Bible in Basic English) are also free,
  modern public-domain options.
- **NASB95 and NIV are copyrighted.** They legally **cannot be bundled** into an app.
  Instead, Verse Keeper lets you connect your own **free key** from
  [API.Bible](https://scripture.api.bible) (run by the American Bible Society). In
  **Settings**, paste the key, tap *Load available Bibles*, and pick the translation
  your key has access to. The verse text is then fetched on demand. Your key is
  stored **only on your device** and is never sent anywhere except API.Bible itself.

  > Note: which copyrighted translations (NASB95, NIV, etc.) appear in the list
  > depends on what your API.Bible account is licensed for. Sign up is free at the
  > link above.

## Run it on your phone (recommended: GitHub Pages)

This app is in the `bible/` folder of your website repo.

1. In your repo on GitHub: **Settings → Pages**.
2. Under **Build and deployment**, set **Source: Deploy from a branch**, pick the
   branch (e.g. `master`) and folder `/ (root)`, then **Save**.
3. After a minute, your site is live at
   `https://<your-username>.github.io/andrewbwilliamsphd/` and the app at
   `https://<your-username>.github.io/andrewbwilliamsphd/bible/`.
4. Open that `/bible/` URL on your phone.
   - **iPhone (Safari):** tap **Share → Add to Home Screen**.
   - **Android (Chrome):** tap **⋮ → Add to Home screen / Install app**.

That's it — it now launches full-screen like an app and works offline.

> The app uses only relative paths, so it also works fine if you later move it to a
> different folder or a custom domain.

## Run it locally (to try before deploying)

From this `bible/` folder:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in a browser. (A plain `file://` open won't work
because service workers and `fetch` need `http(s)`.)

## Privacy & security

- **No accounts, no servers, no analytics, no tracking.** Everything you create
  lives in your browser's local storage on your device.
- A strict **Content-Security-Policy** restricts the app to its own code and the two
  Bible APIs — no third-party scripts can run.
- All user-entered text is rendered as plain text (never executed), preventing
  cross-site-scripting.
- The app is served over **HTTPS** on GitHub Pages.
- Use **Settings → Export backup** regularly; clearing your browser data or deleting
  the app will erase verses you haven't backed up.

## Project layout

```
bible/
  index.html            app shell + Content-Security-Policy
  manifest.webmanifest  PWA metadata (icons, name, colors)
  sw.js                 service worker (offline app shell)
  css/styles.css
  js/store.js           local data layer (localStorage) + 10 starter KJV verses
  js/bibleApi.js        verse retrieval (bible-api.com + API.Bible)
  js/ui.js              XSS-safe DOM helpers, modals, toasts
  js/games.js           the four memory games + scoring
  js/app.js             router + Verses / Meditate / Journal / Settings views
  icons/                generated PNG icons (+ make_icons.py to regenerate)
```
