/* store.js — local, private data layer (localStorage). No data ever leaves the device. */
(function () {
  "use strict";

  const KEYS = {
    verses: "vk.verses",
    journal: "vk.journal",
    settings: "vk.settings",
    scores: "vk.scores",
    seeded: "vk.seeded",
  };

  const DEFAULT_SETTINGS = {
    defaultTranslation: "kjv",
    apiBibleKey: "",
    apiBibleId: "",        // chosen Bible id on API.Bible (for NASB95 / NIV etc.)
    apiBibleName: "",
  };

  // A small starter set so the app is useful immediately, fully offline.
  // All KJV text — King James Version is public domain.
  const SEED = [
    { topic: "God's Love", reference: "John 3:16", translation: "kjv",
      text: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.",
      tags: ["#love", "#gospel", "#salvation"] },
    { topic: "Trust", reference: "Proverbs 3:5-6", translation: "kjv",
      text: "Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.",
      tags: ["#trust", "#guidance", "#wisdom"] },
    { topic: "Strength", reference: "Philippians 4:13", translation: "kjv",
      text: "I can do all things through Christ which strengtheneth me.",
      tags: ["#strength", "#encouragement"] },
    { topic: "Peace", reference: "Philippians 4:6-7", translation: "kjv",
      text: "Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God. And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.",
      tags: ["#peace", "#anxiety", "#prayer"] },
    { topic: "Comfort", reference: "Psalm 23:1-4", translation: "kjv",
      text: "The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters. He restoreth my soul: he leadeth me in the paths of righteousness for his name's sake. Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.",
      tags: ["#comfort", "#fear", "#psalms"] },
    { topic: "Faith", reference: "Hebrews 11:1", translation: "kjv",
      text: "Now faith is the substance of things hoped for, the evidence of things not seen.",
      tags: ["#faith"] },
    { topic: "New Life", reference: "2 Corinthians 5:17", translation: "kjv",
      text: "Therefore if any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new.",
      tags: ["#salvation", "#hope"] },
    { topic: "Provision", reference: "Matthew 6:33", translation: "kjv",
      text: "But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you.",
      tags: ["#provision", "#priorities"] },
    { topic: "Hope", reference: "Jeremiah 29:11", translation: "kjv",
      text: "For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.",
      tags: ["#hope", "#future"] },
    { topic: "Renewal", reference: "Isaiah 40:31", translation: "kjv",
      text: "But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.",
      tags: ["#strength", "#hope", "#endurance"] },
  ];

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) {
      console.warn("store read failed", key, e);
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error("store write failed", key, e);
      return false;
    }
  }

  function uid() {
    // Prefer crypto for collision-resistant ids.
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function now() { return new Date().toISOString(); }

  function normalizeTags(input) {
    let arr = Array.isArray(input)
      ? input
      : String(input || "").split(/[\s,]+/);
    const seen = new Set();
    const out = [];
    for (let t of arr) {
      t = String(t).trim().toLowerCase();
      if (!t) continue;
      if (t[0] !== "#") t = "#" + t;
      t = t.replace(/[^#a-z0-9_-]/g, "");
      if (t.length < 2) continue;
      if (!seen.has(t)) { seen.add(t); out.push(t); }
    }
    return out;
  }

  function maybeSeed() {
    if (read(KEYS.seeded, false)) return;
    if ((read(KEYS.verses, []) || []).length === 0) {
      const verses = SEED.map((s) => ({
        id: uid(),
        topic: s.topic,
        reference: s.reference,
        text: s.text,
        translation: s.translation,
        tags: normalizeTags(s.tags),
        note: "",
        createdAt: now(),
        updatedAt: now(),
        // simple spaced-practice stats
        practiceCount: 0,
        lastScore: null,
      }));
      write(KEYS.verses, verses);
    }
    write(KEYS.seeded, true);
  }

  const Store = {
    KEYS,

    init() { maybeSeed(); },

    // ----- Settings -----
    getSettings() { return Object.assign({}, DEFAULT_SETTINGS, read(KEYS.settings, {})); },
    saveSettings(patch) {
      const next = Object.assign(this.getSettings(), patch || {});
      write(KEYS.settings, next);
      return next;
    },

    // ----- Verses -----
    getVerses() { return read(KEYS.verses, []) || []; },
    getVerse(id) { return this.getVerses().find((v) => v.id === id) || null; },

    addVerse(data) {
      const verses = this.getVerses();
      const v = {
        id: uid(),
        topic: (data.topic || "").trim(),
        reference: (data.reference || "").trim(),
        text: (data.text || "").trim(),
        translation: (data.translation || this.getSettings().defaultTranslation || "kjv"),
        tags: normalizeTags(data.tags),
        note: (data.note || "").trim(),
        createdAt: now(),
        updatedAt: now(),
        practiceCount: 0,
        lastScore: null,
      };
      verses.unshift(v);
      write(KEYS.verses, verses);
      return v;
    },

    updateVerse(id, patch) {
      const verses = this.getVerses();
      const i = verses.findIndex((v) => v.id === id);
      if (i === -1) return null;
      const v = verses[i];
      if (patch.tags !== undefined) patch.tags = normalizeTags(patch.tags);
      Object.assign(v, patch, { updatedAt: now() });
      verses[i] = v;
      write(KEYS.verses, verses);
      return v;
    },

    deleteVerse(id) {
      const verses = this.getVerses().filter((v) => v.id !== id);
      write(KEYS.verses, verses);
    },

    recordPractice(id, score) {
      const v = this.getVerse(id);
      if (!v) return;
      this.updateVerse(id, {
        practiceCount: (v.practiceCount || 0) + 1,
        lastScore: score,
      });
    },

    allTags() {
      const counts = {};
      this.getVerses().forEach((v) =>
        (v.tags || []).forEach((t) => { counts[t] = (counts[t] || 0) + 1; })
      );
      return Object.keys(counts)
        .sort((a, b) => counts[b] - counts[a] || a.localeCompare(b))
        .map((t) => ({ tag: t, count: counts[t] }));
    },

    // ----- Journal -----
    getJournal() {
      return (read(KEYS.journal, []) || []).sort(
        (a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")
      );
    },
    addJournal(data) {
      const entries = read(KEYS.journal, []) || [];
      const e = {
        id: uid(),
        title: (data.title || "").trim(),
        body: (data.body || "").trim(),
        verseId: data.verseId || null,
        createdAt: now(),
        updatedAt: now(),
      };
      entries.unshift(e);
      write(KEYS.journal, entries);
      return e;
    },
    updateJournal(id, patch) {
      const entries = read(KEYS.journal, []) || [];
      const i = entries.findIndex((e) => e.id === id);
      if (i === -1) return null;
      Object.assign(entries[i], patch, { updatedAt: now() });
      write(KEYS.journal, entries);
      return entries[i];
    },
    deleteJournal(id) {
      write(KEYS.journal, (read(KEYS.journal, []) || []).filter((e) => e.id !== id));
    },

    // ----- Scores -----
    getScores() { return read(KEYS.scores, []) || []; },
    addScore(rec) {
      const scores = this.getScores();
      scores.unshift(Object.assign({ id: uid(), date: now() }, rec));
      write(KEYS.scores, scores.slice(0, 200)); // keep history bounded
    },

    // ----- Backup / restore -----
    exportAll() {
      return {
        app: "verse-keeper",
        version: 1,
        exportedAt: now(),
        verses: this.getVerses(),
        journal: read(KEYS.journal, []) || [],
        scores: this.getScores(),
        settings: (function () {
          // never export the API key in plain backups by default? keep it; it's the user's own device file.
          return read(KEYS.settings, {}) || {};
        })(),
      };
    },
    importAll(obj, { merge } = { merge: false }) {
      if (!obj || obj.app !== "verse-keeper") throw new Error("Not a Verse Keeper backup file.");
      if (merge) {
        const existing = this.getVerses();
        const byKey = new Set(existing.map((v) => (v.reference + "|" + v.translation).toLowerCase()));
        const incoming = (obj.verses || []).filter(
          (v) => !byKey.has(((v.reference || "") + "|" + (v.translation || "")).toLowerCase())
        );
        write(KEYS.verses, existing.concat(incoming));
        write(KEYS.journal, (read(KEYS.journal, []) || []).concat(obj.journal || []));
      } else {
        write(KEYS.verses, obj.verses || []);
        write(KEYS.journal, obj.journal || []);
        write(KEYS.scores, obj.scores || []);
        if (obj.settings) write(KEYS.settings, obj.settings);
      }
      write(KEYS.seeded, true);
    },

    wipeAll() {
      Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    },

    normalizeTags,
  };

  window.Store = Store;
})();
