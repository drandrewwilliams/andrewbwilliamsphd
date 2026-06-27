/* games.js — memorization games. Renders the "Play" view. */
(function () {
  "use strict";
  const { el, clear, toast } = UI;

  // ---------- text helpers ----------
  function words(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[‘’“”]/g, "'")
      .replace(/[^a-z0-9' ]+/g, " ")
      .split(/\s+/)
      .filter(Boolean);
  }

  // Word-level accuracy via longest common subsequence (fair to small slips).
  function accuracy(expected, actual) {
    const a = words(expected), b = words(actual);
    if (a.length === 0) return { percent: 0, matched: 0, total: 0, marks: [] };
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
    for (let i = 1; i <= m; i++)
      for (let j = 1; j <= n; j++)
        dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    // backtrack to mark which expected words were hit
    const hit = new Array(m).fill(false);
    let i = m, j = n;
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) { hit[i - 1] = true; i--; j--; }
      else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
    }
    const matched = dp[m][n];
    return {
      percent: Math.round((matched / m) * 100),
      matched, total: m,
      marks: a.map((w, k) => ({ word: w, ok: hit[k] })),
    };
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function sample(arr, n) { return shuffle(arr).slice(0, n); }

  // ---------- session state ----------
  let session = null; // { mode, deck, index, results: [] }

  const MODES = {
    recite: { label: "Recite from memory", emoji: "🧠", min: 1,
      desc: "See the reference, recall the verse, then grade yourself." },
    type: { label: "Type it out", emoji: "⌨️", min: 1,
      desc: "Type the verse from memory — scored word by word." },
    choice: { label: "Match the reference", emoji: "🔀", min: 4,
      desc: "Read the verse, pick the correct reference." },
    scramble: { label: "Unscramble", emoji: "🧩", min: 1,
      desc: "Tap the words back into the right order." },
  };

  // ---------- public entry ----------
  function renderPlay(container) {
    session = null;
    clear(container);
    renderMenu(container);
  }

  function renderMenu(container) {
    clear(container);
    const verses = Store.getVerses();
    container.appendChild(el("h2", { class: "page-title", text: "Play & practice" }));

    if (verses.length === 0) {
      container.appendChild(emptyState("Add a verse first, then come back to play."));
      return;
    }

    // Mode chooser
    let chosenMode = "recite";
    let chosenTag = "__all__";
    let chosenCount = Math.min(5, verses.length);

    const modeCards = el("div", {});
    Object.keys(MODES).forEach((key) => {
      const m = MODES[key];
      const card = el("div", { class: "card card-tappable", dataset: { mode: key } }, [
        el("div", { class: "row-between" }, [
          el("div", {}, [
            el("div", { text: m.emoji + "  " + m.label, style: "font-weight:600" }),
            el("div", { class: "muted", text: m.desc, style: "font-size:.85rem;margin-top:4px" }),
          ]),
          el("div", { class: "radio-dot", text: key === chosenMode ? "●" : "○",
            style: "font-size:1.3rem;color:var(--primary)" }),
        ]),
      ]);
      card.addEventListener("click", () => {
        chosenMode = key;
        modeCards.querySelectorAll(".radio-dot").forEach((d, i) => {
          d.textContent = Object.keys(MODES)[i] === chosenMode ? "●" : "○";
        });
      });
      modeCards.appendChild(card);
    });
    container.appendChild(el("h3", { class: "section-title", text: "1. Pick a game" }));
    container.appendChild(modeCards);

    // Deck (tag) chooser
    const tags = Store.allTags();
    container.appendChild(el("h3", { class: "section-title", text: "2. Choose a deck" }));
    const tagWrap = el("div", { class: "chips" });
    const allChip = el("button", { class: "chip active", text: "All verses (" + verses.length + ")" });
    const chips = [allChip];
    allChip.addEventListener("click", () => selectTag("__all__", allChip));
    tagWrap.appendChild(allChip);
    tags.forEach(({ tag, count }) => {
      const c = el("button", { class: "chip", text: tag + " (" + count + ")" });
      c.addEventListener("click", () => selectTag(tag, c));
      chips.push(c);
      tagWrap.appendChild(c);
    });
    function selectTag(t, node) {
      chosenTag = t;
      chips.forEach((c) => c.classList.remove("active"));
      node.classList.add("active");
    }
    container.appendChild(tagWrap);

    // Count chooser
    container.appendChild(el("h3", { class: "section-title", text: "3. How many?" }));
    const countWrap = el("div", { class: "chips" });
    const counts = [5, 10, 20].filter((n) => n <= verses.length);
    counts.push(verses.length); // "all"
    const uniqueCounts = Array.from(new Set(counts));
    const countChips = [];
    uniqueCounts.forEach((n, idx) => {
      const isAll = n === verses.length;
      const c = el("button", { class: "chip" + (n === chosenCount ? " active" : ""),
        text: isAll ? "All (" + n + ")" : String(n) });
      c.addEventListener("click", () => {
        chosenCount = n;
        countChips.forEach((x) => x.classList.remove("active"));
        c.classList.add("active");
      });
      countChips.push(c);
      countWrap.appendChild(c);
    });
    container.appendChild(countWrap);

    // Start
    const start = el("button", { class: "btn btn-primary btn-block", text: "▶  Start",
      style: "margin-top:20px" });
    start.addEventListener("click", () => {
      let deck = chosenTag === "__all__"
        ? verses
        : verses.filter((v) => (v.tags || []).includes(chosenTag));
      if (MODES[chosenMode].min > 1 && deck.length < MODES[chosenMode].min) {
        toast("Need at least " + MODES[chosenMode].min + " verses for that game.", "bad");
        return;
      }
      deck = sample(deck, Math.min(chosenCount, deck.length));
      if (deck.length === 0) { toast("That deck is empty.", "bad"); return; }
      session = { mode: chosenMode, deck, index: 0, results: [] };
      runStep(container);
    });
    container.appendChild(start);
  }

  // ---------- session runner ----------
  function runStep(container) {
    if (!session) return;
    if (session.index >= session.deck.length) return finish(container);
    clear(container);
    const v = session.deck[session.index];

    container.appendChild(el("div", { class: "progress-line",
      text: "Verse " + (session.index + 1) + " of " + session.deck.length +
        "  ·  " + MODES[session.mode].emoji + " " + MODES[session.mode].label }));

    const onScore = (score) => {
      session.results.push({ verseId: v.id, score });
      Store.recordPractice(v.id, Math.round(score * 100));
      session.index++;
      runStep(container);
    };

    if (session.mode === "recite") modeRecite(container, v, onScore);
    else if (session.mode === "type") modeType(container, v, onScore);
    else if (session.mode === "choice") modeChoice(container, v, onScore);
    else if (session.mode === "scramble") modeScramble(container, v, onScore);

    const quit = el("button", { class: "link-btn", text: "End session",
      style: "display:block;margin:20px auto 0" });
    quit.addEventListener("click", () => finish(container));
    container.appendChild(quit);
  }

  function finish(container) {
    const results = (session && session.results) || [];
    clear(container);
    if (results.length === 0) { renderPlay(container); return; }
    const avg = results.reduce((s, r) => s + r.score, 0) / results.length;
    const pct = Math.round(avg * 100);
    Store.addScore({ mode: session.mode, score: pct, total: results.length });

    const card = el("div", { class: "flash" }, [
      el("div", { text: "Session complete 🎉", style: "font-size:1.1rem;margin-bottom:10px" }),
      el("div", { class: "score-big", text: pct + "%" }),
      el("div", { class: "muted", text: results.length + " verse" + (results.length > 1 ? "s" : "") +
        " practiced · " + MODES[session.mode].label }),
    ]);
    container.appendChild(card);
    const again = el("button", { class: "btn btn-primary btn-block", text: "Play again",
      style: "margin-bottom:10px" });
    again.addEventListener("click", () => renderPlay(container));
    const home = el("button", { class: "btn btn-block", text: "Back to menu" });
    home.addEventListener("click", () => renderPlay(container));
    container.appendChild(again);
    container.appendChild(home);
    session = null;
  }

  // ---------- modes ----------
  function modeRecite(container, v, onScore) {
    const flash = el("div", { class: "flash" }, [
      el("div", { class: "topic", text: v.topic || "—" }),
      el("div", { class: "ref", text: v.reference }),
      el("div", { class: "body hidden-text", text: "Recall the verse, then reveal." }),
    ]);
    container.appendChild(flash);
    const body = flash.querySelector(".body");
    const reveal = el("button", { class: "btn btn-block", text: "👁  Reveal verse" });
    const grade = el("div", { class: "btn-row", style: "margin-top:12px", hidden: true });
    reveal.addEventListener("click", () => {
      body.textContent = v.text;
      body.classList.remove("hidden-text");
      reveal.hidden = true;
      grade.hidden = false;
    });
    [["Missed", 0, "btn-danger"], ["Almost", 0.5, "btn"], ["Got it!", 1, "btn-primary"]].forEach(
      ([label, score, cls]) => {
        const b = el("button", { class: "btn " + cls, style: "flex:1", text: label });
        b.addEventListener("click", () => onScore(score));
        grade.appendChild(b);
      }
    );
    container.appendChild(reveal);
    container.appendChild(grade);
  }

  function modeType(container, v, onScore) {
    container.appendChild(el("div", { class: "flash" }, [
      el("div", { class: "topic", text: v.topic || "—" }),
      el("div", { class: "ref", text: v.reference }),
      el("div", { class: "muted body", text: "Type the verse from memory." }),
    ]));
    const ta = el("textarea", { class: "quiz-input", placeholder: "Type the verse here…",
      autocapitalize: "sentences", autocorrect: "off" });
    container.appendChild(el("div", { class: "field" }, [ta]));
    const check = el("button", { class: "btn btn-primary btn-block", text: "Check answer" });
    container.appendChild(check);
    check.addEventListener("click", () => {
      const res = accuracy(v.text, ta.value);
      showTypeResult(container, v, res, onScore);
    });
    setTimeout(() => ta.focus(), 50);
  }

  function showTypeResult(container, v, res, onScore) {
    clear(container);
    container.appendChild(el("div", { class: "progress-line",
      text: "Score: " + res.percent + "% (" + res.matched + "/" + res.total + " words)" }));
    const marked = el("div", { class: "flash", style: "text-align:left" });
    marked.appendChild(el("div", { class: "ref", text: v.reference, style: "text-align:center" }));
    const p = el("div", { class: "body", style: "margin-top:10px;font-size:1.05rem" });
    res.marks.forEach((mk, i) => {
      p.appendChild(el("span", { class: mk.ok ? "word-correct" : "word-wrong", text: mk.word }));
      if (i < res.marks.length - 1) p.appendChild(document.createTextNode(" "));
    });
    marked.appendChild(p);
    marked.appendChild(el("div", { class: "muted", style: "margin-top:12px;text-align:center;font-size:.85rem",
      text: "Actual: " + v.text }));
    container.appendChild(marked);
    const next = el("button", { class: "btn btn-primary btn-block", text: "Next →" });
    next.addEventListener("click", () => onScore(res.percent / 100));
    container.appendChild(next);
  }

  function modeChoice(container, v, onScore) {
    container.appendChild(el("div", { class: "flash" }, [
      el("div", { class: "topic", text: "Which reference?" }),
      el("div", { class: "body", text: v.text }),
    ]));
    const pool = Store.getVerses().filter((x) => x.id !== v.id);
    const distractors = sample(pool, 3).map((x) => x.reference);
    const options = shuffle([v.reference, ...distractors]);
    const wrap = el("div", {});
    let answered = false;
    options.forEach((opt) => {
      const b = el("button", { class: "btn btn-block", text: opt, style: "margin-bottom:10px" });
      b.addEventListener("click", () => {
        if (answered) return;
        answered = true;
        const correct = opt === v.reference;
        b.style.borderColor = correct ? "var(--good)" : "var(--bad)";
        if (!correct) {
          // highlight the right one
          Array.from(wrap.children).forEach((c) => {
            if (c.textContent === v.reference) c.style.borderColor = "var(--good)";
          });
        }
        toast(correct ? "Correct! ✓" : "The answer was " + v.reference, correct ? "good" : "bad");
        setTimeout(() => onScore(correct ? 1 : 0), 900);
      });
      wrap.appendChild(b);
    });
    container.appendChild(wrap);
  }

  function modeScramble(container, v, onScore) {
    const target = v.text.split(/\s+/).filter(Boolean);
    if (target.length > 40) {
      // Too long to scramble comfortably — fall back to recite.
      toast("Long verse — switching to recall mode.", null);
      return modeRecite(container, v, onScore);
    }
    container.appendChild(el("div", { class: "flash" }, [
      el("div", { class: "topic", text: v.topic || "—" }),
      el("div", { class: "ref", text: v.reference }),
      el("div", { class: "muted body", text: "Tap the words in order." }),
    ]));

    const built = []; // indices into target, in chosen order
    const answerBox = el("div", { class: "card", style: "min-height:60px" });
    const poolBox = el("div", { class: "card" });

    // tokens with stable ids so duplicates work
    const tokens = target.map((w, i) => ({ w, i }));
    const order = shuffle(tokens.slice());

    function render() {
      clear(answerBox);
      built.forEach((tk) => {
        const t = el("span", { class: "token", text: tk.w });
        t.addEventListener("click", () => {
          const idx = built.indexOf(tk);
          if (idx > -1) { built.splice(idx, 1); render(); }
        });
        answerBox.appendChild(t);
      });
      if (built.length === 0) answerBox.appendChild(el("span", { class: "muted", text: "Your answer…" }));

      clear(poolBox);
      order.forEach((tk) => {
        if (built.includes(tk)) return;
        const t = el("span", { class: "token", text: tk.w });
        t.addEventListener("click", () => { built.push(tk); render(); });
        poolBox.appendChild(t);
      });
      check.disabled = built.length !== tokens.length;
    }

    container.appendChild(el("div", { class: "muted", text: "Your answer:", style: "font-size:.8rem;margin-bottom:4px" }));
    container.appendChild(answerBox);
    container.appendChild(el("div", { class: "muted", text: "Word bank:", style: "font-size:.8rem;margin:8px 0 4px" }));
    container.appendChild(poolBox);

    const check = el("button", { class: "btn btn-primary btn-block", text: "Check", disabled: true,
      style: "margin-top:12px" });
    check.addEventListener("click", () => {
      let correctPos = 0;
      built.forEach((tk, i) => { if (target[i] === tk.w) correctPos++; });
      const score = correctPos / target.length;
      toast(score === 1 ? "Perfect! 🎉" : Math.round(score * 100) + "% in order", score === 1 ? "good" : null);
      setTimeout(() => onScore(score), 900);
    });
    container.appendChild(check);
    render();
  }

  function emptyState(msg) {
    return el("div", { class: "empty" }, [
      el("div", { class: "big", text: "🎯" }),
      el("div", { text: msg }),
    ]);
  }

  window.Games = { renderPlay, accuracy };
})();
