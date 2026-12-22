/* Mały Przyrodnik Pomorza – logika aplikacji (bez zależności, działa z file://) */
(() => {
  "use strict";

  const N = window.NATURE || { birds: [], animals: [], trees: [] };

  // ---------- Konfiguracja działów ----------
  const GROUPS = {
    ptaki: {
      key: "birds", title: "Ptaki", emoji: "🐦", who: "ptak",
      lead: "Ptaki Pomorza Zachodniego – od wróbla z podwórka po bielika znad Zalewu Szczecińskiego. Poznaj je na gałęzi, w locie, po głosie i po śladach.",
      slots: [
        { id: "main", label: "Na gałęzi", emoji: "🌿", text: "look", q: "Jaki to ptak?", qk: "Gdzie jest" },
        { id: "flight", label: "W locie", emoji: "🦅", text: "flight", q: "Kto tak lata?" },
        { id: "sound", label: "Głos", emoji: "🎵", text: "voice", q: "Kto tak śpiewa?", audio: true },
        { id: "nest", label: "Gniazdo i ślady", emoji: "🥚", text: "traces", q: "Czyje to gniazdo albo ślad?" },
      ],
    },
    zwierzeta: {
      key: "animals", title: "Zwierzęta", emoji: "🦊", who: "zwierzę",
      lead: "Mieszkańcy polskich lasów: sarny, daniele, dziki, bobry, a także żaby, jaszczurki i chrząszcze. Ucz się rozpoznawać je i ich tropy.",
      slots: [
        { id: "main", label: "Wygląd", emoji: "👀", text: "look", q: "Kto to?", qk: "Gdzie jest" },
        { id: "track", label: "Trop", emoji: "🐾", text: "tracks", q: "Czyj to trop?" },
        { id: "sign", label: "Ślady obecności", emoji: "🔍", text: "signs", q: "Kto tu był?" },
        { id: "sound", label: "Głos", emoji: "🎵", text: "voice", q: "Kto wydaje taki głos?", audio: true },
      ],
    },
    drzewa: {
      key: "trees", title: "Drzewa", emoji: "🌳", who: "drzewo",
      lead: "Drzewa i krzewy naszych lasów i parków – od sosen nadmorskich borów po buki Puszczy Bukowej. Rozpoznawaj je po liściach, korze i owocach.",
      slots: [
        { id: "main", label: "Całe drzewo", emoji: "🌳", text: "look", q: "Co to za drzewo?", qk: "Gdzie jest" },
        { id: "leaf", label: "Liść", emoji: "🍃", text: "leaf", q: "Czyj to liść?" },
        { id: "bark", label: "Kora", emoji: "🪵", text: "bark", q: "Czyja to kora?" },
        { id: "fruit", label: "Owoc / szyszka", emoji: "🌰", text: "fruit", q: "Z jakiego drzewa to owoc?" },
      ],
    },
  };
  const GROUP_BY_KEY = Object.fromEntries(Object.entries(GROUPS).map(([gid, g]) => [g.key, gid]));
  const LEVELS = { 1: "Maluch", 2: "Odkrywca", 3: "Ekspert" };
  const MONTHS = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
  const MONTHS_SHORT = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const ROUND = 10;

  // Aplikacja z Google Play / App Store (Capacitor): tylko tam istnieje most do wtyczek natywnych
  const CAP = window.Capacitor;
  const NATIVE = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform() && CAP.registerPlugin);
  const plugin = (name) => (NATIVE ? CAP.registerPlugin(name) : null);
  const TTS = plugin("TextToSpeech"), PREFS = plugin("Preferences"), SHARE = plugin("Share");
  // Strona z serwera (GitHub Pages) – w odróżnieniu od pliku z dysku (file://) i od aplikacji
  const WEB = /^https?:$/.test(location.protocol) && !NATIVE;
  const ALL = [];
  const BY_ID = {};
  for (const [gid, g] of Object.entries(GROUPS)) {
    for (const it of N[g.key] || []) {
      // ?v=skrót: zmieniony plik ma nowy adres, więc pamięć podręczna nie poda starej wersji
      if (WEB) for (const m of Object.values(it.media || {})) if (m.v) m.f += "?v=" + m.v;
      it.gid = gid;
      ALL.push(it);
      BY_ID[it.id] = it;
    }
  }

  // ---------- Stan i zapis postępów ----------
  const STORE_KEY = "maly-przyrodnik-v1";
  const S = Object.assign({
    level: 1, stars: 0, box: {}, correct: {}, slotOk: {}, field: {}, streakBest: 0,
    rounds: 0, memWins: 0, filters: {},
  }, safeLoad());
  function safeLoad() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  }
  // W aplikacji postępy mają też kopię w pamięci natywnej (iOS potrafi wyczyścić localStorage).
  // Zapis do niej czeka, aż przy starcie sprawdzimy, czy nie trzeba z niej czegoś odtworzyć.
  let prefsReady = !PREFS || !!localStorage.getItem(STORE_KEY);
  function save() {
    const json = JSON.stringify(S);
    try { localStorage.setItem(STORE_KEY, json); } catch (e) { /* tryb prywatny */ }
    if (PREFS && prefsReady) PREFS.set({ key: STORE_KEY, value: json }).catch(() => {});
  }

  // ---------- Narzędzia ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sample = (a) => a[Math.floor(Math.random() * a.length)];
  const nowMonth = () => new Date().getMonth() + 1;
  const img = (it, slot = "main") => it.media && it.media[slot] && it.media[slot].f;
  const hasSlot = (it, slot) => !!(it.media && it.media[slot]);
  const learned = (it) => (S.correct[it.id] || 0) >= 3;
  const pool = (gid) => (N[GROUPS[gid].key] || []).filter((it) => it.level <= S.level);
  const slotText = (it, slot) => {
    const v = it[slot.text];
    return Array.isArray(v) ? v.join(". ") + "." : v || "";
  };
  const noImg = (it) => `<div class="noimg" aria-hidden="true">${GROUPS[it.gid].emoji}</div>`;
  const photo = (it, slot = "main", cls = "") =>
    img(it, slot) ? `<img class="${cls}" src="${esc(img(it, slot))}" alt="${esc(it.name)}" loading="lazy">` : noImg(it);
  const bg = (it, slot = "main") => (img(it, slot) ? `style="background-image:url('${esc(img(it, slot))}')"` : "");

  // Mowa (czytanie na głos – dla dzieci, które jeszcze nie czytają)
  let plVoice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const vs = speechSynthesis.getVoices();
    plVoice = vs.find((v) => /^pl/i.test(v.lang) && /zosia|ewa|paulina|google/i.test(v.name)) || vs.find((v) => /^pl/i.test(v.lang)) || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text) {
    if (TTS) { // WebView Androida nie ma speechSynthesis – w aplikacji mówi system
      TTS.stop().catch(() => {}).then(() => TTS.speak({ text, lang: "pl-PL", rate: 0.95, category: "playback" })).catch(() => {});
      return;
    }
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "pl-PL"; u.rate = 0.95; if (plVoice) u.voice = plVoice;
    speechSynthesis.speak(u);
  }

  // Dźwięk
  const audio = new Audio();
  let audioBtn = null;
  audio.addEventListener("ended", () => setPlaying(false));
  audio.addEventListener("pause", () => setPlaying(false));
  function setPlaying(on) {
    if (audioBtn) {
      audioBtn.closest(".player")?.classList.toggle("playing", on);
      audioBtn.textContent = on ? "⏸" : "▶";
    }
  }
  function playSound(src, btn) {
    if (audioBtn === btn && !audio.paused) { audio.pause(); return; }
    stopSound();
    audioBtn = btn;
    audio.src = src;
    audio.currentTime = 0;
    audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }
  function stopSound() { audio.pause(); setPlaying(false); audioBtn = null; if (TTS) TTS.stop().catch(() => {}); else if ("speechSynthesis" in window) speechSynthesis.cancel(); }
  const playerHTML = (it) => hasSlot(it, "sound") ? `
    <div class="player">
      <button class="btn round sky" data-play="${esc(it.media.sound.f)}" aria-label="Odtwórz głos: ${esc(it.name)}">▶</button>
      <div class="wave" aria-hidden="true">${"<i></i>".repeat(24)}</div>
    </div>` : "";

  // Gwiazdki i konfetti
  function addStars(n) {
    S.stars += n; save();
    const el = $("#star-count"); el.textContent = S.stars;
    const p = el.parentElement; p.classList.remove("bump"); void p.offsetWidth; p.classList.add("bump");
  }
  function confetti(emojis = ["⭐", "🍃", "🌟", "🐦", "🌰", "🦋"]) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = $("#confetti");
    for (let i = 0; i < 28; i++) {
      const e = document.createElement("i");
      e.textContent = sample(emojis);
      e.style.left = Math.random() * 100 + "vw";
      e.style.animationDelay = Math.random() * 0.5 + "s";
      e.style.fontSize = 18 + Math.random() * 22 + "px";
      box.appendChild(e);
      setTimeout(() => e.remove(), 2400);
    }
  }

  // ---------- Router ----------
  const app = $("#app");
  function route() {
    stopSound();
    const [page, a, b] = (location.hash.slice(1) || "start").split("/");
    $$(".tabs a").forEach((x) => x.classList.toggle("on", x.dataset.tab === page));
    window.scrollTo(0, 0);
    if (GROUPS[page]) {
      if (a === "quiz") return renderQuiz(page, b || "mix");
      if (a === "memory") return renderMemory(page);
      return renderSection(page);
    }
    if (page === "misja") return renderMission();
    if (page === "album") return renderAlbum();
    if (page === "rodzic") return renderParents();
    if (page === "autorzy") return renderCredits();
    if (page === "offline" && !NATIVE) return renderOffline();
    return renderHome();
  }
  window.addEventListener("hashchange", route);

  // ---------- Strona startowa ----------
  function dayItem() {
    const p = ALL.filter((it) => it.level <= S.level && img(it));
    if (!p.length) return null;
    const d = new Date(); const n = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate();
    return p[n % p.length];
  }
  function renderHome() {
    const d = dayItem();
    const worlds = Object.entries(GROUPS).map(([gid, g]) => {
      const p = pool(gid); const l = p.filter(learned).length;
      const cover = p.find((it) => img(it)) || {};
      return `<a class="card world" href="#${gid}">
        <div class="ph" ${cover.id ? bg(cover) : ""}></div>
        <div class="tx"><h2>${g.emoji} ${g.title}</h2>
          <p>${p.length} do poznania na poziomie „${LEVELS[S.level]}”</p>
          <div class="progress" title="Poznane: ${l} z ${p.length}"><i style="width:${p.length ? (100 * l) / p.length : 0}%"></i></div>
          <small>Poznane: ${l} / ${p.length}</small></div></a>`;
    }).join("");
    app.innerHTML = `
      <section class="hero">
        <div>
          <h1>Cześć, młody przyrodniku!</h1>
          <p class="lead">Poznaj ptaki, zwierzęta i drzewa, które spotkasz na Pomorzu Zachodnim – w parku, w lesie, nad Zalewem i nad morzem. Oglądaj, słuchaj, graj i zbieraj naklejki do albumu.</p>
          <div class="row">
            <a class="btn big" href="#ptaki/quiz/main">🎯 Zagraj w quiz</a>
            <a class="btn big alt" href="#misja">🎒 Wyprawa w teren</a>
          </div>
        </div>
        <div class="hero-art" aria-hidden="true"><span>🦉</span><span>🦊</span><span>🌲</span><br><span>🐿️</span><span>🍂</span><span>🦌</span></div>
      </section>
      <div class="world-grid">${worlds}</div>
      ${d ? `<div class="card tip">
        <div class="ico" aria-hidden="true">💡</div>
        <div><h3>Gatunek dnia: ${esc(d.name)}</h3><p style="margin:0 0 8px">${esc(d.fact)}</p>
        <button class="btn alt" data-open="${d.id}">Zobacz kartę</button></div>
      </div>` : ""}
      <div class="card tip"><div class="ico" aria-hidden="true">🧭</div>
        <div><h3>Jak grać?</h3><p style="margin:0">Wybierz <b>poziom</b> w prawym górnym rogu: <b>🐣 Maluch</b> – odpowiedzi to obrazki i wszystko jest czytane na głos; <b>🧭 Odkrywca</b> – więcej gatunków i nazwy; <b>🔭 Ekspert</b> – trudne pary podobnych gatunków. Gatunki, które sprawiają kłopot, wracają w quizie częściej.</p></div></div>`;
  }

  // ---------- Dział (atlas) ----------
  function renderSection(gid) {
    const g = GROUPS[gid];
    const p = pool(gid);
    const f = S.filters[gid] || { cat: "", now: false };
    const cats = [...new Set(p.map((it) => it.cat))];
    const m = nowMonth();
    let list = p.filter((it) => (!f.cat || it.cat === f.cat) && (!f.now || !it.months || it.months.includes(m)));
    const recommended = S.level === 1 ? "main" : null;
    const modes = g.slots.map((s) => {
      const n = p.filter((it) => hasSlot(it, s.id) && (S.level > 1 || img(it))).length;
      if (n < 3) return "";
      return `<a class="mode ${recommended === s.id ? "hot" : ""}" href="#${gid}/quiz/${s.id}">
        <span class="e" aria-hidden="true">${s.emoji}</span>Quiz: ${s.label}<small>${s.q}</small></a>`;
    }).join("");
    app.innerHTML = `
      <div class="section-head"><div><h1>${g.emoji} ${g.title}</h1><p class="lead">${g.lead}</p></div></div>
      <div class="modes">${modes}
        <a class="mode" href="#${gid}/quiz/mix"><span class="e" aria-hidden="true">🔀</span>Wszystko naraz<small>Mieszane pytania</small></a>
        <a class="mode" href="#${gid}/memory"><span class="e" aria-hidden="true">🃏</span>Memory<small>Znajdź pary</small></a>
      </div>
      <div class="filters" role="group" aria-label="Filtry">
        <button class="chip ${!f.cat ? "on" : ""}" data-cat="">Wszystkie (${p.length})</button>
        ${cats.map((c) => `<button class="chip ${f.cat === c ? "on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}
        ${gid === "ptaki" ? `<button class="chip now ${f.now ? "on" : ""}" data-now="1">📅 Teraz: ${MONTHS[m - 1]}</button>` : ""}
      </div>
      <div class="grid">${list.map(tileHTML).join("") || "<p>Brak gatunków dla tego filtra.</p>"}</div>`;
    $$(".chip[data-cat]", app).forEach((b) => b.addEventListener("click", () => {
      S.filters[gid] = { ...f, cat: b.dataset.cat }; save(); renderSection(gid);
    }));
    $(".chip[data-now]", app)?.addEventListener("click", () => {
      S.filters[gid] = { ...f, now: !f.now }; save(); renderSection(gid);
    });
  }
  function tileHTML(it) {
    const b = [hasSlot(it, "sound") ? "🎵" : "", learned(it) ? "✅" : "", S.field[it.id] ? "👀" : ""].filter(Boolean);
    return `<button class="card tile" data-open="${it.id}">
      <div class="ph" ${bg(it)}>${img(it) ? "" : noImg(it)}</div>
      ${S.level > 1 ? `<span class="lvl">${"●".repeat(it.level)}</span>` : ""}
      ${b.length ? `<div class="badges">${b.map((x) => `<span>${x}</span>`).join("")}</div>` : ""}
      <div class="nm">${esc(it.name)}<small>${esc(it.latin)}</small></div></button>`;
  }

  // ---------- Karta gatunku (okno) ----------
  const dlg = $("#detail");
  function openDetail(id, slotId) {
    const it = BY_ID[id]; if (!it) return;
    stopSound();
    const g = GROUPS[it.gid];
    const imgSlots = g.slots.filter((s) => !s.audio && hasSlot(it, s.id));
    let cur = slotId && hasSlot(it, slotId) ? slotId : imgSlots[0]?.id;
    const m = nowMonth();
    const facts = [];
    facts.push(`<div class="fact" data-for="main"><b>Jak rozpoznać</b><ul>${(it.look || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`);
    for (const s of g.slots) {
      if (s.id === "main" || !it[s.text] || it[s.text] === "—") continue;
      facts.push(`<div class="fact" data-for="${s.id}"><b>${s.emoji} ${s.label}</b>${esc(it[s.text])}</div>`);
    }
    if (it.winter) facts.push(`<div class="fact"><b>❄️ Zimą</b>${esc(it.winter)}</div>`);
    if (it.animals) facts.push(`<div class="fact"><b>🐿️ Kto lubi to drzewo</b>${esc(it.animals)}</div>`);
    facts.push(`<div class="fact"><b>📍 Gdzie szukać</b>${esc(it.habitat)}</div>`);
    facts.push(`<div class="fact hl"><b>💡 Czy wiesz, że…</b>${esc(it.fact)}</div>`);
    const sim = (it.similar || []).map((x) => BY_ID[x]).filter(Boolean);
    dlg.innerHTML = `
      <div class="dt">
        <div class="dt-media">
          <div class="big" id="dt-big"></div>
          <div class="credit" id="dt-credit"></div>
          ${imgSlots.length > 1 ? `<div class="slot-tabs" role="tablist">${imgSlots.map((s) => `<button role="tab" data-slot="${s.id}">${s.emoji} ${s.label}</button>`).join("")}</div>` : ""}
        </div>
        <div class="dt-body">
          <button class="btn round alt close-x" data-close aria-label="Zamknij">✕</button>
          <h2 id="detail-title">${esc(it.name)}</h2>
          <p class="latin">${esc(it.latin)}</p>
          <div class="row">
            <span class="pill">${esc(it.cat)}</span>
            ${it.size ? `<span class="pill sun">📏 ${esc(it.size)}</span>` : ""}
            ${it.active ? `<span class="pill sky">🕐 ${esc(it.active)}</span>` : ""}
          </div>
          ${playerHTML(it)}
          <div class="row" style="margin-top:10px">
            <button class="btn alt" data-speak>🔊 Przeczytaj</button>
            <button class="btn ${S.field[it.id] ? "" : "alt"}" data-field>${S.field[it.id] ? "👀 Widziałem!" : "👀 Widziałem w terenie"}</button>
          </div>
          ${it.months && it.gid === "ptaki" ? `<div class="fact" style="margin-top:12px"><b>📅 Kiedy w zachodniopomorskim</b>
            <div class="months">${MONTHS_SHORT.map((x, i) => `<span class="${it.months.includes(i + 1) ? "y" : ""} ${i + 1 === m ? "cur" : ""}" title="${MONTHS[i]}">${x}</span>`).join("")}</div></div>` : ""}
          <div class="facts">${facts.join("")}</div>
          ${sim.length ? `<h3>🤔 Nie pomyl z:</h3><div class="similar">${sim.map((s) => `<button data-open="${s.id}">${img(s) ? `<img src="${esc(img(s))}" alt="">` : ""}${esc(s.name)}</button>`).join("")}</div>` : ""}
        </div>
      </div>`;
    const show = (sid) => {
      cur = sid;
      const s = g.slots.find((x) => x.id === sid);
      $("#dt-big", dlg).innerHTML = sid ? photo(it, sid) : noImg(it);
      const md = sid && it.media[sid];
      $("#dt-credit", dlg).innerHTML = md ? `Fot. ${esc(md.a || "autor nieznany")} · ${esc(md.l)} · <a href="${esc(md.s)}" target="_blank" rel="noopener">źródło</a>` : "";
      $$(".slot-tabs button", dlg).forEach((b) => b.classList.toggle("on", b.dataset.slot === sid));
      $$(".fact[data-for]", dlg).forEach((f) => f.classList.toggle("hl", f.dataset.for === sid && sid !== "main"));
      if (s && sid !== "main") $(`.fact[data-for="${sid}"]`, dlg)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    show(cur);
    $$(".slot-tabs button", dlg).forEach((b) => b.addEventListener("click", () => show(b.dataset.slot)));
    $("[data-speak]", dlg).addEventListener("click", () => speak(`${it.name}. ${(it.look || []).join(". ")}. ${it.fact}`));
    $("[data-field]", dlg).addEventListener("click", (e) => {
      if (S.field[it.id]) delete S.field[it.id]; else { S.field[it.id] = new Date().toISOString().slice(0, 10); addStars(1); confetti(["👀", "⭐"]); }
      save();
      e.currentTarget.className = "btn " + (S.field[it.id] ? "" : "alt");
      e.currentTarget.textContent = S.field[it.id] ? "👀 Widziałem!" : "👀 Widziałem w terenie";
    });
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0; $(".dt-body", dlg).scrollTop = 0;
  }
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg || e.target.closest("[data-close]")) dlg.close();
  });
  dlg.addEventListener("close", () => { stopSound(); if (GROUPS[location.hash.slice(1)]) renderSection(location.hash.slice(1)); });

  // Delegacja kliknięć (otwieranie kart, odtwarzanie)
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]");
    if (o) { e.preventDefault(); openDetail(o.dataset.open); return; }
    const p = e.target.closest("[data-play]");
    if (p) { e.preventDefault(); playSound(p.dataset.play, p); }
  });

  // ---------- Quiz ----------
  function weightOf(it, slot) {
    const b = S.box[`${it.id}.${slot}`] || 0;
    return 6 - Math.min(b, 5);
  }
  function weightedPick(items, slot, avoid) {
    const c = items.filter((it) => !avoid.has(it.id));
    const src = c.length ? c : items;
    const tot = src.reduce((a, it) => a + weightOf(it, slot), 0);
    let r = Math.random() * tot;
    for (const it of src) { r -= weightOf(it, slot); if (r <= 0) return it; }
    return src[src.length - 1];
  }
  function makeQuestion(gid, slotMode, used) {
    const g = GROUPS[gid];
    const pics = S.level === 1;
    const base = pool(gid).filter((it) => !pics || img(it));
    const slots = slotMode === "mix" ? g.slots : g.slots.filter((s) => s.id === slotMode);
    const usable = slots.filter((s) => base.filter((it) => hasSlot(it, s.id)).length >= 3);
    if (!usable.length) return null;
    const slot = sample(usable);
    const cand = base.filter((it) => hasSlot(it, slot.id));
    const target = weightedPick(cand, slot.id, used);
    const nOpt = S.level === 1 ? 3 : 4;
    const others = base.filter((it) => it.id !== target.id);
    let opts = [];
    const sim = shuffle((target.similar || []).map((x) => BY_ID[x]).filter((x) => x && others.includes(x)));
    if (S.level === 3) opts = sim.slice(0, nOpt - 1);
    else if (S.level === 2 && sim.length && Math.random() < 0.6) opts = [sim[0]];
    for (const o of shuffle(others)) { if (opts.length >= nOpt - 1) break; if (!opts.includes(o)) opts.push(o); }
    return { slot, target, options: shuffle([target, ...opts]), pics };
  }

  function renderQuiz(gid, slotMode) {
    const g = GROUPS[gid];
    const st = { n: 0, ok: 0, streak: 0, stars: 0, used: new Set(), newly: [] };
    const next = () => {
      if (st.n >= ROUND) return summary();
      const q = makeQuestion(gid, slotMode, st.used);
      if (!q) {
        app.innerHTML = `<div class="card summary"><h2>Za mało materiałów do tego quizu na tym poziomie.</h2><a class="btn" href="#${gid}">Wróć</a></div>`;
        return;
      }
      st.used.add(q.target.id);
      st.n++;
      draw(q);
    };
    const draw = (q) => {
      const { slot, target, options, pics } = q;
      const isMainPics = pics && slot.id === "main";
      const prompt = isMainPics ? `${slot.qk} ${target.name}?` : slot.q;
      let media = "";
      if (!isMainPics) {
        media = slot.audio
          ? `<div class="qmedia sound"><button class="btn big sky" data-qplay>▶ Posłuchaj</button></div>`
          : `<div class="qmedia">${photo(target, slot.id)}</div>`;
      }
      const ans = options.map((o) => pics
        ? `<button class="ans pic" data-id="${o.id}" aria-label="${esc(o.name)}">${photo(o, "main")}</button>`
        : `<button class="ans" data-id="${o.id}">${esc(o.name)}</button>`).join("");
      app.innerHTML = `
        <div class="quiz">
          <div class="qbar">
            <a class="btn alt" href="#${gid}" aria-label="Zakończ">✕</a>
            <div class="progress"><i style="width:${((st.n - 1) / ROUND) * 100}%"></i></div>
            <b>${st.n}/${ROUND}</b>
            ${st.streak >= 3 ? `<span class="pill sun">🔥 ${st.streak}</span>` : ""}
          </div>
          <div class="card qcard">
            <div class="row" style="justify-content:center;gap:6px"><span class="pill">${g.emoji} ${slot.emoji} ${slot.label}</span>
              <button class="btn alt" data-say style="padding:4px 10px">🔊</button></div>
            <p class="qprompt">${esc(prompt)}</p>
            ${media}
            <div class="answers ${pics ? "pics" : ""}">${ans}</div>
            <div id="fb"></div>
          </div>
        </div>`;
      const say = () => speak(prompt + (pics ? "" : " " + options.map((o) => o.name).join(", ")));
      $("[data-say]", app).addEventListener("click", say);
      if (S.level === 1) say();
      const qp = $("[data-qplay]", app);
      if (qp) {
        qp.addEventListener("click", () => playSound(target.media.sound.f, qp));
        if (S.level > 1) playSound(target.media.sound.f, qp);
      }
      const answer = (btn) => {
        const chosen = BY_ID[btn.dataset.id];
        const ok = chosen.id === target.id;
        $$(".ans", app).forEach((b) => {
          b.disabled = true;
          if (b.dataset.id === target.id) b.classList.add("ok");
        });
        if (!ok) btn.classList.add("bad");
        const k = `${target.id}.${slot.id}`;
        if (ok) {
          const was = learned(target);
          st.ok++; st.streak++;
          S.box[k] = Math.min((S.box[k] || 0) + 1, 5);
          S.correct[target.id] = (S.correct[target.id] || 0) + 1;
          S.slotOk[slot.id] = (S.slotOk[slot.id] || 0) + 1;
          S.streakBest = Math.max(S.streakBest, st.streak);
          const bonus = st.streak % 5 === 0 ? 1 : 0;
          st.stars += 1 + bonus; addStars(1 + bonus);
          if (!was && learned(target)) st.newly.push(target);
        } else {
          st.streak = 0;
          S.box[k] = 0;
        }
        save();
        const clue = slotText(target, slot);
        const msg = ok
          ? `<b>Brawo! To ${esc(target.name)}.</b> ${esc(clue)}`
          : `<b>To ${esc(target.name)}.</b> ${esc(clue)}${S.level > 1 ? `<br><small>Ty wybrałeś: ${esc(chosen.name)} – ${esc(slotText(chosen, slot) || (chosen.look || [])[0] || "")}</small>` : ""}`;
        $("#fb", app).innerHTML = `
          <div class="feedback ${ok ? "ok" : "bad"}">
            <div class="e" aria-hidden="true">${ok ? sample(["🎉", "🌟", "👏", "🦉"]) : "🤔"}</div>
            <div class="tx">${msg}</div>
            <div class="row"><button class="btn alt" data-open="${target.id}">Karta</button>
            <button class="btn" data-next>Dalej ➜</button></div>
          </div>`;
        if (S.level === 1) speak(ok ? `Brawo! To ${target.name}.` : `To jest ${target.name}.`);
        if (ok && st.streak % 5 === 0) confetti();
        const nb = $("[data-next]", app);
        nb.focus({ preventScroll: true });
        nb.addEventListener("click", () => { stopSound(); next(); });
        $("#fb", app).scrollIntoView({ block: "nearest", behavior: "smooth" });
      };
      $$(".ans", app).forEach((b) => b.addEventListener("click", () => answer(b)));
    };
    const summary = () => {
      S.rounds++; save();
      const stars = st.ok >= 9 ? 3 : st.ok >= 6 ? 2 : st.ok >= 3 ? 1 : 0;
      if (stars >= 2) confetti();
      app.innerHTML = `
        <div class="card summary quiz">
          <h1>${stars === 3 ? "Mistrzowsko!" : stars === 2 ? "Świetnie!" : stars === 1 ? "Dobra robota!" : "Próbuj dalej!"}</h1>
          <div class="big-stars" aria-label="${stars} z 3 gwiazdek">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</div>
          <p class="lead" style="margin:0 auto 14px">Dobre odpowiedzi: <b>${st.ok} z ${ROUND}</b> · zdobyte gwiazdki: <b>${st.stars}</b></p>
          ${st.newly.length ? `<h3>Nowe naklejki w albumie:</h3><div class="similar" style="justify-content:center;margin-bottom:16px">${st.newly.map((s) => `<button data-open="${s.id}">${img(s) ? `<img src="${esc(img(s))}" alt="">` : ""}${esc(s.name)}</button>`).join("")}</div>` : ""}
          <div class="row" style="justify-content:center">
            <button class="btn big" data-again>🔁 Jeszcze raz</button>
            <a class="btn big alt" href="#${gid}">${g.emoji} Atlas</a>
            <a class="btn big alt" href="#album">🏅 Album</a>
          </div>
        </div>`;
      if (S.level === 1) speak(`Dobre odpowiedzi: ${st.ok} z ${ROUND}.`);
      $("[data-again]", app).addEventListener("click", () => renderQuiz(gid, slotMode));
    };
    next();
  }

  // ---------- Memory ----------
  function renderMemory(gid) {
    const g = GROUPS[gid];
    const pairs = { 1: 4, 2: 6, 3: 8 }[S.level];
    const second = g.slots.filter((s) => !s.audio && s.id !== "main").map((s) => s.id);
    let p = pool(gid).filter((it) => img(it));
    let kind = S.level === 1 ? "same" : S.level === 2 ? "name" : "slot";
    if (kind === "slot") {
      const q = p.filter((it) => second.some((s) => hasSlot(it, s)));
      if (q.length >= pairs) p = q; else kind = "name";
    }
    const chosen = shuffle(p).slice(0, pairs);
    const cards = [];
    chosen.forEach((it) => {
      cards.push({ id: it.id, html: photo(it) });
      if (kind === "same") cards.push({ id: it.id, html: photo(it) });
      else if (kind === "name") cards.push({ id: it.id, html: `<span>${esc(it.name)}</span>` });
      else { const s = sample(second.filter((x) => hasSlot(it, x))); cards.push({ id: it.id, html: photo(it, s) }); }
    });
    const deck = shuffle(cards);
    const desc = { same: "Znajdź dwa takie same obrazki.", name: "Połącz zdjęcie z nazwą.", slot: `Połącz ${g.who === "drzewo" ? "drzewo z jego liściem, korą albo owocem" : g.who === "ptak" ? "ptaka z jego lotem albo gniazdem" : "zwierzę z jego tropem albo śladem"}.` }[kind];
    app.innerHTML = `
      <div class="section-head"><div><h1>🃏 Memory – ${g.title}</h1><p class="lead">${desc}</p></div>
        <div class="row"><span class="pill sun" id="moves">Ruchy: 0</span><a class="btn alt" href="#${gid}">Wróć</a></div></div>
      <div class="mem" style="${pairs <= 4 ? "max-width:560px" : ""}">${deck.map((c, i) => `
        <button class="mcard" data-i="${i}" aria-label="Karta ${i + 1}"><div class="in"><div class="f" aria-hidden="true">${g.emoji}</div><div class="b">${c.html}</div></div></button>`).join("")}</div>`;
    let open = [], moves = 0, done = 0, lock = false;
    $$(".mcard", app).forEach((el) => el.addEventListener("click", () => {
      const i = +el.dataset.i;
      if (lock || el.classList.contains("open") || el.classList.contains("done")) return;
      el.classList.add("open"); open.push(i);
      if (S.level === 1) speak(BY_ID[deck[i].id].name);
      if (open.length < 2) return;
      moves++; $("#moves", app).textContent = `Ruchy: ${moves}`;
      const [a, b] = open; open = [];
      const ea = $(`.mcard[data-i="${a}"]`, app), eb = $(`.mcard[data-i="${b}"]`, app);
      if (deck[a].id === deck[b].id) {
        ea.classList.add("done"); eb.classList.add("done"); done++;
        if (done === pairs) {
          S.memWins++; addStars(pairs); confetti();
          setTimeout(() => {
            app.insertAdjacentHTML("beforeend", `<div class="card summary" style="margin-top:16px"><h2>Wszystkie pary znalezione w ${moves} ruchach! ⭐ +${pairs}</h2>
              <div class="row" style="justify-content:center"><button class="btn big" data-again>🔁 Jeszcze raz</button><a class="btn big alt" href="#${gid}">Atlas</a></div></div>`);
            $("[data-again]", app).addEventListener("click", () => renderMemory(gid));
          }, 600);
        }
      } else {
        lock = true;
        setTimeout(() => { ea.classList.remove("open"); eb.classList.remove("open"); lock = false; }, 1000);
      }
    }));
  }

  // ---------- Wyprawa w teren ----------
  const SEASON_TASKS = {
    zima: [
      ["🐾", "Tropy na śniegu", "Zając zostawia „igrek” – dwa duże odciski z przodu i dwa małe z tyłu. Lis idzie jak po sznurku – w jednej linii."],
      ["🏠", "Karmnik", "Powieś karmnik ze słonecznikiem i słoniną. Policz, ile sikor, wróbli i dzwońców przyleci w 10 minut."],
      ["🌲", "Ogryzione szyszki", "Pod sosnami i świerkami szukaj szyszek ogryzionych przez wiewiórkę i „kuźni” dzięcioła."],
      ["🪵", "Drzewa bez liści", "Rozpoznaj drzewa po korze i pąkach: buk ma pąki jak cygara, jesion – czarne „kopytka”, brzoza – białą korę."],
      ["🍒", "Goście z północy", "Wypatruj jemiołuszek i kwiczołów na jarzębinach i głogach."],
      ["🌊", "Nad wodą", "Nad Zalewem Szczecińskim i morzem szukaj łabędzi, gągołów, kormoranów i mew."],
    ],
    wiosna: [
      ["🎶", "Poranny koncert", "Wyjdź wcześnie rano i posłuchaj. Ile różnych głosów słyszysz? Kos, zięba, bogatka…"],
      ["🪺", "Kto wrócił?", "Wypatruj pierwszego bociana, jaskółki i skowronka. Zapisz datę!"],
      ["🐸", "Skrzek w stawie", "Poszukaj kłębów żabiego skrzeku i sznurów ropuchy. Tylko patrz – nie wyjmuj!"],
      ["🌿", "Bazie i kotki", "Znajdź puszyste bazie wierzby iwy i żółte kotki leszczyny."],
      ["🥁", "Kto bębni?", "Wsłuchaj się w las – dzięcioł bębni w suchą gałąź jak na werblu."],
      ["🕊️", "Kukułka", "Policz, ile razy zakuka kukułka."],
    ],
    lato: [
      ["🏙️", "Jerzyki nad blokami", "Wieczorem posłuchaj piskliwych „sriii” jerzyków pędzących nad dachami."],
      ["🦎", "Jaszczurki", "Na nasłonecznionych pniakach i kamieniach wypatruj jaszczurek zwinek."],
      ["🐜", "Mrowisko", "Znajdź mrowisko z igliwia. Popatrz z daleka na mrówcze „autostrady”."],
      ["🍃", "Zielnik", "Zbierz po jednym liściu z 5 różnych drzew i ususz je w grubej książce."],
      ["💧", "Niebieska iskra", "Nad czystą rzeką wypatruj zimorodka, a nad jeziorem – rybitw."],
      ["🌙", "Wieczorny las", "O zmierzchu posłuchaj sów i popatrz na nietoperze."],
    ],
    jesien: [
      ["🌰", "Skarby lasu", "Zbieraj żołędzie, kasztany, bukiew i szyszki. Do jakich drzew należą?"],
      ["🦌", "Rykowisko", "We wrześniu, o zmierzchu, na skraju dużego lasu możesz usłyszeć ryk jeleni."],
      ["🪿", "Klucze na niebie", "Wypatruj kluczy żurawi i gęsi lecących na południe. Usłyszysz je, zanim zobaczysz!"],
      ["🍁", "Kolorowe liście", "Zrób kolaż z liści: klon, dąb, buk, brzoza. Który najładniej się przebarwia?"],
      ["⛏️", "Kopacze", "Szukaj kretowisk na łące i nor borsuka na skarpie w lesie."],
      ["🔵", "Ogrodnik lasu", "Wypatruj sójki, która zakopuje żołędzie na zimę."],
    ],
  };
  function season(m) { return m === 12 || m <= 2 ? "zima" : m <= 5 ? "wiosna" : m <= 8 ? "lato" : "jesien"; }
  function renderMission() {
    const m = nowMonth();
    const se = season(m);
    const seName = { zima: "Zima", wiosna: "Wiosna", lato: "Lato", jesien: "Jesień" }[se];
    const birds = pool("ptaki").filter((it) => !it.months || it.months.includes(m));
    const animals = pool("zwierzeta").filter((it) => !(se === "zima" && it.cat === "Płazy i gady") && !(se === "zima" && it.cat === "Owady"));
    const trees = pool("drzewa");
    const list = (items) => `<div class="checklist">${items.map((it) => `
      <label class="card check ${S.field[it.id] ? "done" : ""}">
        <input type="checkbox" data-field-id="${it.id}" ${S.field[it.id] ? "checked" : ""}>
        ${img(it) ? `<img src="${esc(img(it))}" alt="" loading="lazy">` : noImg(it)}
        <span><b>${esc(it.name)}</b><br><small>${esc((it.look || [])[0] || "")}</small></span>
      </label>`).join("")}</div>`;
    app.innerHTML = `
      <div class="section-head"><div><h1>🎒 Wyprawa w teren – ${MONTHS[m - 1]}</h1>
        <p class="lead">${seName} na Pomorzu Zachodnim. Zabierz tę listę na spacer do parku, lasu albo nad wodę. Zaznacz, co udało się zobaczyć – za każde spotkanie dostajesz gwiazdkę!</p></div>
        <div class="head-btns">${SHARE ? `<button class="btn alt" id="share-list">📤 Wyślij listę</button>`
          : `<button class="btn alt" onclick="window.print()">🖨️ Wydrukuj kartę</button>`}
        ${CAN_CACHE ? `<a class="btn alt" href="#offline">📲 Bez zasięgu</a>` : ""}</div></div>
      <h2>Zadania na ${{ zima: "zimę", wiosna: "wiosnę", lato: "lato", jesien: "jesień" }[se]}</h2>
      <div class="tasks">${SEASON_TASKS[se].map(([e, t, d]) => `<div class="card task"><div class="e" aria-hidden="true">${e}</div><div><h3>${t}</h3>${d}</div></div>`).join("")}</div>
      <h2>🐦 Ptaki, które teraz spotkasz (${birds.length})</h2>${list(birds)}
      <h2 style="margin-top:22px">🦊 Zwierzęta i ich ślady</h2>${list(animals)}
      <h2 style="margin-top:22px">🌳 Drzewa do odszukania</h2>${list(trees)}`;
    $$("[data-field-id]", app).forEach((c) => c.addEventListener("change", () => {
      const id = c.dataset.fieldId;
      if (c.checked) { S.field[id] = new Date().toISOString().slice(0, 10); addStars(1); } else delete S.field[id];
      c.closest(".check").classList.toggle("done", c.checked);
      save();
    }));
    // W aplikacji nie ma drukowania – lista idzie do udostępniania (wiadomość, notatka, drukarka)
    $("#share-list")?.addEventListener("click", () => {
      const lines = (title, items) => [title, ...items.map((it) => `${S.field[it.id] ? "☑" : "☐"} ${it.name}`)].join("\n");
      SHARE.share({
        title: `Wyprawa w teren – ${MONTHS[m - 1]}`,
        text: [`🎒 Wyprawa w teren – ${MONTHS[m - 1]}`, lines("🐦 Ptaki", birds), lines("🦊 Zwierzęta", animals), lines("🌳 Drzewa", trees)].join("\n\n"),
      }).catch(() => {});
    });
  }

  // ---------- Album ----------
  function badges() {
    const lc = (gid) => (N[GROUPS[gid].key] || []).filter(learned).length;
    const so = (...k) => k.reduce((a, x) => a + (S.slotOk[x] || 0), 0);
    const lvl1 = ALL.filter((it) => it.level === 1);
    return [
      ["🌱", "Pierwszy krok", "Pierwsza dobra odpowiedź", Object.keys(S.correct).length > 0],
      ["🐦", "Ptasi znawca", "Poznaj 10 ptaków", lc("ptaki") >= 10],
      ["🦊", "Leśny znawca", "Poznaj 10 zwierząt", lc("zwierzeta") >= 10],
      ["🌳", "Przyjaciel drzew", "Poznaj 10 drzew", lc("drzewa") >= 10],
      ["👂", "Ucho przyrodnika", "15 dobrych odpowiedzi po głosie", so("sound") >= 15],
      ["🦅", "Sokole oko", "15 ptaków rozpoznanych w locie", so("flight") >= 15],
      ["🐾", "Tropiciel", "15 rozpoznanych tropów i śladów", so("track", "sign", "nest") >= 15],
      ["🍁", "Liściarz", "15 drzew po liściu, korze lub owocu", so("leaf", "bark", "fruit") >= 15],
      ["🔥", "Seria 10", "10 dobrych odpowiedzi z rzędu", S.streakBest >= 10],
      ["🃏", "Pamięciowiec", "Wygraj 3 gry memory", S.memWins >= 3],
      ["🎒", "Prawdziwy przyrodnik", "Zobacz 10 gatunków w terenie", Object.keys(S.field).length >= 10],
      ["👑", "Mistrz Pomorza", "Poznaj wszystkie gatunki z poziomu Maluch", lvl1.length > 0 && lvl1.every(learned)],
    ];
  }
  function renderAlbum() {
    const b = badges();
    const groups = Object.entries(GROUPS).map(([gid, g]) => {
      const items = N[g.key] || [];
      const l = items.filter(learned).length;
      return `<section class="album-group"><h2>${g.emoji} ${g.title} <span class="pill">${l} / ${items.length}</span></h2>
        <div class="stickers">${items.map((it) => {
          const on = learned(it) || S.field[it.id];
          return `<button class="sticker ${on ? "" : "locked"}" data-open="${it.id}">
            <div class="c" ${bg(it)}>${S.field[it.id] ? "<i>👀</i>" : learned(it) ? "<i>✅</i>" : ""}</div>${on ? esc(it.name) : "?"}</button>`;
        }).join("")}</div></section>`;
    }).join("");
    app.innerHTML = `
      <div class="section-head"><div><h1>🏅 Mój album</h1>
      <p class="lead">Naklejka odkleja się, gdy rozpoznasz gatunek 3 razy w quizie (✅) albo zobaczysz go w terenie (👀). Masz już <b>${S.stars} ⭐</b>.</p></div></div>
      <h2>Odznaki (${b.filter((x) => x[3]).length}/${b.length})</h2>
      <div class="badges-wall">${b.map(([e, t, d, ok]) => `<div class="card badge ${ok ? "" : "off"}"><div class="e" aria-hidden="true">${e}</div><div><b>${t}</b><small>${d}</small></div></div>`).join("")}</div>
      ${groups}
      <p><button class="btn alt" data-reset>🗑️ Wyzeruj postępy</button></p>`;
    $("[data-reset]", app).addEventListener("click", () => {
      if (!confirm("Na pewno usunąć wszystkie gwiazdki, naklejki i odznaki?")) return;
      for (const k of ["box", "correct", "slotOk", "field"]) S[k] = {};
      Object.assign(S, { stars: 0, streakBest: 0, rounds: 0, memWins: 0 });
      save(); $("#star-count").textContent = 0; renderAlbum();
    });
  }

  // ---------- Dla rodzica ----------
  function renderParents() {
    app.innerHTML = `<article class="prose">
      <h1>👨‍👩‍👧 Jak uczyć się z dzieckiem</h1>
      <p class="lead">Kilka zasad, dzięki którym nauka rozpoznawania przyrody jest przyjemna i naprawdę zostaje w głowie.</p>
      <h2>1. Zacznij od podwórka</h2>
      <p>Poziom <b>🐣 Maluch</b> to ok. 15–20 najczęstszych gatunków w każdym dziale – takich, które dziecko zobaczy jeszcze dziś: wróbel, sikora, kos, sroka, wrona, kaczka, łabędź; sarna, dzik, wiewiórka, jeż; sosna, dąb, buk, brzoza, kasztanowiec. Odpowiedzi to obrazki, a pytania są czytane na głos, więc dziecko nie musi umieć czytać. Kolejne poziomy dokładają gatunki i trudniejsze pary.</p>
      <h2>2. Krótko i często</h2>
      <p>Jedna runda quizu to 10 pytań, czyli 3–5 minut. Lepiej robić jedną rundę dziennie niż godzinę raz w tygodniu. Aplikacja pamięta, które gatunki sprawiają kłopot, i pokazuje je częściej (system „pudełek”, jak w fiszkach).</p>
      <h2>3. Jeden zmysł naraz, potem razem</h2>
      <ul>
        <li><b>Ptaki:</b> najpierw „na gałęzi”, potem „w locie” (kształt sylwetki: bocian ma prostą szyję, czapla zgiętą w S), potem głos (zacznij od kilku głośnych: kos, bogatka, kukułka, gołąb, wrona), na końcu gniazda i ślady.</li>
        <li><b>Zwierzęta:</b> wygląd → tropy (zima i śnieg to najlepszy czas!) → ślady obecności (ogryzione szyszki, kretowiska, ścięte przez bobra drzewa).</li>
        <li><b>Drzewa:</b> całe drzewo → liść → owoc → kora (kora jest najtrudniejsza, ale zimą to podstawowa wskazówka).</li>
      </ul>
      <h2>4. Ucz par, które się mylą</h2>
      <p>Każda karta ma sekcję „🤔 Nie pomyl z…”. Porównujcie pary obok siebie: bocian i czapla, wrona i gawron, sikora bogatka i modraszka, sarna i daniel, świerk i jodła, klon i jawor. Na poziomie Ekspert quiz celowo podsuwa takie pary.</p>
      <h2>5. Z ekranu – w teren</h2>
      <p>Zakładka <b>🎒 Wyprawa</b> zmienia się z porą roku: zadania na dany sezon i lista gatunków, które teraz można spotkać w zachodniopomorskim. Wydrukujcie kartę i zabierzcie ją na spacer – do Puszczy Bukowej, nad Zalew Szczeciński, do Wolińskiego Parku Narodowego albo po prostu do parku. Zaznaczony gatunek dostaje naklejkę 👀 w albumie. To prawdziwe spotkanie najlepiej utrwala wiedzę.</p>
      <h2>6. Nagradzaj ciekawość, nie wynik</h2>
      <p>Za błąd nie traci się gwiazdek – pokazujemy tylko podpowiedź, czym gatunki się różnią. Album z naklejkami i odznakami daje dziecku cel, ale najcenniejsze są pytania „a dlaczego?”. Do tego służą ciekawostki „Czy wiesz, że…” – przeczytajcie je razem (przycisk 🔊 czyta na głos).</p>
      <h2>7. Bezpieczeństwo w lesie</h2>
      <ul>
        <li>Nie dotykamy młodych zwierząt (np. koźlęcia sarny) – mama jest w pobliżu.</li>
        <li>Lochę z warchlakami omijamy szerokim łukiem.</li>
        <li>Żmija zygzakowata jest jedynym jadowitym wężem Polski – w lesie chodzimy w pełnych butach.</li>
        <li>Nie jemy owoców cisu, bzu (surowego), jemioły ani kasztanów. Nie rozgrzebujemy mrowisk.</li>
        <li>Po spacerze sprawdzamy, czy nie ma kleszczy.</li>
      </ul>
      <h2>Proponowany plan na 4 tygodnie</h2>
      <ol>
        <li><b>Tydzień 1:</b> Ptaki z podwórka (Maluch) – quiz „Na gałęzi” + karmnik.</li>
        <li><b>Tydzień 2:</b> Drzewa z parku – „Całe drzewo” i „Liść” + zbieranie liści i owoców.</li>
        <li><b>Tydzień 3:</b> Zwierzęta lasu – wygląd i tropy + spacer z szukaniem śladów.</li>
        <li><b>Tydzień 4:</b> Głosy ptaków + memory + pierwsza „Wyprawa” z wydrukowaną kartą. Potem poziom Odkrywca!</li>
      </ol>
    </article>`;
  }

  // ---------- Autorzy ----------
  function renderCredits() {
    const rows = [];
    for (const it of ALL) {
      for (const [slot, m] of Object.entries(it.media || {})) {
        const lbl = (GROUPS[it.gid].slots.find((s) => s.id === slot) || {}).label || slot;
        rows.push(`<div><b>${esc(it.name)}</b> (${esc(lbl)}): ${esc(m.a || "autor nieznany")}, ${esc(m.l)} – <a href="${esc(m.s)}" target="_blank" rel="noopener">Wikimedia Commons</a></div>`);
      }
    }
    app.innerHTML = `<article><h1>📷 Autorzy zdjęć i nagrań</h1>
      <p class="lead">Wszystkie zdjęcia i nagrania pochodzą z Wikimedia Commons i są udostępnione na wolnych licencjach (Creative Commons i domena publiczna). Zdjęcia zostały pomniejszone, a nagrania skrócone do 30 sekund. Wiele nagrań ptaków pochodzi z serwisu xeno-canto. Dziękujemy autorom!</p>
      <div class="credits">${rows.join("")}</div></article>`;
  }

  // ---------- Bez internetu (aplikacja na telefonie) ----------
  const MEDIA_CACHE = "media-v1"; // ta sama nazwa jest w sw.js
  const CAN_CACHE = WEB && "serviceWorker" in navigator && "caches" in window;
  const MEDIA = ALL.flatMap((it) => Object.values(it.media || {}))
    .map((m) => ({ url: new URL(m.f, location.href).href, b: m.b || 0 }));
  const MEDIA_BYTES = MEDIA.reduce((s, m) => s + m.b, 0);
  const MB = (b) => Math.round(b / 1048576);
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  let installEvt = null;
  let fetching = false;

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvt = e;
    $("#install")?.removeAttribute("hidden");
  });
  window.addEventListener("appinstalled", () => { installEvt = null; if (location.hash === "#offline") route(); });
  if (CAN_CACHE) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
      pruneMedia();
    });
  }

  async function cachedUrls() {
    const c = await caches.open(MEDIA_CACHE);
    return new Set((await c.keys()).map((r) => r.url));
  }
  // Usuwa z pamięci pliki, których nie ma już w js/data.js (np. stare wersje zdjęć).
  async function pruneMedia() {
    try {
      const keep = new Set(MEDIA.map((m) => m.url));
      const c = await caches.open(MEDIA_CACHE);
      for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);
    } catch (e) { /* brak dostępu do pamięci */ }
  }

  async function offlineStatus() {
    const have = await cachedUrls();
    const got = MEDIA.filter((m) => have.has(m.url));
    const bytes = got.reduce((s, m) => s + m.b, 0);
    const bar = $("#off-bar"), st = $("#off-status");
    if (!bar || !st) return;
    bar.max = MEDIA_BYTES; bar.value = bytes;
    st.textContent = got.length === MEDIA.length
      ? `✅ Wszystko pobrane: ${MEDIA.length} plików (${MB(MEDIA_BYTES)} MB). Można ruszać w teren!`
      : `Zapisano ${got.length} z ${MEDIA.length} plików (${MB(bytes)} z ${MB(MEDIA_BYTES)} MB).`;
    const get = $("#off-get");
    if (get) get.hidden = got.length === MEDIA.length;
  }

  async function downloadAll() {
    if (fetching) return;
    fetching = true;
    navigator.storage?.persist?.().catch(() => {});
    const c = await caches.open(MEDIA_CACHE);
    const have = await cachedUrls();
    const todo = MEDIA.filter((m) => !have.has(m.url));
    let failed = 0, n = 0;
    const tick = () => { if (++n % 10 === 0 || !todo.length) offlineStatus(); };
    const worker = async () => {
      for (let m; (m = todo.shift()); ) {
        try {
          const r = await fetch(m.url);
          if (!r.ok) throw new Error(r.status);
          await c.put(m.url, r);
        } catch (e) { failed++; }
        tick();
      }
    };
    const btn = $("#off-get");
    if (btn) { btn.disabled = true; btn.textContent = "⏳ Pobieram…"; }
    await Promise.all(Array.from({ length: 6 }, worker));
    fetching = false;
    await offlineStatus();
    const b = $("#off-get");
    if (b) { b.disabled = false; b.textContent = "⬇️ Pobierz wszystko"; }
    const st = $("#off-status");
    if (failed && st) st.textContent += ` Nie udało się pobrać ${failed} plików: sprawdź internet i spróbuj jeszcze raz.`;
    else if (!failed) confetti(["📲", "⭐", "🌲", "🐦"]);
  }

  function renderOffline() {
    const how = `<ul>
        <li><b>Android (Chrome):</b> menu ⋮ → „Zainstaluj aplikację” albo „Dodaj do ekranu głównego”.</li>
        <li><b>iPhone i iPad (Safari):</b> przycisk Udostępnij <span aria-hidden="true">⬆️</span> → „Do ekranu początkowego”.</li>
        <li><b>Komputer (Chrome, Edge):</b> ikona instalacji na końcu paska adresu.</li>
      </ul>`;
    app.innerHTML = `<article class="prose">
      <h1>📲 Na telefonie i bez zasięgu</h1>
      <p class="lead">Mały Przyrodnik działa jak aplikacja: można go dodać do ekranu telefonu i używać w lesie, gdzie nie ma internetu.</p>
      ${!CAN_CACHE ? `<p>${WEB ? "Ta przeglądarka nie potrafi zapisać strony do pracy bez internetu." : "Ta kopia jest otwarta prosto z dysku, więc zdjęcia i nagrania są już na miejscu."}</p>` : `
      <h2>1. Dodaj do ekranu</h2>
      ${standalone() ? `<p>✅ Aplikacja jest już na ekranie telefonu.</p>` : `
        <p><button class="btn" id="install" ${installEvt ? "" : "hidden"}>📲 Zainstaluj aplikację</button></p>${how}`}
      <h2>2. Pobierz zdjęcia i nagrania</h2>
      <p>Opisy, quizy i postępy dziecka działają bez internetu od pierwszej wizyty. Zdjęcia i nagrania zapisują się dopiero wtedy, gdy się je obejrzy lub odsłucha. Przed wyprawą pobierz wszystkie naraz (${MB(MEDIA_BYTES)} MB), najlepiej przez Wi-Fi.</p>
      <div class="card offline-box">
        <progress id="off-bar" max="1" value="0"></progress>
        <p id="off-status" aria-live="polite">Sprawdzam, co już jest w pamięci…</p>
        <div class="head-btns">
          <button class="btn sun" id="off-get">⬇️ Pobierz wszystko</button>
          <button class="btn alt" id="off-clear">🗑️ Usuń pobrane</button>
        </div>
      </div>`}
    </article>`;
    if (!CAN_CACHE) return;
    $("#install")?.addEventListener("click", async () => {
      if (!installEvt) return;
      installEvt.prompt();
      await installEvt.userChoice.catch(() => {});
      installEvt = null;
      $("#install")?.setAttribute("hidden", "");
    });
    $("#off-get").addEventListener("click", downloadAll);
    $("#off-clear").addEventListener("click", async () => {
      if (fetching || !confirm("Usunąć pobrane zdjęcia i nagrania? Wrócą, gdy znów je obejrzysz z internetem.")) return;
      await caches.delete(MEDIA_CACHE);
      offlineStatus();
    });
    if (fetching) { const b = $("#off-get"); b.disabled = true; b.textContent = "⏳ Pobieram…"; }
    offlineStatus();
  }

  // ---------- Aplikacja: bramka dla rodzica ----------
  // Aplikacje dla dzieci (App Store – Kids, Google Play – Families) nie mogą wypuszczać dziecka
  // poza aplikację bez sprawdzenia, czy to dorosły.
  if (NATIVE) {
    $("#offline-link")?.remove();
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.("a[href]");
      if (!a || !/^https?:/i.test(a.getAttribute("href"))) return;
      e.preventDefault();
      const x = 6 + Math.floor(Math.random() * 4), y = 6 + Math.floor(Math.random() * 4);
      const ans = window.prompt(`Ten link otworzy przeglądarkę.\nPytanie dla rodzica: ile to ${x} × ${y}?`);
      if (ans !== null && +ans.trim() === x * y) window.open(a.href, "_blank");
    }, true);
  }

  // ---------- Start ----------
  const lv = $("#level");
  lv.value = String(S.level);
  lv.addEventListener("change", () => { S.level = +lv.value; save(); route(); });
  $("#star-count").textContent = S.stars;
  if (PREFS && !prefsReady) {
    PREFS.get({ key: STORE_KEY }).then(({ value }) => {
      prefsReady = true;
      if (!value) return;
      Object.assign(S, JSON.parse(value));
      save();
      lv.value = String(S.level);
      $("#star-count").textContent = S.stars;
      route();
    }).catch(() => { prefsReady = true; });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && $("[data-next]") && document.activeElement?.tagName !== "BUTTON") $("[data-next]").click();
  });
  route();
})();
