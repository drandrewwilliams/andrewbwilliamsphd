/* bibleApi.js — retrieve verse text.
 *
 * KJV and WEB are public-domain and come from the free bible-api.com (no key).
 * NASB95 / NIV (and other copyrighted translations) are fetched on demand from
 * API.Bible using a key YOU provide in Settings. They are never bundled, which
 * keeps the app within those publishers' licensing terms.
 */
(function () {
  "use strict";

  // Built-in, key-free, public-domain translations served by bible-api.com.
  const FREE = {
    kjv: { code: "kjv", label: "KJV", name: "King James Version", source: "bible-api" },
    web: { code: "web", label: "WEB", name: "World English Bible", source: "bible-api" },
    bbe: { code: "bbe", label: "BBE", name: "Bible in Basic English", source: "bible-api" },
  };

  function stripHtml(html) {
    // Parse as text using DOMParser, then read textContent (no script execution).
    try {
      const doc = new DOMParser().parseFromString(String(html), "text/html");
      return (doc.body.textContent || "").trim();
    } catch (e) {
      return String(html).replace(/<[^>]*>/g, " ");
    }
  }

  function clean(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  async function fetchFree(reference, code) {
    const url =
      "https://bible-api.com/" +
      encodeURIComponent(reference.trim()) +
      "?translation=" +
      encodeURIComponent(code);
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) {
      if (res.status === 404) throw new Error("Reference not found. Check the spelling, e.g. “John 3:16”.");
      throw new Error("Lookup failed (" + res.status + "). Try again.");
    }
    const data = await res.json();
    if (!data || !data.text) throw new Error("No text returned for that reference.");
    return {
      reference: data.reference || reference,
      text: clean(data.text),
      translationLabel: (FREE[code] && FREE[code].label) || (data.translation_id || code).toUpperCase(),
    };
  }

  async function fetchApiBible(reference) {
    const s = Store.getSettings();
    if (!s.apiBibleKey) throw new Error("Add your API.Bible key in Settings to use this translation.");
    if (!s.apiBibleId) throw new Error("Pick a Bible in Settings (API.Bible) first.");
    const url =
      "https://api.scripture.api.bible/v1/bibles/" +
      encodeURIComponent(s.apiBibleId) +
      "/search?query=" +
      encodeURIComponent(reference.trim()) +
      "&limit=1";
    const res = await fetch(url, { headers: { "api-key": s.apiBibleKey, Accept: "application/json" } });
    if (res.status === 401 || res.status === 403)
      throw new Error("API.Bible rejected the key (check it in Settings).");
    if (!res.ok) throw new Error("API.Bible lookup failed (" + res.status + ").");
    const data = await res.json();
    const passages = (data && data.data && data.data.passages) || [];
    if (!passages.length || !passages[0].content)
      throw new Error("That reference wasn't found in the selected Bible.");
    return {
      reference: passages[0].reference || reference,
      text: clean(stripHtml(passages[0].content)),
      translationLabel: s.apiBibleName || "API.Bible",
    };
  }

  const BibleAPI = {
    /** Translation options offered in the add-verse form. */
    translations() {
      const list = Object.values(FREE).map((t) => ({
        code: t.code, label: t.label, name: t.name, needsKey: false,
      }));
      const s = Store.getSettings();
      if (s.apiBibleKey && s.apiBibleId) {
        list.push({ code: "apibible", label: s.apiBibleName || "API.Bible",
          name: s.apiBibleName || "Custom (API.Bible)", needsKey: true });
      }
      return list;
    },

    /** Fetch verse text for a reference + translation code. */
    async fetch(reference, code) {
      if (!reference || !reference.trim()) throw new Error("Enter a reference first.");
      if (code === "apibible") return fetchApiBible(reference);
      if (FREE[code]) return fetchFree(reference, code);
      // Unknown code: fall back to KJV.
      return fetchFree(reference, "kjv");
    },

    /** List the Bibles available to the user's API.Bible key (for Settings). */
    async listApiBibles(key) {
      const res = await fetch("https://api.scripture.api.bible/v1/bibles", {
        headers: { "api-key": key, Accept: "application/json" },
      });
      if (res.status === 401 || res.status === 403) throw new Error("That key was rejected.");
      if (!res.ok) throw new Error("Could not list Bibles (" + res.status + ").");
      const data = await res.json();
      return ((data && data.data) || []).map((b) => ({
        id: b.id,
        name: b.name,
        abbreviation: b.abbreviation || b.abbreviationLocal || "",
        language: (b.language && b.language.name) || "",
      }));
    },
  };

  window.BibleAPI = BibleAPI;
})();
