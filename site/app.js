/* Big Three — renders site/data.json, with favourites, deep links and a timeline. */
(() => {
  const STORE_KEY = "big3:favorites";
  const FAV_STAR = "M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.8l6-.8z";

  const state = {
    series: [],
    filter: "all",
    query: "",
    favorites: new Set(),
    open: null,
  };

  const el = {
    heroCovers: document.getElementById("hero-covers"),
    pills: document.getElementById("pills"),
    list: document.getElementById("series-list"),
    search: document.getElementById("search"),
    random: document.getElementById("random"),
    empty: document.getElementById("empty"),
    timeline: document.getElementById("timeline-list"),
    modal: document.getElementById("modal"),
    modalPanel: document.querySelector(".modal-panel"),
    modalImg: document.getElementById("modal-img"),
    modalSeries: document.getElementById("modal-series"),
    modalName: document.getElementById("modal-name"),
    modalRole: document.getElementById("modal-role"),
    modalDesc: document.getElementById("modal-desc"),
    modalFav: document.getElementById("modal-fav"),
    modalFavLabel: document.getElementById("modal-fav-label"),
    modalShare: document.getElementById("modal-share"),
    toast: document.getElementById("toast"),
    version: document.getElementById("version"),
  };

  let lastFocused = null;
  let pushedRoute = false;
  let toastTimer = 0;

  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[c]);

  /* ---------- helpers ---------- */

  // Stable, URL-safe key for a character: "Tōshirō Hitsugaya" → "toshiro-hitsugaya".
  const slugify = (value) =>
    String(value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  const idOf = (seriesSlug, name) => `${seriesSlug}:${slugify(name)}`;

  const isFavorite = (seriesSlug, name) => state.favorites.has(idOf(seriesSlug, name));

  // Ongoing series report no episode count; count them as 1000+ so the total stays honest.
  const totalEpisodes = (series) =>
    series.reduce((sum, s) => sum + (s.meta?.episodes || 1000), 0);

  const matchesQuery = (character) => {
    if (!state.query) return true;
    const q = state.query.toLowerCase();
    return (
      character.name.toLowerCase().includes(q) ||
      character.role.toLowerCase().includes(q) ||
      character.description.toLowerCase().includes(q)
    );
  };

  function loadFavorites() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
      if (Array.isArray(raw)) state.favorites = new Set(raw.filter((v) => typeof v === "string"));
    } catch {
      state.favorites = new Set();
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify([...state.favorites]));
    } catch {
      /* private mode / quota — favourites simply do not persist */
    }
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2600);
  }

  /* ---------- hero ---------- */

  function renderHero() {
    el.heroCovers.innerHTML = state.series
      .map(
        (s) => `
        <a class="hero-cover" href="#${escapeHtml(s.slug)}" style="--accent:${escapeHtml(s.accent)}">
          <img src="${escapeHtml(s.cover)}" alt="${escapeHtml(s.title)} poster art" loading="eager" width="440" height="587" />
          <span>${escapeHtml(s.title)}<small>${escapeHtml(s.tagline)}</small></span>
        </a>`
      )
      .join("");

    const count = state.series.reduce((n, s) => n + s.characters.length, 0);
    document.querySelectorAll(".hero-stats div").forEach((div, i) => {
      if (i === 1) div.querySelector("dd").textContent = String(count);
      if (i === 2) {
        const eps = totalEpisodes(state.series);
        div.querySelector("dd").textContent = eps ? `${eps.toLocaleString()}+` : "1,000+";
      }
    });
  }

  /* ---------- filters ---------- */

  function renderPills() {
    const total = state.series.reduce((n, s) => n + s.characters.length, 0);
    const items = [
      { slug: "all", title: "All series", accent: "#7dd3fc", count: total },
      ...state.series.map((s) => ({ slug: s.slug, title: s.title, accent: s.accent, count: s.characters.length })),
      { slug: "favorites", title: "Favourites", accent: "#fbbf24", count: state.favorites.size },
    ];
    el.pills.innerHTML = items
      .map(
        (s) => `
        <button class="pill" type="button" data-filter="${escapeHtml(s.slug)}"
          aria-pressed="${state.filter === s.slug}"
          style="--pill-accent:${escapeHtml(s.accent)}">
          <span class="dot" aria-hidden="true"></span>${escapeHtml(s.title)}
          <span class="pill-count">${s.count}</span>
        </button>`
      )
      .join("");
  }

  /* ---------- catalog ---------- */

  function favoriteButton(series, character) {
    const active = isFavorite(series.slug, character.name);
    return `
      <button class="fav-btn" type="button"
        data-fav-id="${escapeHtml(idOf(series.slug, character.name))}"
        data-fav-series="${escapeHtml(series.slug)}"
        data-fav-name="${escapeHtml(character.name)}"
        aria-pressed="${active}"
        aria-label="${active ? "Remove" : "Save"} ${escapeHtml(character.name)} ${active ? "from" : "to"} favourites"
        title="${active ? "Remove from favourites" : "Save to favourites"}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${FAV_STAR}" /></svg>
      </button>`;
  }

  function seriesBlock(series) {
    const matches = series.characters
      .map((character, index) => ({ character, index }))
      .filter(
        ({ character }) =>
          matchesQuery(character) &&
          (state.filter !== "favorites" || isFavorite(series.slug, character.name))
      );
    if (!matches.length) return "";

    const meta = [];
    if (series.meta?.year) meta.push(`<li><strong>${series.meta.year}</strong> · debut</li>`);
    if (series.meta?.episodes) meta.push(`<li><strong>${series.meta.episodes}</strong> episodes</li>`);
    else if (series.meta?.status === "RELEASING") meta.push(`<li><strong>Ongoing</strong> series</li>`);
    if (series.meta?.score) meta.push(`<li><strong>${series.meta.score}%</strong> AniList score</li>`);
    (series.meta?.genres || []).forEach((g) => meta.push(`<li>${escapeHtml(g)}</li>`));

    const cards = matches
      .map(
        ({ character: c, index }) => `
        <li class="char-item">
          <article class="char" role="button" tabindex="0" data-char-index="${index}"
            data-series="${escapeHtml(series.slug)}"
            aria-label="${escapeHtml(c.name)} — view profile">
            <div class="char-media">
              <img src="${escapeHtml(c.image)}" alt="Portrait of ${escapeHtml(c.name)}"
                loading="lazy" width="230" height="350" />
            </div>
            <div class="char-body">
              <h4 class="char-name">${escapeHtml(c.name)}</h4>
              <p class="char-role">${escapeHtml(c.role)}</p>
              <span class="char-more">Read profile
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
              </span>
            </div>
          </article>
          ${favoriteButton(series, c)}
        </li>`
      )
      .join("");

    return `
      <section class="series" id="${escapeHtml(series.slug)}" style="--accent:${escapeHtml(series.accent)}; --banner:url('${escapeHtml(series.banner)}')">
        <div class="series-hero">
          <div class="series-bg" aria-hidden="true"></div>
          <div class="series-poster">
            <img src="${escapeHtml(series.cover)}" alt="${escapeHtml(series.title)} key art" loading="lazy" />
          </div>
          <div class="series-copy">
            <p class="series-tag">One of the Big Three</p>
            <h2>${escapeHtml(series.title)}<span lang="ja">${escapeHtml(series.jp || "")}</span></h2>
            <p class="series-tagline">${escapeHtml(series.tagline)}</p>
            <p class="series-desc">${escapeHtml(series.description)}</p>
            <ul class="series-meta">${meta.join("")}</ul>
          </div>
        </div>

        <div class="chars-head">
          <h3>Main characters</h3>
          <span>${matches.length} ${matches.length === 1 ? "profile" : "profiles"}</span>
        </div>
        <ul class="chars">${cards}</ul>
      </section>`;
  }

  function renderList() {
    const visible = state.series.filter((s) => {
      if (state.filter === "favorites") {
        return s.characters.some((c) => isFavorite(s.slug, c.name));
      }
      return state.filter === "all" || s.slug === state.filter;
    });
    const html = visible.map(seriesBlock).join("");
    el.list.innerHTML = html;
    el.empty.hidden = html.trim().length > 0;

    if (html.trim().length === 0) {
      if (state.filter === "favorites" && !state.favorites.size) {
        el.empty.textContent = "No favourites yet — tap the star on any character to keep them here.";
      } else if (state.query) {
        el.empty.textContent = `No characters match “${state.query}”. Try another name.`;
      } else {
        el.empty.textContent = "Nothing to show here yet.";
      }
    }
  }

  /* ---------- timeline ---------- */

  const TIMELINE = [
    { year: "1997", title: "One Piece sets sail", text: "Eiichiro Oda's manga begins serialisation in Weekly Shōnen Jump." },
    { year: "1999", title: "Naruto begins", text: "Masashi Kishimoto's manga debuts, and One Piece's anime premieres that October." },
    { year: "2001", title: "Bleach begins", text: "Tite Kubo's manga starts in Weekly Shōnen Jump — the last of the three to arrive." },
    { year: "2002", title: "Naruto anime premieres", text: "The Hidden Leaf reaches television, and a generation of viewers meets Team 7." },
    { year: "2004", title: "Bleach anime premieres", text: "Soul Reapers, Hollows and Zangetsu arrive on screen." },
    { year: "2014", title: "Naruto manga ends", text: "After fifteen years, the story closes — and Boruto picks up the next generation." },
    { year: "2016", title: "Bleach manga ends", text: "The Thousand-Year Blood War arc finishes on the page." },
    { year: "2022", title: "Bleach returns", text: "Thousand-Year Blood War finally gets its anime adaptation." },
    { year: "2023", title: "One Piece goes global", text: "A live-action series brings the Straw Hats to a new audience." },
  ];

  function renderTimeline() {
    el.timeline.innerHTML = TIMELINE.map(
      (item) => `
      <li class="timeline-item">
        <span class="timeline-year">${escapeHtml(item.year)}</span>
        <div class="timeline-body">
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.text)}</p>
        </div>
      </li>`
    ).join("");
  }

  /* ---------- favourites ---------- */

  function toggleFavorite(seriesSlug, name) {
    const id = idOf(seriesSlug, name);
    const added = !state.favorites.has(id);
    if (added) state.favorites.add(id);
    else state.favorites.delete(id);
    saveFavorites();

    const series = state.series.find((s) => s.slug === seriesSlug);
    if (series) {
      // Refresh only this card's star so the grid does not jump under the cursor.
      const button = el.list.querySelector(`[data-fav-id="${id}"]`);
      if (button) {
        button.setAttribute("aria-pressed", String(added));
        button.setAttribute("aria-label", `${added ? "Remove" : "Save"} ${name} ${added ? "from" : "to"} favourites`);
        button.title = added ? "Remove from favourites" : "Save to favourites";
      }
    }
    if (state.open) updateModalFavorite();
    renderPills();
    if (state.filter === "favorites") renderList();
    showToast(added ? `${name} saved to favourites` : `${name} removed from favourites`);
  }

  /* ---------- modal ---------- */

  function updateModalFavorite() {
    if (!state.open) return;
    const { series, character } = state.open;
    const active = isFavorite(series.slug, character.name);
    el.modalFav.setAttribute("aria-pressed", String(active));
    el.modalFavLabel.textContent = active ? "Saved to favourites" : "Save to favourites";
  }

  function routeFor(series, character) {
    return `#/${series.slug}/${slugify(character.name)}`;
  }

  function openProfile(series, character, options = {}) {
    const alreadyOpen = !el.modal.hidden;
    if (!alreadyOpen) lastFocused = document.activeElement;
    state.open = { series, character };
    document.documentElement.style.setProperty("--accent", series.accent);
    el.modalImg.src = character.image;
    el.modalImg.alt = `Portrait of ${character.name}`;
    el.modalSeries.textContent = `${series.title} · ${series.meta?.year || ""}`.replace(/ · $/, "");
    el.modalName.textContent = character.name;
    el.modalRole.textContent = character.role;
    el.modalDesc.textContent = character.description;
    updateModalFavorite();
    el.modal.hidden = false;
    document.body.classList.add("no-scroll");
    el.modalPanel.focus();

    const route = routeFor(series, character);
    if (!options.fromRoute && location.hash !== route) {
      history.pushState({ profile: route }, "", route);
      pushedRoute = true;
    }
  }

  function hideProfile() {
    el.modal.hidden = true;
    state.open = null;
    document.body.classList.remove("no-scroll");
  }

  function closeProfile() {
    hideProfile();
    pushedRoute = false;
    // Also drop a hash we arrived on directly, so a reload does not reopen the profile.
    if (/^#\/[a-z0-9-]+\/[a-z0-9-]+$/.test(location.hash)) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  const parseRoute = () => {
    const match = location.hash.match(/^#\/([a-z0-9-]+)\/([a-z0-9-]+)$/);
    if (!match) return null;
    const series = state.series.find((s) => s.slug === match[1]);
    if (!series) return null;
    const character = series.characters.find((c) => slugify(c.name) === match[2]);
    return character ? { series, character } : null;
  };

  function syncRoute() {
    const route = parseRoute();
    if (route) {
      openProfile(route.series, route.character, { fromRoute: true });
      return;
    }
    if (!el.modal.hidden) closeProfile();
  }

  async function copyProfileLink() {
    if (!state.open) return;
    const url = `${location.origin}${location.pathname}${routeFor(state.open.series, state.open.character)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${state.open.character.name} — The Big Three`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast("Profile link copied to clipboard");
    } catch (err) {
      if (err?.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        showToast("Profile link copied to clipboard");
      } catch {
        showToast("Copy failed — use the address bar link instead");
      }
    }
  }

  function findCharacter(card) {
    const series = state.series.find((s) => s.slug === card.dataset.series);
    if (!series) return null;
    return { series, character: series.characters[Number(card.dataset.charIndex)] };
  }

  /* ---------- events ---------- */

  el.pills.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    state.filter = btn.dataset.filter;
    renderPills();
    renderList();
  });

  let queryTimer = 0;
  el.search.addEventListener("input", () => {
    clearTimeout(queryTimer);
    queryTimer = setTimeout(() => {
      state.query = el.search.value.trim();
      renderList();
    }, 90);
  });

  el.search.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      el.search.value = "";
      state.query = "";
      renderList();
      el.search.blur();
    }
  });

  el.random.addEventListener("click", () => {
    const pool = state.series.flatMap((series) =>
      series.characters.map((character) => ({ series, character }))
    );
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    openProfile(pick.series, pick.character);
  });

  el.list.addEventListener("click", (e) => {
    const fav = e.target.closest("[data-fav-id]");
    if (fav) {
      toggleFavorite(fav.dataset.favSeries, fav.dataset.favName);
      return;
    }
    const card = e.target.closest(".char");
    if (!card) return;
    const found = findCharacter(card);
    if (found?.character) openProfile(found.series, found.character);
  });

  el.list.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest(".char");
    if (!card) return;
    e.preventDefault();
    const found = findCharacter(card);
    if (found?.character) openProfile(found.series, found.character);
  });

  el.modal.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) closeProfile();
  });

  el.modalFav.addEventListener("click", () => {
    if (!state.open) return;
    const { series, character } = state.open;
    toggleFavorite(series.slug, character.name);
  });

  el.modalShare.addEventListener("click", copyProfileLink);

  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
    if (e.key === "/" && !typing && el.modal.hidden) {
      e.preventDefault();
      el.search.focus();
      return;
    }
    if (e.key === "Escape" && !el.modal.hidden) closeProfile();
    // keep focus inside the dialog
    if (e.key === "Tab" && !el.modal.hidden) {
      const focusables = el.modal.querySelectorAll("button, [href], input, [tabindex]:not([tabindex='-1'])");
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  window.addEventListener("popstate", syncRoute);
  // A hand-edited #/series/character hash should open that profile too.
  window.addEventListener("hashchange", syncRoute);

  /* ---------- boot ---------- */

  loadFavorites();
  el.version.textContent = `v${"2.0.0"}`;

  fetch("data.json")
    .then((res) => {
      if (!res.ok) throw new Error(`data.json: HTTP ${res.status}`);
      return res.json();
    })
    .then((data) => {
      state.series = data.series || [];
      renderHero();
      renderPills();
      renderList();
      renderTimeline();
      syncRoute();
    })
    .catch((err) => {
      console.error(err);
      el.list.innerHTML =
        '<p class="empty">Could not load the character data. Reload the page, or run <code>npm run images</code> if you changed the character list.</p>';
    });
})();
