/* app.js — router + views. */
(function () {
  "use strict";
  const { el, clear, toast, modal, confirmDialog, fmtDate } = UI;

  Store.init();

  const view = document.getElementById("view");
  const tabs = Array.from(document.querySelectorAll(".tab"));
  let current = "verses";
  // verse-list UI state
  let listQuery = "";
  let listTag = "__all__";

  function setRoute(name) {
    current = name;
    tabs.forEach((t) => t.classList.toggle("active", t.dataset.route === name));
    window.scrollTo(0, 0);
    render();
  }

  function render() {
    clear(view);
    if (current === "verses") renderVerses();
    else if (current === "meditate") renderMeditate();
    else if (current === "play") Games.renderPlay(view);
    else if (current === "journal") renderJournal();
    else if (current === "settings") renderSettings();
  }

  tabs.forEach((t) => t.addEventListener("click", () => setRoute(t.dataset.route)));
  document.getElementById("quickAddBtn").addEventListener("click", () => openVerseForm());

  // ============================================================ VERSES
  function renderVerses() {
    const all = Store.getVerses();

    view.appendChild(el("h2", { class: "page-title", text: "My Verses" }));

    const search = el("input", { type: "search", placeholder: "Search topic, reference, text…",
      value: listQuery, "aria-label": "Search verses" });
    search.addEventListener("input", () => { listQuery = search.value; refreshList(); });
    const addBtn = el("button", { class: "btn btn-primary", text: "+ Add" });
    addBtn.addEventListener("click", () => openVerseForm());
    view.appendChild(el("div", { class: "search-row" }, [search, addBtn]));

    // tag filter
    const tags = Store.allTags();
    if (tags.length) {
      const wrap = el("div", { class: "chips", style: "margin-bottom:14px" });
      const mk = (label, value) => {
        const c = el("button", { class: "chip" + (listTag === value ? " active" : ""), text: label });
        c.addEventListener("click", () => { listTag = value; refreshList(); syncChips(wrap); });
        c.dataset.value = value;
        return c;
      };
      wrap.appendChild(mk("All", "__all__"));
      tags.forEach(({ tag, count }) => wrap.appendChild(mk(tag + " (" + count + ")", tag)));
      view.appendChild(wrap);
    }

    const listHost = el("div", { id: "verseList" });
    view.appendChild(listHost);
    refreshList();

    function syncChips(wrap) {
      Array.from(wrap.children).forEach((c) =>
        c.classList.toggle("active", c.dataset.value === listTag));
    }

    function refreshList() {
      const host = document.getElementById("verseList");
      if (!host) return;
      clear(host);
      let items = all;
      if (listTag !== "__all__") items = items.filter((v) => (v.tags || []).includes(listTag));
      const q = listQuery.trim().toLowerCase();
      if (q) items = items.filter((v) =>
        [v.topic, v.reference, v.text, (v.tags || []).join(" ")].join(" ").toLowerCase().includes(q));

      if (all.length === 0) {
        host.appendChild(el("div", { class: "empty" }, [
          el("div", { class: "big", text: "📖" }),
          el("div", { text: "No verses yet." }),
          el("button", { class: "btn btn-primary", text: "Add your first verse",
            style: "margin-top:12px", onclick: () => openVerseForm() }),
        ]));
        return;
      }
      if (items.length === 0) {
        host.appendChild(el("div", { class: "empty" }, [el("div", { text: "No matches." })]));
        return;
      }
      host.appendChild(el("div", { class: "muted", style: "font-size:.8rem;margin-bottom:8px",
        text: items.length + " verse" + (items.length > 1 ? "s" : "") }));
      items.forEach((v) => host.appendChild(verseCard(v)));
    }
  }

  function verseCard(v) {
    const card = el("div", { class: "card card-tappable" }, [
      el("div", { class: "verse-topic", text: v.topic || "—" }),
      el("div", { class: "verse-ref", text: v.reference }),
      el("div", { class: "verse-text", text: truncate(v.text, 160) }),
      el("div", { class: "verse-meta" }, [
        el("span", { class: "badge", text: v.translation || "KJV" }),
        ...(v.tags || []).map((t) => el("span", { class: "badge", text: t })),
      ]),
    ]);
    card.addEventListener("click", () => openVerseDetail(v.id));
    return card;
  }

  function truncate(s, n) { s = s || ""; return s.length > n ? s.slice(0, n - 1) + "…" : s; }

  // ---- verse detail ----
  function openVerseDetail(id) {
    const v = Store.getVerse(id);
    if (!v) return;
    const body = el("div", {}, [
      el("div", { class: "verse-topic", text: v.topic || "—" }),
      el("div", { class: "verse-ref", text: v.reference, style: "font-size:1.15rem" }),
      el("p", { class: "verse-text", text: v.text, style: "font-size:1.1rem;line-height:1.7" }),
      el("div", { class: "verse-meta", style: "margin-bottom:14px" }, [
        el("span", { class: "badge", text: v.translation || "KJV" }),
        ...(v.tags || []).map((t) => el("span", { class: "badge", text: t })),
      ]),
      v.practiceCount
        ? el("div", { class: "muted", style: "font-size:.82rem;margin-bottom:10px",
            text: "Practiced " + v.practiceCount + "× · last score " +
              (v.lastScore == null ? "—" : v.lastScore + "%") })
        : null,
      v.note ? el("div", { class: "card", style: "background:var(--bg-soft)" }, [
          el("div", { class: "muted", text: "Note", style: "font-size:.78rem;margin-bottom:4px" }),
          el("div", { text: v.note }),
        ]) : null,
    ]);

    const row = el("div", { class: "btn-row", style: "margin-top:8px" }, [
      el("button", { class: "btn btn-primary", style: "flex:1", text: "Edit",
        onclick: () => { close(); openVerseForm(v); } }),
      el("button", { class: "btn", text: "📝 Note",
        onclick: () => { close(); openNoteEditor(v); } }),
      el("button", { class: "btn btn-danger", text: "Delete", onclick: async () => {
        if (await confirmDialog("Delete this verse? This can't be undone.", { confirmText: "Delete", danger: true })) {
          Store.deleteVerse(v.id); close(); toast("Verse deleted."); render();
        }
      } }),
    ]);
    body.appendChild(row);
    const close = modal(v.reference, body);
  }

  function openNoteEditor(v) {
    const ta = el("textarea", { placeholder: "Write a reflection or note for this verse…", value: v.note || "" });
    const body = el("div", {}, [
      el("div", { class: "field" }, [el("label", { text: "Note for " + v.reference }), ta]),
      el("button", { class: "btn btn-primary btn-block", text: "Save note", onclick: () => {
        Store.updateVerse(v.id, { note: ta.value }); close(); toast("Note saved.", "good"); render();
      } }),
    ]);
    const close = modal("Note", body);
    setTimeout(() => ta.focus(), 50);
  }

  // ---- add / edit verse form ----
  function openVerseForm(existing) {
    const editing = !!existing;
    const settings = Store.getSettings();
    const translations = BibleAPI.translations();

    const topic = el("input", { type: "text", placeholder: "e.g. God's Love",
      value: editing ? existing.topic : "" });
    const reference = el("input", { type: "text", placeholder: "e.g. John 3:16  or  Psalm 23:1-4",
      value: editing ? existing.reference : "" });

    const transSel = el("select", {});
    translations.forEach((t) =>
      transSel.appendChild(el("option", { value: t.code, text: t.label + " — " + t.name })));
    // preselect
    let preferred = editing ? matchTranslationCode(existing.translation, translations) : settings.defaultTranslation;
    transSel.value = preferred || "kjv";

    const text = el("textarea", { placeholder: "Verse text (fetched for you, or type/paste it)",
      value: editing ? existing.text : "" });
    const tags = el("input", { type: "text", placeholder: "#faith #hope  (space or comma separated)",
      value: editing ? (existing.tags || []).join(" ") : "" });
    const note = el("textarea", { placeholder: "Optional note / reflection", value: editing ? (existing.note || "") : "" });
    note.style.minHeight = "70px";

    const fetchBtn = el("button", { class: "btn", text: "⤓ Fetch text" });
    let currentLabel = editing ? existing.translation : null;
    fetchBtn.addEventListener("click", async () => {
      const ref = reference.value.trim();
      if (!ref) { toast("Enter a reference first.", "bad"); reference.focus(); return; }
      fetchBtn.disabled = true; fetchBtn.textContent = "Fetching…";
      try {
        const r = await BibleAPI.fetch(ref, transSel.value);
        text.value = r.text;
        if (r.reference) reference.value = r.reference;
        currentLabel = r.translationLabel;
        toast("Fetched from " + r.translationLabel, "good");
      } catch (e) {
        toast(e.message || "Could not fetch.", "bad");
      } finally {
        fetchBtn.disabled = false; fetchBtn.textContent = "⤓ Fetch text";
      }
    });
    transSel.addEventListener("change", () => { currentLabel = null; });

    const save = el("button", { class: "btn btn-primary btn-block", text: editing ? "Save changes" : "Add verse" });
    save.addEventListener("click", () => {
      const data = {
        topic: topic.value, reference: reference.value, text: text.value,
        tags: tags.value, note: note.value,
        translation: currentLabel || labelFor(transSel.value, translations),
      };
      if (!data.reference.trim()) { toast("A reference is required.", "bad"); reference.focus(); return; }
      if (!data.text.trim()) { toast("Add the verse text (try “Fetch text”).", "bad"); return; }
      if (editing) { Store.updateVerse(existing.id, data); toast("Saved.", "good"); }
      else { Store.addVerse(data); toast("Verse added.", "good"); }
      close();
      if (current !== "verses") setRoute("verses"); else render();
    });

    const body = el("div", {}, [
      el("div", { class: "field" }, [el("label", { text: "Topic" }), topic]),
      el("div", { class: "field" }, [el("label", { text: "Reference" }), reference]),
      el("div", { class: "field" }, [el("label", { text: "Translation" }), transSel,
        el("div", { class: "hint", text: hintForTranslations(translations) })]),
      el("div", { style: "margin-bottom:10px" }, [fetchBtn]),
      el("div", { class: "field" }, [el("label", { text: "Verse text" }), text]),
      el("div", { class: "field" }, [el("label", { text: "Tags (hashtags)" }), tags]),
      el("div", { class: "field" }, [el("label", { text: "Note (optional)" }), note]),
      save,
    ]);
    const close = modal(editing ? "Edit verse" : "Add a verse", body);
  }

  function labelFor(code, list) {
    const t = list.find((x) => x.code === code);
    return t ? t.label : code.toUpperCase();
  }
  function matchTranslationCode(label, list) {
    const t = list.find((x) => x.label === label || x.code === (label || "").toLowerCase());
    return t ? t.code : null;
  }
  function hintForTranslations(list) {
    const hasCustom = list.some((t) => t.needsKey);
    return hasCustom
      ? "KJV/WEB/BBE are free & offline-fetchable. Your API.Bible translation needs a connection."
      : "KJV is the default. Add NASB95 / NIV in Settings (needs a free API.Bible key).";
  }

  // ============================================================ MEDITATE
  let medState = { tag: "__all__", index: 0, revealed: true, hint: false };
  function renderMeditate() {
    const all = Store.getVerses();
    view.appendChild(el("h2", { class: "page-title", text: "Meditate" }));
    if (all.length === 0) {
      view.appendChild(el("div", { class: "empty" }, [
        el("div", { class: "big", text: "🕊️" }),
        el("div", { text: "Add a verse to begin meditating." })]));
      return;
    }
    let deck = medState.tag === "__all__" ? all : all.filter((v) => (v.tags || []).includes(medState.tag));
    if (deck.length === 0) { medState.tag = "__all__"; deck = all; }
    if (medState.index >= deck.length) medState.index = 0;

    // deck chips
    const tags = Store.allTags();
    if (tags.length) {
      const wrap = el("div", { class: "chips", style: "margin-bottom:14px" });
      const mk = (label, value) => {
        const c = el("button", { class: "chip" + (medState.tag === value ? " active" : ""), text: label });
        c.addEventListener("click", () => { medState.tag = value; medState.index = 0; renderMeditate2(); });
        return c;
      };
      wrap.appendChild(mk("All", "__all__"));
      tags.forEach(({ tag }) => wrap.appendChild(mk(tag, tag)));
      view.appendChild(wrap);
    }

    const host = el("div", { id: "medHost" });
    view.appendChild(host);
    renderMedCard(host, deck);

    // re-render helper that resets the whole view (used by chip clicks)
    function renderMeditate2() { clear(view); renderMeditate(); }
  }

  function renderMedCard(host, deck) {
    clear(host);
    const v = deck[medState.index];
    host.appendChild(el("div", { class: "progress-line", text: (medState.index + 1) + " / " + deck.length }));

    const bodyText = medState.revealed
      ? v.text
      : (medState.hint ? firstLetters(v.text) : "Tap “Reveal” when you've recalled it.");
    const flash = el("div", { class: "flash" }, [
      el("div", { class: "topic", text: v.topic || "—" }),
      el("div", { class: "ref", text: v.reference }),
      el("div", { class: "body" + (medState.revealed ? "" : " hidden-text"), text: bodyText }),
      el("div", { class: "badge", text: v.translation || "KJV", style: "margin-top:14px;align-self:center" }),
    ]);
    host.appendChild(flash);

    const controls = el("div", { class: "btn-row" }, [
      el("button", { class: "btn", style: "flex:1", text: medState.revealed ? "🙈 Hide" : "👁 Reveal",
        onclick: () => { medState.revealed = !medState.revealed; medState.hint = false; renderMedCard(host, deck); } }),
      el("button", { class: "btn", style: "flex:1", text: "💡 Hint",
        onclick: () => { medState.revealed = false; medState.hint = true; renderMedCard(host, deck); } }),
    ]);
    host.appendChild(controls);

    const nav = el("div", { class: "btn-row", style: "margin-top:10px" }, [
      el("button", { class: "btn", style: "flex:1", text: "← Prev", onclick: () => {
        medState.index = (medState.index - 1 + deck.length) % deck.length;
        medState.revealed = true; medState.hint = false; renderMedCard(host, deck);
      } }),
      el("button", { class: "btn", style: "flex:1", text: "Shuffle 🔀", onclick: () => {
        medState.index = Math.floor(Math.random() * deck.length);
        medState.revealed = true; medState.hint = false; renderMedCard(host, deck);
      } }),
      el("button", { class: "btn btn-primary", style: "flex:1", text: "Next →", onclick: () => {
        medState.index = (medState.index + 1) % deck.length;
        medState.revealed = true; medState.hint = false; renderMedCard(host, deck);
      } }),
    ]);
    host.appendChild(nav);

    host.appendChild(el("p", { class: "muted center", style: "margin-top:18px;font-size:.85rem",
      text: "Breathe slowly. Read it three times. Let it settle." }));
  }

  function firstLetters(text) {
    return text.split(/\s+/).map((w) => {
      const m = w.match(/[A-Za-z0-9]/);
      if (!m) return w;
      const first = w[w.indexOf(m[0])];
      const tail = w.slice(w.indexOf(m[0]) + 1).replace(/[A-Za-z0-9]/g, "_");
      return first + tail;
    }).join(" ");
  }

  // ============================================================ JOURNAL
  function renderJournal() {
    view.appendChild(el("div", { class: "row-between" }, [
      el("h2", { class: "page-title", text: "Journal", style: "margin:0" }),
      el("button", { class: "btn btn-primary btn-sm", text: "+ Entry", onclick: () => openJournalForm() }),
    ]));
    view.appendChild(el("p", { class: "muted", style: "font-size:.85rem;margin:6px 0 16px",
      text: "A quiet place for reflections and prayers." }));

    const entries = Store.getJournal();
    if (entries.length === 0) {
      view.appendChild(el("div", { class: "empty" }, [
        el("div", { class: "big", text: "📝" }),
        el("div", { text: "No entries yet." })]));
      return;
    }
    entries.forEach((e) => {
      const v = e.verseId ? Store.getVerse(e.verseId) : null;
      const card = el("div", { class: "card card-tappable" }, [
        el("div", { class: "row-between" }, [
          el("div", { style: "font-weight:600", text: e.title || "(untitled)" }),
          el("span", { class: "muted", style: "font-size:.78rem", text: fmtDate(e.createdAt) }),
        ]),
        v ? el("div", { class: "badge", style: "margin:6px 0", text: v.reference }) : null,
        el("div", { class: "verse-text", text: truncate(e.body, 200) }),
      ]);
      card.addEventListener("click", () => openJournalForm(e));
      view.appendChild(card);
    });
  }

  function openJournalForm(existing) {
    const editing = !!existing;
    const title = el("input", { type: "text", placeholder: "Title", value: editing ? existing.title : "" });
    const bodyTa = el("textarea", { placeholder: "Write freely…", value: editing ? existing.body : "" });
    bodyTa.style.minHeight = "180px";

    // optional link to a verse
    const verses = Store.getVerses();
    const sel = el("select", {});
    sel.appendChild(el("option", { value: "", text: "— No linked verse —" }));
    verses.forEach((v) => sel.appendChild(el("option", { value: v.id, text: v.reference + " — " + (v.topic || "") })));
    if (editing && existing.verseId) sel.value = existing.verseId;

    const actions = el("div", { class: "btn-row", style: "margin-top:6px" }, [
      el("button", { class: "btn btn-primary", style: "flex:1", text: editing ? "Save" : "Add entry",
        onclick: () => {
          const data = { title: title.value, body: bodyTa.value, verseId: sel.value || null };
          if (!data.title.trim() && !data.body.trim()) { toast("Write something first.", "bad"); return; }
          if (editing) Store.updateJournal(existing.id, data); else Store.addJournal(data);
          close(); toast("Saved.", "good"); render();
        } }),
      editing ? el("button", { class: "btn btn-danger", text: "Delete", onclick: async () => {
        if (await confirmDialog("Delete this entry?", { confirmText: "Delete", danger: true })) {
          Store.deleteJournal(existing.id); close(); toast("Deleted."); render();
        }
      } }) : null,
    ]);
    const body = el("div", {}, [
      el("div", { class: "field" }, [el("label", { text: "Title" }), title]),
      el("div", { class: "field" }, [el("label", { text: "Link to verse (optional)" }), sel]),
      el("div", { class: "field" }, [el("label", { text: "Entry" }), bodyTa]),
      actions,
    ]);
    const close = modal(editing ? "Edit entry" : "New journal entry", body);
  }

  // ============================================================ SETTINGS
  function renderSettings() {
    const s = Store.getSettings();
    const verses = Store.getVerses();
    view.appendChild(el("h2", { class: "page-title", text: "Settings" }));

    // stats
    view.appendChild(el("div", { class: "stat-grid", style: "margin-bottom:8px" }, [
      stat(verses.length, "Verses"),
      stat(Store.allTags().length, "Tags"),
      stat(Store.getScores().length, "Sessions"),
    ]));

    // default translation
    view.appendChild(el("h3", { class: "section-title", text: "Default translation" }));
    const dsel = el("select", {});
    BibleAPI.translations().forEach((t) =>
      dsel.appendChild(el("option", { value: t.code, text: t.label + " — " + t.name })));
    dsel.value = s.defaultTranslation || "kjv";
    dsel.addEventListener("change", () => { Store.saveSettings({ defaultTranslation: dsel.value }); toast("Saved.", "good"); });
    view.appendChild(el("div", { class: "field" }, [dsel,
      el("div", { class: "hint", text: "KJV is public domain and free. WEB & BBE are also free, modern public-domain texts." })]));

    // API.Bible (NASB95 / NIV)
    view.appendChild(el("hr", { class: "divider" }));
    view.appendChild(el("h3", { class: "section-title", text: "Add NASB95 / NIV (API.Bible)" }));
    view.appendChild(el("p", { class: "hint", style: "margin-top:0",
      text: "NASB95 and NIV are copyrighted, so they can't be bundled. Get a free key from scripture.api.bible, paste it below, then choose the Bible. The key is stored only on this device." }));

    const keyInput = el("input", { type: "password", placeholder: "API.Bible key", value: s.apiBibleKey || "",
      autocomplete: "off", autocapitalize: "off", spellcheck: false });
    const loadBtn = el("button", { class: "btn", text: "Load available Bibles" });
    const bibleSelWrap = el("div", { class: "field", hidden: !(s.apiBibleKey && s.apiBibleId) });
    const bibleSel = el("select", {});
    bibleSelWrap.appendChild(el("label", { text: "Choose Bible" }));
    bibleSelWrap.appendChild(bibleSel);
    if (s.apiBibleId) bibleSel.appendChild(el("option", { value: s.apiBibleId, text: s.apiBibleName || s.apiBibleId, selected: true }));

    loadBtn.addEventListener("click", async () => {
      const key = keyInput.value.trim();
      if (!key) { toast("Paste your key first.", "bad"); return; }
      loadBtn.disabled = true; loadBtn.textContent = "Loading…";
      try {
        const bibles = await BibleAPI.listApiBibles(key);
        Store.saveSettings({ apiBibleKey: key });
        clear(bibleSel);
        bibleSel.appendChild(el("option", { value: "", text: "— Select a Bible —" }));
        bibles
          .sort((a, b) => (a.language + a.name).localeCompare(b.language + b.name))
          .forEach((b) => bibleSel.appendChild(el("option", { value: b.id,
            text: (b.abbreviation ? b.abbreviation + " · " : "") + b.name + (b.language ? " (" + b.language + ")" : "") })));
        if (s.apiBibleId) bibleSel.value = s.apiBibleId;
        bibleSelWrap.hidden = false;
        toast("Loaded " + bibles.length + " Bibles. Pick one.", "good");
      } catch (e) {
        toast(e.message || "Could not load.", "bad");
      } finally {
        loadBtn.disabled = false; loadBtn.textContent = "Load available Bibles";
      }
    });
    bibleSel.addEventListener("change", () => {
      const id = bibleSel.value;
      const name = bibleSel.options[bibleSel.selectedIndex] ? bibleSel.options[bibleSel.selectedIndex].text : "";
      if (id) { Store.saveSettings({ apiBibleId: id, apiBibleName: name }); toast("Translation set: " + name, "good"); }
    });

    view.appendChild(el("div", { class: "field" }, [el("label", { text: "API.Bible key" }), keyInput]));
    view.appendChild(el("div", { style: "margin-bottom:12px" }, [loadBtn]));
    view.appendChild(bibleSelWrap);

    // Backup / restore
    view.appendChild(el("hr", { class: "divider" }));
    view.appendChild(el("h3", { class: "section-title", text: "Backup & restore" }));
    view.appendChild(el("p", { class: "hint", style: "margin-top:0",
      text: "Your data lives only on this device. Export a backup file to keep it safe or move to a new phone." }));
    const exportBtn = el("button", { class: "btn btn-block", text: "⬇ Export backup (.json)", style: "margin-bottom:10px" });
    exportBtn.addEventListener("click", exportBackup);
    const importInput = el("input", { type: "file", accept: "application/json,.json", style: "display:none" });
    importInput.addEventListener("change", (e) => importBackup(e.target.files[0]));
    const importBtn = el("button", { class: "btn btn-block", text: "⬆ Import backup", style: "margin-bottom:10px" });
    importBtn.addEventListener("click", () => importInput.click());
    view.appendChild(exportBtn);
    view.appendChild(importBtn);
    view.appendChild(importInput);

    // Danger zone
    view.appendChild(el("hr", { class: "divider" }));
    view.appendChild(el("h3", { class: "section-title", text: "Danger zone" }));
    const wipe = el("button", { class: "btn btn-danger btn-block", text: "Erase all data" });
    wipe.addEventListener("click", async () => {
      if (await confirmDialog("Erase ALL verses, journal entries, and settings on this device? Export a backup first if unsure.",
        { confirmText: "Erase everything", danger: true })) {
        Store.wipeAll(); Store.init(); toast("All data erased."); setRoute("verses");
      }
    });
    view.appendChild(wipe);

    // About
    view.appendChild(el("hr", { class: "divider" }));
    view.appendChild(el("p", { class: "muted", style: "font-size:.8rem",
      text: "Verse Keeper · Private by design — no accounts, no tracking, no servers. KJV text from bible-api.com (public domain)." }));
  }

  function stat(n, label) {
    return el("div", { class: "stat" }, [el("div", { class: "n", text: String(n) }), el("div", { class: "l", text: label })]);
  }

  function exportBackup() {
    try {
      const data = JSON.stringify(Store.exportAll(), null, 2);
      const blob = new Blob([data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = el("a", { href: url, download: "verse-keeper-backup.json" });
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
      toast("Backup downloaded.", "good");
    } catch (e) { toast("Export failed.", "bad"); }
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const obj = JSON.parse(reader.result);
        const merge = await confirmDialog(
          "Merge this backup with your current verses? Choose Cancel to REPLACE everything instead.",
          { confirmText: "Merge" });
        Store.importAll(obj, { merge });
        toast("Backup imported.", "good");
        setRoute("verses");
      } catch (e) {
        toast(e.message || "Invalid backup file.", "bad");
      }
    };
    reader.readAsText(file);
  }

  // ============================================================ boot
  setRoute("verses");

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch((e) => console.warn("SW failed", e));
    });
  }
})();
